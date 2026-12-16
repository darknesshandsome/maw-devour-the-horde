const test = require('node:test');
const assert = require('node:assert/strict');
const Career = require('../career.js');
const Catalog = require('../catalog.js');
const I18n = require('../i18n.js');
const Signatures = require('../signatures.js');
const Frontier = require('../frontier.js');
const Progress = require('../progress.js');
const {Run, voyages} = require('../engine.js');

function profile(raw,extra={}) {
  const save = {core:'singularity',dm:0,logbook:[],training:{},overrunRecords:{},...extra};
  save.career=Career.normalize(raw,save,extra.core);
  return save;
}
const runFor=(id,upgrades={},core='singularity')=>new Run(core,{mission:id,...upgrades},()=>.37);
const rec=(masks)=>Object.fromEntries(Career.stages.map((m,i)=>[m.id,{mask:masks[i]}]));
const full=()=>profile({records:rec([7,7,7,7,7])});
function settleStage(save,r) {
  const t=Career.ticket(r), after=Career.settle(save,t);
  return {after,delta:Career.delta(save,after,t)};
}

test('two starters, old selection and verifiable old achievements survive a round trip',()=>{
  assert.deepEqual(Career.available(profile()),['singularity','pulsar']);
  for (const id of ['constructor','toString','__proto__',null,{},'']) {
    assert.equal(Career.unlocked(profile(),id),false);
    assert.equal(Career.open(profile().career,id),false);
    assert.equal(Career.mission(id),undefined);
  }
  const a=profile(undefined,{core:'wormhole',overrunRecords:{endless:{bestLevel:21}},
    logbook:['thunder','well','rain','serpent','twins']});
  assert.deepEqual(Career.available(a),['singularity','pulsar','quasar','wormhole','binary','whitehole','neutron']);
  assert.equal(Career.nextQuest(a).id,'magnetar');
  assert.equal(Progress.bestLevel(a),21);
  const b=profile(JSON.parse(JSON.stringify(a.career)),{core:'pulsar',logbook:a.logbook});
  assert.deepEqual(Career.available(a),Career.available(b));
  assert.equal(Career.quest(b,'wormhole').value,0);
  assert.equal(Career.unlocked(profile({kept:[]},{core:'magnetar'}),'magnetar'),false);
});

test('retiring or losing records a single-run best without adding attempts or granting campaign stars',()=>{
  let save=Career.track(profile(),'wormhole');
  for (const phase of ['retired','lost']) {
    const r=runFor('quarry',{target:'wormhole'});
    r.phase=phase; r.level=phase==='retired'?5:20;
    r.collapses=20; r.bestCollapse=phase==='retired'?8:1;
    r.cleanGates=phase==='retired'?2:1;
    r.voyage.fusions=['well'];
    const {after,delta}=settleStage(save,r);
    assert.equal(delta.bonus+delta.stars,0);
    assert.deepEqual(delta.unlocked,phase==='retired'?['whitehole']:[]);
    assert.deepEqual(delta.tracked,{id:'wormhole',value:r.cleanGates,best:2});
    assert.equal(Career.quest(after,'binary').value,1);
    assert.equal(Career.open(after.career,'yard'),false);
    assert.equal(Progress.bestLevel(after),r.level);
    save=profile(after.career,after);
  }
  assert.deepEqual(Career.available(save),['singularity','pulsar','whitehole']);
});

test('malformed saves cannot buy talents, skip stages or smuggle unknown ids',()=>{
  const data={kept:['__proto__','pulsar','unknown'],throws:-9,collapses:NaN,level:Infinity,
    records:{quarry:{mask:3,fastest:555,bestTime:Infinity},yard:{mask:6},binary:{mask:7},glass:{mask:7}},
    bests:{quasar:'1',binary:-3,whitehole:NaN},tracked:'constructor',alternates:{scout:7,armor:'1',strike:17},
    talents:{armor:8,scout:3,strike:-1000,unknown:3}};
  const {career:c}=profile(data);
  assert.deepEqual(c.kept,['pulsar']);
  assert.equal(c.level,0);
  assert.equal(c.tracked,null);
  assert.equal(Object.values(c.bests).reduce((s,n)=>s+n),0);
  assert.deepEqual(c.alternates,{scout:1,armor:0,strike:0});
  assert.equal(c.records.quarry.fastest,80);
  assert.equal(c.records.binary.mask,0);
  assert.equal(Career.stars(c),2);
  assert.equal(Career.points(c),0);
  assert.deepEqual(c.talents,{scout:1,armor:1,strike:0});
  assert.equal(Career.recommend(c).id,'yard');
  assert.equal(Career.open(c,'glass'),false);
  assert.deepEqual(profile(c).career,c);
});

test('each star can be spent once and rank-aware refunds return the original price',()=>{
  let save=full();
  for (const [id,rank,d] of [['armor',0,-1],['armor',0,2],['armor','0',1],['armor',1,1],
    ['armor',0,NaN],['__proto__',0,1],['toString',0,-1]]) {
    assert.equal(Career.refit(save,id,rank,d),save);
  }
  assert.equal(Career.points(save.career),15);
  for (const id of Object.keys(Career.talents)) for (let i=0;i<3;i++) {
    const price=Career.costs[i], prev=save;
    save=Career.refit(save,id,i,1);
    assert.equal(Career.points(save.career),Career.points(prev.career)-price);
    assert.equal(Career.refit(save,id,i,1),save);
    assert.equal(prev.career.talents[id],i);
    assert.deepEqual(Career.refit(save,id,i+1,-1),prev);
  }
  assert.equal(Career.points(save.career),0);
  assert.equal(Career.refit(save,'scout',3,1),save);
  const empty=profile();
  assert.equal(Career.refit(empty,'armor',0,1),empty);
  assert.equal(Career.stars(empty.career),0);
});

test('the nine default talents have gameplay effects with a strict 60-second XP window',()=>{
  const r=runFor(null,{talents:{scout:3,armor:3,strike:3}},'binary');
  const bare=runFor(null,{},'binary');
  assert.equal(r.stats().magnet,bare.stats().magnet*1.15);
  assert.equal(r.rerolls,bare.rerolls+1);
  r.time=59.99; r.feed(10); assert.equal(r.xp,11);
  r.time=60; r.feed(10); assert.equal(r.xp,21);
  assert.equal(r.hp,r.maxHp); assert.equal(r.hp,bare.hp+10);
  assert.equal(r.voyage.gridWard,true);
  r.hurt(20); assert.equal(r.hp,r.maxHp); assert.equal(r.voyage.gridWard,false);
  r.invulnerable=0; r.hurt(20,0,0,r.enemies[0]); assert.equal(r.hp,r.maxHp-17);
  r.invulnerable=0; r.hurt(20); assert.equal(r.hp,r.maxHp-37);
  assert.equal(r.activeStatus().max,5.5*.92);
  assert.ok(r.triggerActive()); assert.equal(r.activeReady,60+5.5*.92);
  assert.equal(r.overdriveUntil,63.6,'Ignition stacks with the Binary active');
  assert.deepEqual(r.weapons.map(w=>w.level),[2,1]);
  const blink=runFor('glass',{talents:{strike:2}},'wormhole');
  assert.ok(blink.triggerActive(1,0));
  assert.equal(blink.activeReady,3*.92);
  assert.equal(blink.blinkReady,blink.activeReady);
  assert.equal(blink.activeRemaining,blink.activeStatus().max);
});

test('the previous pilot milestones migrate once and all challenge counters start fresh',()=>{
  const raw={schema:1,kept:['quasar'],throws:4,collapses:9,level:5,records:rec([7]),talents:{strike:2}};
  const old=profile(raw,{logbook:['twins','echo','well','thunder','circuit']});
  assert.equal(Career.available(old).length,8);
  assert.equal(Career.points(old.career),0);
  assert.equal(Career.perks(old.career.talents).haste,true);
  assert.deepEqual(profile(old.career).career,old.career);
  assert.equal('throws' in old.career,false);
  assert.equal(Object.values(old.career.bests).every(x=>x===0),true);
  const fresh=profile({...raw,schema:2,kept:[]},{bestLevel:50,logbook:old.logbook});
  assert.deepEqual(Career.available(fresh),Career.starters);
  assert.equal(Career.track(fresh,'singularity'),fresh);
  assert.equal(Career.track(fresh,'__proto__'),fresh);
  assert.equal(Career.track(old,'binary'),old);
});

test('White Hole counts only enemy ships killed by one collapse, across neither rocks nor casts',()=>{
  const r=runFor(null);r.enemies=[];
  const collapse=n=>{
    for(let i=0;i<n;i++)r.spawn('drifter',r.x+80,r.y+i);
    for(let i=0;i<8;i++)r.spawn('asteroid',r.x,r.y+i);
    r.beginCollapse();r.updateCollapse(.5,r.stats());
  };
  collapse(3);collapse(5);collapse(4);
  assert.equal(r.bestCollapse,5);
  assert.equal(Career.unlocked(settleStage(profile(),r).after,'whitehole'),false);
  collapse(8);
  const old=Career.track(profile(),'whitehole');
  const {after,delta}=settleStage(old,r);
  assert.deepEqual(delta.unlocked,['whitehole']);
  assert.equal(after.career.tracked,null);
  assert.equal(Career.unlocked(profile(after.career),'whitehole'),true);
});

test('Wormhole requires a full relay on one health bar, ignores prior damage and allows shielding',()=>{
  const r=runFor(null,allRight);
  relay(r,()=>r.hurt(10));assert.equal(r.cleanGates,1);
  assert.equal(r.voyage.found.has('crossing'),false);
  r.invulnerable=0;
  relay(r,()=>r.hurt(70));assert.equal(r.rescueUsed,true);
  assert.equal(r.cleanGates,1);
  r.invulnerable=0;r.voyage.gridWard=true;
  relay(r,()=>r.hurt(90));
  assert.equal(r.cleanGates,3);assert.ok(r.voyage.found.has('crossing'));
  assert.deepEqual(settleStage(profile(),r).delta.unlocked,['wormhole']);
});

test('Neutron checks one carrier before its children despawn and snapshots the exact hull percentage',()=>{
  for (const [docks,percent] of [[3,100],[4,79.99],[4,80]]) {
    const r=runFor(null,{hull:3});
    r.enemies=[];
    const first=voyages.guardians.summon(r,'carrier');
    for(const p of first.parts.slice(0,docks))r.kill(p,false);
    assert.equal(Career.progress(r,'neutron'),docks);
    r.hp=r.maxHp*percent/100;
    r.kill(first,false);
    r.hp=r.maxHp;
    const other=voyages.guardians.summon(r,'carrier');
    r.kill(other.parts[2],false);
    r.kill(other,false);
    if (docks===4) assert.ok(Math.abs(r.voyage.siegeHull-percent)<1e-8);
    else assert.equal(r.voyage.siegeHull,null);
    assert.equal(Career.unlocked(settleStage(profile(),r).after,'neutron'),docks===4 && percent>=80);
  }
});

test('Magnetar requires the same phase-two guardian inside a six-second window',()=>{
  for(const [delay,matched,stage] of [[6,true,2],[6.01,true,2],[2,false,2],[2,true,1]]) {
    const r=runFor(null,{hull:3}),v=r.voyage;
    r.enemies=[];
    const a=voyages.guardians.summon(r,'echo'), b=voyages.guardians.summon(r,'twins');
    a.x=r.x+165;a.y=r.y;r.time=1;a.stage=stage;
    voyages.guardians.mark(r,a,'lane',a.x,a.y,0,320,14,1,10);
    assert.ok(r.triggerActive());
    assert.equal(v.breaks,1);
    r.time+=delay;
    r.kill(matched?a:b,false);
    r.hp=r.maxHp;
    const {after}=settleStage(profile(),r);
    assert.equal(v.finishDelay,matched && stage===2 ? delay : null);
    assert.equal(Career.unlocked(after,'magnetar'),stage===2 && matched && delay<=6);
  }
});

test('Binary requires both equipped recipes and an evolution at once, independent of the logbook',()=>{
  const a=runFor(null), b=runFor(null);
  for(const id of ['tether','comet','arc','arc','arc']) a.applyCard({kind:'weapon',id});
  assert.equal(a.voyage.fusions.length,2);
  const left=settleStage(profile(),a).after;
  for(let i=0;i<6;i++) b.applyCard({kind:'weapon',id:'arc'});
  assert.ok(b.weapons.some(w=>w.evolved));
  const other=settleStage(left,b).after;
  assert.equal(Career.unlocked(other,'binary'),false);
  for(let i=0;i<6 && !a.weapons.find(w=>w.id==='arc').evolved;i++)a.applyCard({kind:'weapon',id:'arc'});
  assert.equal(Career.unlocked(settleStage(other,a).after,'binary'),true);
});

test('tracking Quasar guarantees the first offer but never signs it or counts two ordinary guardians',()=>{
  for (let seed=0;seed<30;seed++) {
    const r=runFor('quarry',{target:'quasar'}), v=r.voyage;
    v.seed=seed;
    v.market(r);
    assert.ok(v.offer.options.includes('pact'));
    assert.equal(v.contracts.has('pact'),false);
    r.phase='course';
    const sign=seed%2===1;
    assert.ok(r.chooseCourse(sign?v.offer.options.indexOf('pact'):2));
    assert.equal(v.contracts.has('pact'),sign);
    const first=sign?r.enemies.find(e=>e.pact):voyages.guardians.summon(r,'twins');
    assert.ok(first);r.kill(first,false);
    assert.equal(Career.progress(r,'quasar'),1);
    const objective=voyages.guardians.summon(r,'serpent');
    objective.objective=true;r.kill(objective,false);
    assert.equal(Career.progress(r,'quasar'),sign?2:1);
    assert.equal(Career.unlocked(settleStage(profile(),r).after,'quasar'),sign);
  }
});

test('nine switches persist independently and stale, unpaid or invalid switches do nothing',()=>{
  let save=full();
  for (const id of Object.keys(Career.talents)) {
    for (let i=0;i<3;i++) {
      assert.equal(Career.choose(save,id,i,i,1),save);
      save=Career.refit(save,id,i,1);
      for (const [rank,row,choice] of [[i,i,1],[i+1,-1,1],[i+1,i,2],[i+1,i,'1'],[i+1,NaN,0]]) {
        assert.equal(Career.choose(save,id,rank,row,choice),save);
      }
      const price=Career.points(save.career);
      save=Career.choose(save,id,i+1,i,1);
      assert.equal(Career.points(save.career),price);
      assert.equal(Career.choose(save,id,i+1,i,1),save);
    }
  }
  assert.equal(Career.choose(save,'constructor',3,0,1),save);
  assert.deepEqual(profile(save.career).career,save.career);
  assert.deepEqual(save.career.alternates,{scout:7,armor:7,strike:7});
  const all=Career.perks(save.career.talents,save.career.alternates);
  assert.equal(Object.keys(all).length,9);
  for (const branch of Object.values(Career.talents)) for (const [a,b] of branch.nodes) {
    assert.equal(all[a.id],undefined); assert.equal(all[b.id],true);
  }
  save=Career.refit(save,'scout',3,-1);
  save=Career.choose(save,'armor',3,1,0);
  assert.deepEqual(save.career.alternates,{scout:3,armor:5,strike:7});
  assert.equal(Career.points(save.career),2);
});

const allRight={talents:{scout:3,armor:3,strike:3},alternates:{scout:7,armor:7,strike:7}};
function relay(run,afterFirst) {
  run.relay={points:Array.from({length:3},()=>({x:run.x,y:run.y})),index:0,until:run.time+12};
  run.updateRelay(run.time);
  afterFirst?.();
  run.updateRelay(run.time);run.updateRelay(run.time);
}

test('Survey choices trade early power for mobility, crossing rewards and XP after the first minute',()=>{
  const r=runFor(null,allRight), base=runFor(null);
  assert.equal(r.stats().magnet,base.stats().magnet);
  assert.equal(r.stats().speed,base.stats().speed*1.08);
  assert.equal(r.rerolls,2);
  relay(r);assert.equal(r.rerolls,5);assert.match(r.banner.sub,/\+3/);
  r.time=59.999;r.feed(100);assert.equal(r.xp,100);
  r.time=60;r.feed(100);assert.equal(r.xp,218);
});

test('Repair respects Insatiable, Screen reduces orbs only and Rescue cannot revive or fire twice',()=>{
  const r=runFor(null,allRight);
  assert.equal(r.maxHp,100);assert.equal(r.voyage.gridWard,false);
  assert.equal(r.stats().regen,.6);
  r.voyage.contracts.add('hunger'); assert.equal(r.stats().regen,0);
  r.voyage.contracts.clear();
  r.enemies=[]; r.weapons=[];
  r.hostileOrb(r.x,r.y,0,130,20);
  r.step(.01);assert.equal(r.hp,84.4);
  r.invulnerable=0;r.hurt(20,0,0,r.spawn('husk'));
  assert.equal(r.hp,64.4);
  r.hp=40;r.invulnerable=0;r.hurt(10);
  assert.equal(r.hp,30);assert.equal(r.rescueUsed,false);
  const before=r.metrics.damageTaken;
  r.invulnerable=0;r.hurt(10);
  assert.equal(r.hp,45);assert.equal(r.metrics.damageTaken,before+10);
  r.invulnerable=0;r.hurt(20);
  assert.equal(r.hp,25);
  const lethal=runFor(null,allRight);
  lethal.hurt(100);assert.equal(lethal.hp,0);assert.equal(lethal.rescueUsed,false);
});

test('Rupture multiplies only a collapse, Reflux stacks with Dynamo, and Flare caps both evolution routes at 100',()=>{
  const burst=r=>{
    r.enemies=[];
    const ship=r.spawn('husk',r.x+85,r.y); ship.hp=1000;
    r.beginCollapse();r.updateCollapse(.5,r.stats());
    return 1000-ship.hp;
  };
  assert.ok(Math.abs(burst(runFor(null,allRight))-burst(runFor(null))*1.3)<1e-6);
  const blink=runFor(null,allRight,'wormhole');
  assert.ok(blink.triggerActive(1,0));assert.equal(blink.activeRemaining,3);
  assert.equal(blink.overdriveUntil,0);
  blink.beginCollapse();
  assert.equal(blink.activeReady,1.8);assert.equal(blink.blinkReady,1.8);
  blink.hp=72;blink.mutations.add('dynamo');blink.beginCollapse();
  assert.equal(blink.activeRemaining,0);assert.equal(blink.blinkReady,0);assert.equal(blink.hp,75);
  for(const market of [false,true]) {
    const r=runFor(null,allRight);
    const w=r.weapons[0];
    assert.equal(w.level,1);
    if(market) {
      r.voyage.offers.push({kind:'deal',options:['tithe'],weapon:w.id});
      r.phase='course';assert.ok(r.chooseCourse(0));
    } else for(let n=0;n<10 && !w.evolved;n++)r.applyCard({kind:'weapon',id:w.id});
    assert.ok(w.evolved);assert.ok(r.starburstReady);assert.equal(r.starburst,100);
    assert.ok(r.triggerActive());assert.equal(r.starburst,0);
    for(let i=0;i<99;i++)r.kill(r.spawn('swarmer'),false);
    assert.equal(r.starburstReady,false);
    r.kill(r.spawn('asteroid'),true);assert.equal(r.starburst,99);
    r.kill(r.spawn('swarmer'),false);assert.ok(r.starburstReady);
    r.kill(r.spawn('swarmer'),false);assert.equal(r.starburst,100);
  }
});

test('collision resistance preserves precise HP without floating point noise in the damage label',()=>{
  const r=runFor(null,{talents:{armor:2}});
  r.hurt(13,0,0,r.enemies[0]);
  assert.equal(r.hp,r.maxHp-11.05);
  assert.equal(r.effects.find(f=>f.kind==='label').text,'−11.05');
});

test('first clear is paid once, extra objectives combine across wins and failures never improve fastest',()=>{
  let save=profile(undefined,{dm:123,riftRecord:{bestTime:96,bestLevel:8,bestKills:812}});
  const r=runFor('quarry');
  r.hp=r.maxHp*.5; r.time=61; r.phase='won'; r.missionCleared=true;
  r.oreDevoured=2;
  const t=Career.ticket(r), result=settleStage(save,r);
  assert.equal(result.delta.bonus,15);
  assert.equal(result.delta.mask,3); assert.equal(result.delta.stars,2);
  assert.equal(result.after.dm,123+r.reward()+15);
  assert.equal(result.after.riftRecord,save.riftRecord);
  save=result.after;
  r.hp-=.01; r.oreDevoured=3; r.time=56;
  const next=settleStage(save,r);
  assert.equal(next.delta.bonus,0); assert.equal(next.delta.stars,1);
  assert.equal(next.delta.mask,5); assert.equal(next.after.career.records.quarry.mask,7);
  assert.equal(next.after.career.records.quarry.fastest,56);
  assert.equal(next.after.dm,save.dm+r.reward());
  assert.equal(Career.settle(next.after,t).career.records.quarry.fastest,56);
  r.phase='lost'; r.time=33; r.missionCleared=false;
  assert.equal(settleStage(next.after,r).after.career.records.quarry.fastest,56);
  assert.equal(Career.open(next.after.career,'yard'),true);
  assert.equal(Career.stars(next.after.career),3);
});

for (const m of Career.stages) {
  test(m.id+' campaign skips forks and uses its own market, gear and guardian',()=>{
    const r=runFor(m.id);
    r.nextFleet=r.nextPulse=r.nextElite=r.nextAnomaly=Infinity;
    r.enemies.length=0; r.spawnCredit=-1e6;
    assert.equal(r.voyage.region,m.id);
    assert.ok(r.hasOwned(m.region.gear));
    assert.ok(r.voyage.found.has(m.id));
    assert.equal(r.mode.duration,m.limit);
    assert.equal(Catalog.modes.rift.duration,180);
    assert.deepEqual(r.nextEvent(),{id:'market',at:m.marketAt});
    r.time=13.99; r.step(.02);
    assert.equal(r.voyage.offer,null);
    r.time=m.marketAt-.01; r.step(.02);
    assert.equal(r.voyage.offer.kind,'deal');
    assert.equal(r.chooseCourse(2),true);
    assert.deepEqual(r.nextEvent(),{id:'guardian',at:m.bossAt});
    r.time=m.bossAt-.01; r.step(.02);
    assert.equal(r.voyage.arrivals,1);
    const guardian=r.enemies.find(e=>e.objective);
    assert.ok(guardian);
    assert.equal(guardian.type,m.region.boss);
    assert.equal(r.enemies.filter(e=>e.boss).length,1);
    assert.deepEqual(r.nextEvent(),{id:'deadline',at:m.limit});
    assert.equal(m.check(r),false);
    r.oreDevoured=3; r.voyage.fusions=['well','thunder']; r.collapses=3; r.voyage.cleanGrids=4;
    assert.equal(m.check(r),true);
    r.kill(guardian,false);
    r.step(.02);
    assert.equal(r.phase,'won');
    assert.ok(r.voyage.found.has(m.region.boss));
    assert.equal(r.voyage.offer,null);
    assert.equal(Career.ticket(r).mask,7);
    assert.ok(r.time<m.limit);
  });

  test(m.id+' timeout is a loss and optional guardians cannot clear a stage',()=>{
    const r=runFor(m.id);
    const pact=voyages.guardians.summon(r,'twins',true);
    r.kill(pact,false);
    assert.equal(r.voyage.offer.kind,'legend');
    assert.equal(r.missionCleared,false);
    r.time=m.limit-.01; r.step(.02);
    assert.equal(r.phase,'lost');
    assert.equal(r.defeatCause,'deadline');
    assert.equal(Career.ticket(r).mask,0);
    const tie=runFor(m.id);
    tie.missionCleared=true; tie.time=m.limit; tie.hp=0;
    tie.step(1/60);
    assert.equal(tie.phase,'lost');
    assert.equal(Career.ticket(tie).mask,0);
  });
}

// Compare the actual successful cast against the same cast without a branch.
// Fixed targets exercise radial shots, beams, wells, healing and cooldowns.
function probe(id,path,rank) {
  const r=runFor(null,{},id);
  r.enemies.length=0; r.time=15; r.hp=20; r.recoilReady=19;
  const choices=[Catalog.paths[path].traits[0], ...Object.keys(Catalog.paths).filter(p=>p!==path).map(p=>Catalog.paths[p].traits[0])];
  for (let i=0;i<rank;i++) {
    r.level=Catalog.mutationLevels[i];
    r.applyCard({id:choices[i],kind:'mutation'});
    assert.equal(r.attuned,path);
  }
  for (let i=0;i<10;i++) {
    const x=85*Math.cos(i*Math.PI/5),y=85*Math.sin(i*Math.PI/5);
    const e=r.spawn('drifter',r.x+x,r.y+y);
    e.hp=e.maxHp=10000;
  }
  r.spawn('drifter',r.x,r.y+160).hp=10000;
  r.hostileOrb(r.x+275,r.y,0,160,14);
  r.hostileOrb(r.x+380,r.y,0,160,14);
  const before=r.x;
  assert.ok(r.triggerActive(1,0));
  assert.equal(r.triggerActive(1,0),false,'a failed cast cannot repeat a branch');
  if (id==='wormhole' && path==='tide' && rank>0) {
    assert.equal(r.voyage.wells[0].x,before);
    assert.notEqual(before,r.x);
  }
  return [r.invulnerable,r.mass,r.hp,r.overdriveUntil,r.shredBoostUntil,r.speedBoostUntil,r.magnetBoostUntil,
    r.recoilReady,r.shots.length,r.voyage.wells.map(w=>w.until),
    r.hostile.map(x=>x.life),r.enemies.map(e=>e.hp)];
}

for (const id of Object.keys(Catalog.cores)) {
  test(id+' has three distinct branches with three functioning tiers each',()=>{
    const names=new Set();
    for (const path of Object.keys(Catalog.paths)) {
      const node=Signatures.get(id,path); names.add(node.name);
      const effects=[];
      for (let rank=0;rank<=3;rank++) {
        const state=probe(id,path,rank);
        assert.ok(state.flat().every(Number.isFinite));
        effects.push(JSON.stringify(state));
      }
      assert.equal(new Set(effects).size,4,path+' must change play at every tier');
      for (const language of ['zh','en']) {
        I18n.setLang(language);
        const detail=[1,2,3].map(rank=>node.text(rank));
        assert.equal(new Set(detail).size,3);
        assert.ok(detail.every(s=>s.length && !/undefined|\{n\}/.test(s)));
        assert.equal(/[\u4e00-\u9fff]/.test(node.name),language==='zh');
      }
      I18n.setLang('zh');
    }
    assert.equal(names.size,3);
  });
}
