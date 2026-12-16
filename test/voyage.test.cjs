const {test}=require('node:test');
const assert=require('node:assert/strict');
const { Run, STARBURST }=require('../engine.js');
const Catalog=require('../catalog.js');
const Disk=require('../disk.js');
const I18n=require('../i18n.js');
const {book,guardians,Flight}=require('../voyage.js');

function runFor(mode='survival',seed=42) {
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  const run=new Run('singularity',{},rng,mode);
  run.spawnCredit=-10000;
  run.nextPulse=run.nextFleet=run.nextAnomaly=run.nextElite=Infinity;
  run.enemies=[]; run.weapons=[];
  return run;
}
function decision(run,kind,options,extra={}) {
  run.voyage.offers.push({kind,options,...extra});
  run.phase='course';
  assert.ok(run.chooseCourse(0));
}
function tick(run,n,dt=.05) {
  for (let i=0;i<n;i++) run.step(dt);
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);

test('a nearby target is devoured normally, with no held payload, second action or captured shells',()=>{
  const r=runFor(),v=r.voyage;
  for (const key of ['slingDown','slingUp']) assert.equal(key in r,false);
  for (const key of ['sling','missiles','throws','charge','bestShot']) assert.equal(key in v,false);
  const rock=r.spawn('asteroid',r.x+2,r.y);
  tick(r,1);
  assert.ok(rock.dead);
  assert.ok(r.xp>0 && r.chain===1);
  assert.equal(r.hp,r.maxHp);
});

test('the compass fires four targeted shards per successful cast and none on a rejected activation',()=>{
  const r=runFor(),v=r.voyage;
  v.relics.add('compass');
  const enemy=r.spawn('husk',r.x+440,r.y);
  r.phase='draft';
  assert.equal(r.triggerActive(),false);
  assert.equal(r.shots.length,0);
  r.phase='running';
  assert.ok(r.triggerActive());
  assert.equal(r.triggerActive(),false);
  assert.equal(r.shots.length,4);
  assert.equal(new Set(r.shots.map(p=>p.angle)).size,4);
  assert.ok(r.shots.every(p=>p.target===enemy && p.damage===24));
});

test('a reflected orb is one piercing shard and can hit only the first two ships along its path',()=>{
  const r=runFor(),v=r.voyage;
  v.sample(r,'prism',45);
  const [last,mid,first]=[152,112,72].map(dx=>r.spawn('husk',r.x+dx,r.y));
  r.hostileOrb(r.x+30,r.y,Math.PI,160,9);
  v.reflect(r,r.coreRadius);
  assert.equal(r.hostile[0].life,0);
  assert.equal(r.shots.length,1);
  for (let i=0;i<6;i++) Disk.step(r,.05,r.stats());
  assert.deepEqual([first.hp,mid.hp,last.hp],[30,30,60]);
  assert.equal(r.shots.length,0);
});

test('destroying a splitter on top of the pilot gives its children half a second before contact',()=>{
  const r=runFor();
  r.kill(r.spawn('splitter',r.x,r.y),false);
  const children=r.enemies.filter(e=>e.type==='swarmer');
  assert.equal(children.length,3);
  for (const child of children) {
    assert.equal(child.contactAt,.5);
    child.hp=1000;
    child.x=r.x;child.y=r.y;
    r.updateEnemy(child,.01,r.stats());
  }
  assert.equal(r.hp,r.maxHp);
  const e=children[0]; e.age=.49; e.x=r.x;e.y=r.y;
  r.updateEnemy(e,.01,r.stats());
  assert.ok(r.hp<r.maxHp);
});

test('only devoured prey teach forms, with bounded progress and a single active chassis',()=>{
  const r=runFor(),v=r.voyage;
  for (const id of ['charger','swarmer','volatile','leech','mirror']) {
    const form=book.strain[id];
    r.kill(r.spawn(id),false);
    assert.equal(v.genes[form],0);
    const prey=r.spawn(id);
    prey.sample=true;
    r.kill(prey,true);
    assert.equal(v.genes[form],4);
    assert.ok(v.found.has(form));
    if (form!=='shell') assert.equal(v.form,'shell');
    v.sample(r,form,300);
    assert.equal(v.genes[form],45);
  }
  assert.ok(v.selectForm('prism'));
  assert.equal(v.selectForm('__proto__'),false);
  assert.equal(v.rank,3);
  assert.ok(v.found.has('naturalist'));
  const early=runFor();
  for (let i=0;i<65;i++) early.kill(early.spawn('swarmer'),true);
  assert.equal(early.voyage.genes.swarm,1);
});

test('hive, armor, phase, reflection and chain forms change combat and respect caps',()=>{
  const r=runFor(),v=r.voyage;
  for (const id of Object.keys(book.forms)) v.sample(r,id,45);
  const hull=r.spawn('husk',r.x+210,r.y);
  v.advance(r,.05,0);
  assert.equal(r.shots.length,4);
  v.selectForm('shell');
  r.hurt(20,0,0,hull,'collision');
  assert.equal(r.hp,91);assert.ok(hull.dead);
  r.invulnerable=0;
  v.selectForm('veil');v.advance(r,.05,145);
  assert.ok(r.invulnerable>0);
  v.selectForm('prism');
  for(let i=0;i<6;i++) r.hostileOrb(r.x,r.y,i,100,10);
  v.advance(r,.05,0);
  assert.equal(r.hostile.filter(p=>p.life>0).length,2);
  v.selectForm('chain');
  const wing=Array.from({length:60},()=>r.spawn('drifter',r.x+190,r.y-100));
  r.kill(wing[0],false);
  assert.equal(v.bursts.length,1);
  r.time+=.1;v.triggerBursts(r);
  assert.ok(wing.every(e=>e.dead));
  assert.ok(v.bursts.length<=16);
  for(let i=0;i<5;i++) { r.time+=.11;v.triggerBursts(r); }
  assert.equal(v.bursts.length,0);
});

test('routes retain their own timers, pause combat on choice, and reject duplicate or malformed picks',()=>{
  for (const [mode,route,shop,boss] of [['survival',32,85,150],['rift',14,30,54],['endless',622,685,750]]) {
    const r=runFor(mode);r.time=route-.05;r.step(.05);
    const v=r.voyage;
    assert.equal(r.phase,'course');
    assert.equal(v.offer.kind,'route');
    assert.equal(new Set(v.offer.options).size,2);
    tick(r,100);near(r.time,route);
    for (const index of [NaN,-1,.5,3,'0',null]) assert.equal(r.chooseCourse(index),false);
    assert.equal(r.triggerActive(),false);assert.equal(r.bufferedActive,null);
    const sector=v.offer.options[1];
    assert.ok(r.chooseCourse(1));
    assert.equal(r.chooseCourse(1),false);
    assert.equal(v.region,sector);
    assert.ok(r.hasOwned(book.regions[sector].gear));
    r.time=shop-.05;r.step(.05);
    assert.equal(v.offer.kind,'deal');
    assert.ok(r.chooseCourse(2));
    assert.equal(v.contracts.size,0);
    r.time=boss-.05;r.step(.05);
    assert.ok(r.enemies.some(e=>e.type===book.regions[sector].boss));
  }
});

test('all routes offer a usable recipe in the next ordinary hands, without suppressing mutations',()=>{
  for (const id of Object.keys(book.regions)) {
    const r=runFor();
    decision(r,'route',[id]);
    const v=r.voyage, recipe=v.recipe;
    assert.ok(v.licensed(book.regions[id].gear));
    assert.ok(r.makeDraft(null,7).every(c=>c.kind==='mutation'));
    for(let n=0; n<3; n++) {
      const hand=r.makeDraft(null,9);
      assert.equal(new Set(hand.map(c=>c.id)).size,3);
      const pick=hand.find(c=>c.blueprint);
      assert.ok(pick,id);
      r.applyCard(pick);
    }
    assert.ok(v.has(recipe));
    assert.equal(v.known.length,1);
    assert.equal(Flight.fusionProgress(r,recipe),4);
  }
});

const originalPairs=['thunder','kaleido','well','circuit','rain'];
test('all five route combinations trigger from real weapon fire, with no recursive rain',()=>{
  for (const id of originalPairs) {
    const recipe=book.recipes[id];
    const r=runFor(),v=r.voyage;
    for (const gear of recipe.pair) {
      r.addWeapon(gear);
      r.weapons.at(-1).level=2;
    }
    v.updateFusions(r);
    assert.ok(v.has(id));
    const weapon={rain:'nova',thunder:'comet',circuit:'tether',kaleido:'lance',well:'mine'}[id];
    const w=r.weapons.find(item=>item.id===weapon);
    w.cooldown=0; w.slot=0;
    for(const other of r.weapons) if(other!==w)other.cooldown=10;
    const aim=id==='kaleido' ? [28,100] : id==='well' ? [53,0] : [90,0];
    const first=r.spawn('husk',r.x+aim[0],r.y+aim[1]);
    const partner=r.spawn('husk',r.x+97,r.y+87);
    first.hp=partner.hp=450;
    const def=r.stats();def.rotation=0;
    Disk.step(r,.01,def);
    w.cooldown=10;
    if (id==='kaleido') {
      assert.ok(partner.hp<450);
      assert.ok(r.effects.some(f=>f.kind==='lance' && f.x===first.x));
    } else if (id==='circuit') {
      const before=partner.hp;
      r.hit(first,30);near(before-partner.hp,9.9);
      r.time=1;r.hit(first,30);near(before-partner.hp,9.9);
    } else if (id==='rain') {
      for(let i=0;i<7;i++) Disk.step(r,.05,def);
      assert.equal(r.zones.filter(z=>z.followup).length,3);
      for(let i=0;i<20;i++) Disk.step(r,.05,def);
      assert.equal(r.zones.length,0);
    } else if (id==='well') {
      for(let i=0;i<12;i++) Disk.step(r,.05,def);
      assert.equal(v.wells.length,1);
      const y=partner.y;v.pullWells(r,.1);assert.ok(partner.y<y);
    } else {
      for(let i=0;i<17;i++) Disk.step(r,.05,def);
      assert.ok(r.effects.some(f=>f.kind==='bolt'));
    }
  }
});

test('loadout capacity, manual refits and the legendary third slot are independent of weapon order',()=>{
  const r=runFor(),v=r.voyage;
  const pieces=new Set(originalPairs.flatMap(id=>book.recipes[id].pair));
  for (const id of [...pieces].reverse()) {
    assert.ok(r.addWeapon(id));
    r.weapons.at(-1).level=2;
  }
  v.updateFusions(r);
  assert.equal(v.known.length,5);assert.equal(v.fusions.length,2);
  const first=v.fusions[0];
  assert.ok(v.equip('rain'));assert.ok(!v.has(first));
  assert.equal(v.equip('rain'),false);
  decision(r,'legend',['crown']);
  assert.equal(v.fusions.length,3);assert.equal(v.amp,1.5);
  assert.ok(v.found.has('smith'));
});

test('five signed contracts apply real costs, rewards and safeguards',()=>{
  const r=runFor();r.addWeapon('spark');
  decision(r,'deal',['glassHull']);
  assert.deepEqual([r.maxHp,r.hp],[35,35]);
  const target=r.spawn('husk');r.hit(target,10);
  assert.equal(target.hp,30);
  decision(r,'deal',['copies']);
  r.weapons[0].cooldown=0;
  Disk.step(r,.05,r.stats());
  assert.equal(r.shots.length,2);
  near(Math.abs(r.shots[0].angle-r.shots[1].angle),Math.PI);
  near(r.weapons[0].cooldown,1.6/Catalog.weapons.spark.rate[0]-.05);
  decision(r,'deal',['tithe'],{weapon:'spark'});
  assert.equal(r.mass,50);
  assert.ok(r.weapons[0].evolved);assert.equal(r.starburst,STARBURST.charge);
  decision(r,'deal',['hunger']);
  near(r.stats().regen,0);r.hp=12;
  r.voyage.drain(r,1);near(r.hp,12-35*.018);
  r.kill(r.spawn('asteroid'),true);near(r.hp,12-35*.018+35*.04);
  decision(r,'deal',['pact'],{pact:'carrier'});
  const boss=r.enemies.find(e=>e.pact);
  assert.ok(boss);r.kill(boss,false);
  assert.equal(r.voyage.offer.kind,'legend');
  assert.ok(r.voyage.offer.options.every(id=>book.relics[id].legend));
  assert.ok(r.voyage.found.has('debtor'));
});

test('a lethal hull drain can spend the phoenix exactly once, and a dead pilot cannot heal by feeding',()=>{
  const r=runFor();
  decision(r,'deal',['hunger']);decision(r,'relic',['feather']);
  r.hp=.01;r.step(.1);
  near(r.hp,40);assert.equal(r.defeatCause,null);
  r.hp=.01;r.step(.1);
  assert.equal(r.phase,'lost');assert.equal(r.defeatCause,'hunger');
  r.kill(r.spawn('asteroid'),true);assert.equal(r.hp,0);
});

test('every sector boss changes phase under burst damage, then drops exactly one reward and removes its children',()=>{
  for(const id of Object.keys(book.guardians)) {
    const r=runFor(),v=r.voyage,e=guardians.summon(r,id);
    const start=e.maxHp;
    r.hit(e,1e8);assert.equal(e.hp,start);
    e.x=r.x+230; e.y=r.y;
    r.time=1;r.hit(e,1e8);near(e.hp,start/2);
    assert.equal(e.stage,2);
    r.hit(e,1e8);assert.ok(!e.dead);
    tick(r,10); // The second pattern is telegraphed while its owner is protected.
    assert.ok(v.warnings.some(p=>p.owner===e.id),id);
    tick(r,14);
    r.hit(e,1e8);r.hit(e,1e8);
    assert.ok(e.dead);assert.ok(e.parts.every(p=>p.dead));
    assert.equal(v.slain,1);assert.equal(r.bossKills,1);assert.equal(v.offers.length,1);
    r.step(.05);
    assert.ok(v.warnings.every(p=>p.owner!==e.id));
    assert.equal(r.phase,'course');
    assert.ok(r.chooseCourse(0));assert.equal(v.relics.size,1);
  }
});

test('breaking segments and docks removes armor. Twins share damage and an enemy meal gives no player XP',()=>{
  for (const [id,n] of [['serpent',20],['carrier',4]]) {
    const r=runFor(),e=guardians.summon(r,id);
    assert.equal(e.parts.length,n);
    const armor=guardians.armor(e);
    r.kill(e.parts[0],true);
    assert.ok(guardians.armor(e)<armor);assert.ok(r.xp>0);
    tick(r,6);
    assert.equal(r.enemies.filter(p=>p.owner===e.id).length,n-1);
  }
  const a=runFor(),twins=guardians.summon(a,'twins');a.time=2;
  a.hit(twins.parts[0],75);
  assert.equal(twins.hp,twins.maxHp-75);
  const b=runFor(),maw=guardians.summon(b,'ravager');
  maw.hp-=70;
  const rock=b.spawn('asteroid',maw.x,maw.y);
  b.step(.05);
  assert.ok(rock.dead);assert.ok(maw.hp>maw.maxHp-70);
  assert.deepEqual([b.xp,b.kills,maw.meals],[0,0,1]);
  const c=runFor();c.addWeapon('tether');c.addWeapon('comet');
  assert.deepEqual(guardians.summon(c,'echo').mimic,['tether','comet']);
});

test('warning lanes, disks and phase transitions cannot hit outside the displayed area or after the owner dies',()=>{
  const r=runFor(), v=r.voyage;
  guardians.mark(r,null,'lane',0,3,0,150,12,1,10);
  const p=v.warnings[0];
  for (const [x,y,hit] of [[-1,3,false],[1,15,false],[1,14,true],[151,3,false]]) assert.equal(guardians.inside(p,x,y),hit);
  guardians.mark(r,null,'disc',r.x,r.y,0,0,20,.95,12);
  const q=v.warnings[1];
  assert.equal(guardians.inside(q,r.x+20,r.y),false);
  r.time=.949;guardians.resolve(r);assert.equal(r.hp,100);
  r.time=.95;guardians.resolve(r);assert.equal(r.hp,88);
  r.time=2;r.invulnerable=0;
  const e=guardians.summon(r,'echo');
  guardians.mark(r,e,'disc',r.x,r.y,0,0,60,1,50);
  r.kill(e,false);
  r.time=4; guardians.resolve(r);
  assert.equal(r.hp,88);
});

test('guide ids are unique and bilingual. Collections merge only recognized entries without duplicate badges',()=>{
  const ids=Object.values(book.categories).flatMap(group=>Object.keys(group));
  assert.equal(new Set(ids).size,ids.length);
  for(const id of ids){
    const item=book.entries[id];
    I18n.setLang('zh');assert.match(item.name,/[\u4e00-\u9fff]/);
    I18n.setLang('en');assert.match(item.name,/[a-z]/);assert.ok(item.detail);
  }
  I18n.setLang('zh');
  assert.deepEqual(book.merge(['bogus','__proto__',null,'toString',true],['well','well']),['well']);
  assert.deepEqual(book.merge({},['shell']),['shell']);
  assert.ok(book.merge([],Object.keys(book.regions)).includes('sailor'));
  assert.ok(book.merge(Object.keys(book.guardians).slice(0,4),['echo']).includes('reaper'));
});

test('a phased enemy is skipped by existing links and a homing shard takes another target',()=>{
  const r=runFor(),v=r.voyage;
  const prey=r.spawn('charger',r.x+110,r.y);
  const other=r.spawn('husk',r.x+150,r.y);
  v.connect(r,other);
  const shot=Disk.projectile(r,r.x,r.y,0,150,300,20,'shard','#aef');
  shot.target=prey;
  prey.phased=true;
  r.hit(other,23,'lance');
  r.hit(prey,999,'shred');
  assert.equal(prey.hp,prey.maxHp);
  r.step(.05);
  assert.equal(shot.target,other);
  assert.equal(r.kills,0);
  prey.phased=false;
  r.hit(prey,5);
  near(prey.hp,prey.maxHp-5);
});

test('only a clean dodge of the entire grid earns a ward and counts once, even with an invulnerability window',()=>{
  for (const [x,y,clean] of [[0,0,false],[50,0,false],[0,50,false],[50,50,true]]) {
    const r=runFor(),v=r.voyage;
    r.invulnerable=2;
    for (const a of [0,Math.PI/2]) {
      guardians.mark(r,null,'lane',r.x-95*Math.cos(a),r.y-95*Math.sin(a),a,190,14,1,16);
    }
    r.x+=x;r.y+=y;r.time=1;guardians.resolve(r);
    assert.equal(v.cleanGrids,clean?1:0);
    assert.equal(v.gridWard,clean);
  }
  const r=runFor(),v=r.voyage;
  v.region='quarry';v.guardianAt=150;
  r.time=36;v.post(r,35.99);
  assert.equal(v.warnings[0].source,'debris');
  r.x+=150;r.time=38;guardians.resolve(r);
  assert.equal(v.cleanGrids,0);
});

test('a crowded warning list cannot split a grid or award a ward for a lone beam',()=>{
  for (const count of [18,19,20]) {
    const r=runFor(),v=r.voyage;
    v.region='glass';v.guardianAt=150;
    for (let i=0;i<count;i++) guardians.mark(r,null,'disc',r.x,r.y,0,0,15,9,12,{source:'debris'});
    r.time=2;v.post(r,1.99);
    assert.equal(v.warnings.filter(p=>p.source==='grid').length,count===18?2:0);
  }
  const r=runFor();
  guardians.mark(r,null,'lane',r.x-80,r.y+70,0,160,14,1,16);
  r.time=1;guardians.resolve(r);
  assert.equal(r.voyage.cleanGrids,0);
  assert.equal(r.voyage.gridWard,false);
});

test('perfect crossings bank one Prism Ward, spend it before Shell and never refresh on a blocked hit',()=>{
  const r=runFor(),v=r.voyage;
  const cross=(offset)=>{
    for (const a of [0,Math.PI/2]) {
      guardians.mark(r,null,'lane',r.x-100*Math.cos(a),r.y-100*Math.sin(a),a,200,14,1,16);
    }
    r.x+=offset;r.y+=offset;r.time+=1;guardians.resolve(r);
  };
  cross(50);cross(50);
  assert.equal(v.gridWard,true);
  r.invulnerable=.1;r.hurt(12);
  assert.equal(v.gridWard,true);
  r.invulnerable=0;r.mutations.add('shell');
  assert.equal(v.cleanGrids,2);
  cross(0);
  assert.equal(v.gridWard,false);
  assert.equal(v.cleanGrids,2);
  assert.equal(r.hp,100);
  assert.equal(r.shielded,true);
  r.invulnerable=0;r.hurt(17);
  assert.ok(!r.shielded);
  assert.equal(r.hp,100);
  r.invulnerable=0;r.hurt(17);
  assert.equal(r.hp,83);
  cross(60);
  v.contracts.add('hunger');v.drain(r,1);
  assert.ok(v.gridWard);near(r.hp,81.2);
});

test('a guardian telegraphs its second phase before it can be burst down',()=>{
  for (const id of Object.keys(book.guardians)) {
    const r=runFor(),e=guardians.summon(r,id);
    e.x=r.x+240; e.y=r.y;
    r.time=1;r.hit(e,1e7);
    tick(r,2);
    const first=r.voyage.warnings.filter(p=>p.owner===e.id).sort((a,b)=>a.at-b.at)[0];
    assert.ok(first,id);
    assert.ok(first.at<=e.guardUntil,id);
    while (r.time+.05<first.at) { r.step(.05);r.hit(e,1e7);assert.ok(!e.dead,id); }
    tick(r,10);r.hit(e,1e7);assert.ok(e.dead,id);
    assert.equal(r.voyage.slain,1);
  }
});

test('the second Rift route leaves space for a guardian before the final dwarf',()=>{
  const r=runFor('rift'),v=r.voyage;
  r.time=95.95;r.step(.05);
  assert.equal(v.offer.kind,'route');
  r.chooseCourse(0);assert.equal(v.guardianAt,138);
  r.time=137.95;r.step(.05);
  assert.equal(v.arrivals,1);
  tick(r,2);
  assert.equal(r.enemies.filter(e=>e.guardian).length,1);
});

test('a perfect opener banks its full XP through six distinct decisions, then releases the queue',()=>{
  for (const mode of ['survival','rift','endless']) {
    const r=runFor(mode);
    r.feed(500/r.mode.xp);
    let spent=0;
    for (const at of [3,4.7,6.4,8.1,9.8,11.5]) {
      r.time=at-.01;
      r.checkDraft();
      assert.equal(r.phase,'running');
      near(r.xp,500-spent);
      spent+=10+5*r.level+r.level*r.level;
      r.time=at;
      r.checkDraft();
      assert.equal(r.phase,'draft');
      near(r.xp,500-spent);
      if (at===11.5) assert.ok(r.choices.every(c=>c.kind==='mutation'));
      r.choose(0);
    }
    assert.equal(r.phase,'draft');
    assert.equal(r.level,8);
  }
  const fast=runFor();
  fast.time=3;fast.feed(100);fast.checkDraft();
  assert.ok(fast.takeAll());
  assert.equal(fast.level,4);
  assert.equal(fast.xp,26);
  assert.equal(fast.phase,'running');
});

test('Insatiable heals once for a devour, never for a ranged kill or a reflection',()=>{
  const r=runFor(),v=r.voyage;
  v.contracts.add('hunger');r.hp=40;
  r.kill(r.spawn('asteroid'),true);near(r.hp,44);
  r.kill(r.spawn('charger'),false);near(r.hp,44);
  v.sample(r,'prism',45);
  r.hostileOrb(r.x+44,r.y,0,100,10);
  v.reflect(r,r.coreRadius);near(r.hp,44);
  r.hp=99;
  r.kill(r.spawn('asteroid'),true);near(r.hp,100);
  r.hp=0;
  r.kill(r.spawn('asteroid'),true);near(r.hp,0);
});

test('an active skill interrupts a casting guardian within 340, leaving sector hazards alone',()=>{
  for (const distance of [340,340.1]) {
    const r=runFor(),v=r.voyage, boss=guardians.summon(r,'echo');
    r.time=3;
    boss.x=r.x+distance;boss.y=r.y;
    guardians.mark(r,boss,'lane',boss.x,boss.y,Math.PI,370,13,1,14);
    guardians.mark(r,boss,'fan',boss.x,boss.y,Math.PI,115,0,1.25,14,{count:2});
    guardians.mark(r,null,'disc',r.x+170,r.y,0,0,30,1,10,{source:'debris'});
    const inRange=distance===340;
    assert.equal(v.counterTarget(r),inRange?boss:null);
    assert.equal(r.triggerActive(NaN,1),false);
    assert.equal(v.warnings.length,3);
    assert.ok(r.triggerActive(1,0));
    assert.equal(v.warnings.length,inRange?1:3);
    assert.equal(v.warnings.at(-1).source,'debris');
    assert.equal(v.breaks,inRange?1:0);
    assert.equal(v.found.has('counter'),inRange);
    assert.equal(boss.staggerUntil>r.time,inRange);
  }
});

test('the closest casting core wins over a nearby dock and cannot be interrupted twice by one input',()=>{
  const r=runFor(),v=r.voyage;
  const carrier=guardians.summon(r,'carrier'),other=guardians.summon(r,'echo');
  carrier.x=r.x+205;carrier.y=r.y;
  const pod=carrier.parts[0];pod.x=r.x+72;pod.y=r.y;
  other.x=r.x+150;other.y=r.y+29;
  r.time=1;
  for (const boss of [carrier,other]) guardians.mark(r,boss,'lane',boss.x,boss.y,Math.PI,390,20,1,20);
  assert.equal(v.counterTarget(r),other);
  assert.ok(r.triggerActive(1,0));
  assert.equal(r.triggerActive(),false);
  assert.equal(v.breaks,1);
  assert.deepEqual(v.warnings.map(w=>w.owner),[carrier.id]);
  assert.ok(!carrier.dead && !other.dead);
});

test('a blocked blink cannot interrupt and a valid one uses the pre-jump position',()=>{
  const r=new Run('wormhole',{},()=>.33),v=r.voyage;
  r.enemies=[];
  r.x=r.bounds().left+r.coreRadius;
  const boss=guardians.summon(r,'echo');
  boss.x=r.x+405;boss.y=r.y;
  guardians.mark(r,boss,'lane',boss.x,boss.y,Math.PI,390,20,1,20);
  assert.equal(r.triggerActive(-1,0),false);
  assert.equal(v.breaks,0);
  assert.ok(r.triggerActive(1,0));
  assert.equal(v.breaks,0);
  assert.equal(v.counterTarget(r),boss);
});

test('buffered input can only interrupt when the skill actually fires',()=>{
  const r=runFor(),v=r.voyage,boss=guardians.summon(r,'echo');
  boss.x=r.x+240; boss.y=r.y;
  r.time=2;r.activeReady=2.08;
  guardians.mark(r,boss,'lane',boss.x,boss.y,Math.PI,390,20,1,20);
  assert.equal(r.triggerActive(),false);
  assert.ok(r.bufferedActive);
  assert.equal(v.breaks,0);
  tick(r,2);
  assert.equal(v.breaks,1);
  assert.equal(v.warnings.length,0);
});

test('when route gear completes a fusion the unlock gets priority over the arrival label',()=>{
  const r=runFor(),v=r.voyage;
  r.addWeapon('pulse');r.weapons[0].level=3;
  decision(r,'route',['quarry']);
  assert.equal(v.surge.id,'well');assert.ok(v.has('well'));
  assert.ok(v.found.has('quarry') && v.found.has('well'));
});

test('leaving a sector clears pending grid and debris strikes but keeps a live guardian attack',()=>{
  for (const [mode,at] of [['rift',96],['survival',322],['endless',622]]) {
    for (const sector of ['quarry','glass']) {
      const r=runFor(mode),v=r.voyage;
      r.time=at-2;
      v.stage=1;
      v.enter(r,sector);
      r.time=at-1;
      v.post(r,r.time-.05);
      assert.ok(v.warnings.some(p=>p.source===(sector==='glass'?'grid':'debris') && p.at>at));
      const boss=guardians.summon(r,'echo');
      guardians.mark(r,boss,'disc',r.x+120,r.y,0,0,20,2,18);
      r.time=at-.05;
      r.step(.05);
      assert.equal(v.offer.kind,'route');
      assert.deepEqual(v.warnings.map(p=>p.owner),[boss.id]);
      assert.ok(r.chooseCourse(2));
      tick(r,10);
      assert.equal(r.hp,r.maxHp);
      assert.equal(v.gridWard,false);
    }
  }
});

test('simultaneous guardian kills cannot offer an owned relic or leave an empty reward screen',()=>{
  const r=runFor('endless'),v=r.voyage;
  v.relics.add('compass');
  for (const id of ['echo','carrier','serpent']) r.kill(guardians.summon(r,id),false);
  r.step(.05);
  assert.equal(r.phase,'course');
  const first=v.offer.options[0];
  assert.ok(r.chooseCourse(0));
  assert.equal(v.offer.options.length,1);
  assert.ok(!v.offer.options.includes(first));
  assert.equal(r.chooseCourse(1),false);
  assert.ok(r.chooseCourse(0));
  assert.equal(v.relics.size,3);
  assert.equal(r.phase,'running');
  assert.equal(v.offer,null);
});

test('an active skill breaking a windup at half health still gives time to move before phase two',()=>{
  const r=runFor(),v=r.voyage;
  const boss=guardians.summon(r,'echo');
  boss.x=r.x+140;boss.y=r.y;boss.hp=boss.maxHp/2+1;
  r.time=.8;
  guardians.mark(r,boss,'lane',boss.x,boss.y,Math.PI,370,13,1,14);
  assert.ok(r.triggerActive(1,0));
  tick(r,5);
  assert.equal(v.breaks,1);
  assert.equal(boss.stage,2);
  assert.ok(boss.staggerUntil>r.time);
  assert.equal(v.windingUp(r,boss.id),false);
  while (r.time+.05<boss.staggerUntil) {
    r.step(.05);
    assert.equal(v.windingUp(r,boss.id),false);
  }
  tick(r,2);
  assert.ok(v.windingUp(r,boss.id));
  r.kill(boss,false);
  assert.equal(v.windingUp(r,boss.id),false);
});

test('early route gear earns the same evolution focus as any other equipped weapon',()=>{
  for (const mode of ['survival','endless','rift']) {
    for (const id of ['quarry','yard','maw']) {
      const r=runFor(mode), gear=book.regions[id].gear;
      r.time=mode==='rift' ? 14:32;
      r.addWeapon('spark');
      decision(r,'route',[id]);
      assert.equal(r.outerUnlocked,false);
      r.applyCard({kind:'weapon',id:gear});
      const hand=r.makeDraft(null,8);
      assert.equal(hand[0].id,gear);
      assert.equal(hand[0].focus,true);
      assert.equal(new Set(hand.map(c=>c.id)).size,3);
      r.applyCard(hand[0]);
      const next=r.makeDraft(null,10);
      assert.equal(next[0].id,gear);
      r.applyCard(next[0]);
      assert.equal(r.starburstReady,true);
      assert.ok(!r.draftPools(12).weapon.includes(gear));
      assert.ok(!r.makeDraft(null,12).some(c=>c.focus));
    }
  }
});
