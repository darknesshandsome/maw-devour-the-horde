const test = require('node:test');
const assert = require('node:assert/strict');
const Catalog = require('../catalog.js');
const I18n = require('../i18n.js');
const { Run, xpNeeded } = require('../engine.js');
const Disk = require('../disk.js');

function makeRun(core='singularity', mode='survival', seed=147) {
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const r = new Run(core, {}, random, mode);
  r.enemies.length = 0;
  r.director = () => {};
  r.time = 12;
  return r;
}
function target(r, x, y=0, hp=5000) {
  const e = r.spawn('husk', r.x+x, r.y+y);
  e.hp = e.maxHp = hp;
  return e;
}

test('every pilot has exclusive starting equipment, a readable playstyle and three distinct retrofits', () => {
  const initial = new Set(), options = new Set();
  assert.equal(Object.keys(Catalog.weapons).length, 18);
  for (const [id, core] of Object.entries(Catalog.cores)) {
    for (const starter of core.starters) {
      assert.ok(!initial.has(starter), id+' shares '+starter);
      assert.ok(!Catalog.weapons[starter].outer);
      initial.add(starter);
    }
    assert.equal(core.mods.length,3);
    for (const lang of ['zh','en']) {
      I18n.setLang(lang);
      assert.ok(I18n.core(id).play);
      for (const key of core.mods) {
        assert.ok(I18n.mod(key).name && I18n.mod(key).description);
        options.add(key);
      }
    }
  }
  I18n.setLang('zh');
  assert.equal(initial.size,9);
  assert.equal(options.size,24);
  assert.deepEqual(new Set(Object.keys(Catalog.modMarks)),options);
  assert.equal(new Set(Object.values(Catalog.modMarks)).size,24);
  assert.equal(Object.values(Catalog.weapons).filter(w=>w.outer).length,6);
  for (const [id, weapon] of Object.entries(Catalog.weapons)) {
    assert.ok(Object.values(Catalog.synergies).some(s=>s.req.includes(id)), id);
    assert.equal(weapon.damage.length, weapon.outer ? 4 : 6);
    for (const key of ['rate','targets','radius','shots','limit']) if (weapon[key])
      assert.equal(weapon[key].length,weapon.damage.length,id+' '+key);
  }
});

test('each retrofit and new weapon draws its own legible pixel icon even in one pilot color',()=>{
  const { readFileSync }=require('node:fs'), { runInNewContext }=require('node:vm');
  const icon=runInNewContext(readFileSync(require.resolve('../scene.js'),'utf8')+'\nSpace.icon',
    {MAW:require('../engine.js'), Catalog, I18n});
  const images=new Set();
  const gear=['sickle','corona','aegis','needle','rime','prism','sentry','seed','wake'];
  for (const key of gear.concat(Object.values(Catalog.modMarks))) {
    const pixels=Array(32*32), ctx={
      fillRect(x,y,w,h) {
        assert.ok(x>=0 && y>=0 && x+w<=32 && y+h<=32,key+' exceeds the sprite bounds');
        for (let j=y;j<y+h;j++) pixels.fill(this.fillStyle,j*32+x,j*32+x+w);
      }
    };
    icon({getContext:()=>ctx},key,'#84daff');
    assert.ok(pixels.filter(Boolean).length>=100,key+' has no visible image');
    const image=pixels.join(',');
    assert.ok(!images.has(image),key+' repeats another item');
    images.add(image);
  }
});

test('level five is an independent pilot choice even with banked XP, without rerolls or path points', () => {
  for (const core of Object.keys(Catalog.cores)) for (const mode of Object.keys(Catalog.modes)) for (let i=0;i<3;i++) {
    const r=makeRun(core,mode);
    r.level=4;
    r.xp=xpNeeded(4)+xpNeeded(5)+xpNeeded(6);
    r.checkDraft();
    assert.deepEqual(r.choices.map(c=>c.id), Catalog.cores[core].mods);
    assert.ok(r.choices.every(c=>c.kind==='mod'));
    assert.equal(r.canTakeAll(),false);
    assert.equal(r.rerollDraft(),false);
    assert.equal(r.rerolls,2);
    assert.equal(r.choose(i),true);
    assert.equal(r.mod,Catalog.cores[core].mods[i]);
    assert.deepEqual(r.pathPoints,{storm:0,tide:0,drift:0});
    assert.equal(r.attuned,null);
    assert.equal(r.level,6);
    assert.ok(r.choose(0));
    assert.equal(r.level,7);
    assert.deepEqual(r.choices.map(c=>Catalog.pathOf[c.id]),['storm','tide','drift']);
    assert.equal(r.choose(1),true);
    assert.equal(r.attuned,'tide');
    assert.equal(r.mod,Catalog.cores[core].mods[i]);
    assert.equal(r.phase,'running');
  }
});

test('six inner and three outer slots remain hard limits after rerolls, take all and route gifts', () => {
  const r=makeRun('binary');
  r.time=380;
  for(const id of ['pulse','shard','spark','arc','comet','sentry','wake'])r.addWeapon(id);
  assert.equal(r.weapons.length,9);
  assert.equal(r.addWeapon('mine'),false);
  assert.equal(r.addWeapon('lance'),false);
  assert.equal(r.addWeapon('arc'),false);
  const before=r.rerolls;
  r.voyage.enter(r,'quarry');
  assert.equal(r.rerolls,before+1);
  assert.equal(r.weapons.length,9);
  for(let i=0;i<100;i++){
    r.phase='draft'; r.level=8+i%4; r.rerolls=1;
    r.choices=r.makeDraft();
    for (let j=0;j<2;j++) {
      assert.ok(r.choices.every(c=>c.kind!=='weapon'||r.hasOwned(c.id)));
      if(!j)assert.ok(r.rerollDraft());
    }
  }
  const near=makeRun();
  for(const id of ['pulse','arc','shard','lance'])near.addWeapon(id);
  near.phase='draft'; near.level=8; near.xp=10000;
  near.choices=['rime','aegis','spark'].map(id=>({id,kind:'weapon'}));
  assert.equal(near.canTakeAll(),false);
  assert.equal(near.takeAll(),false);
  assert.equal(near.xp,10000);
  assert.equal(near.choose(1),true);
  assert.equal(near.weapons.length,6);
});

function modded(core,id) {
  const r=makeRun(core);
  r.level=Catalog.modLevel;
  assert.equal(r.applyCard({kind:'mod',id}),true);
  return r;
}
function shoot(r,id=r.weapons[0].id,seconds=.01) {
  for (const gun of r.weapons) gun.cooldown=gun.id===id?0:100;
  const gear=r.weapons.find(w=>w.id===id);
  r.angle=r.outerAngle=-gear.slot*2*Math.PI/(Catalog.weapons[id].outer?3:6);
  const stats=r.stats();
  stats.rotation=0;
  // Take exactly one shot, then leave the live projectiles and zones running.
  Disk.step(r,.01,stats);
  gear.cooldown=100;
  advance(r,seconds-.01);
}
function advance(r,seconds) {
  const stats=r.stats();
  while (seconds>1e-9) {
    const dt=Math.min(.01,seconds);
    r.time+=dt;
    Disk.step(r,dt,stats);
    seconds-=dt;
  }
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' should be '+expected);
const hurt=e=>e.maxHp-e.hp;
const live=(r,id)=>r.shots.filter(p=>p.life>0 && p.kind===id);
function orbs(r,count) {
  for(let i=0;i<count;i++) r.hostileOrb(r.x+36+i*4,r.y,Math.PI,110,5);
}

test('starter upgrades survive blueprint offers at levels 3 and 6. Rerolls still change the hand',()=>{
  for(const core of Object.keys(Catalog.cores)) for(const stage of ['quarry','maw','glass']) for (const level of [3,6]) {
    const r=makeRun(core);
    r.voyage.enter(r,stage);
    r.phase='draft'; r.level=level;
    const starter=level===3?r.core.starters[0]:r.core.starters.at(-1);
    for(let i=0;i<25;i++){
      r.rerolls=1; r.choices=r.makeDraft();
      assert.deepEqual(r.choices.filter(c=>c.starter).map(c=>c.id),[starter]);
      assert.equal(new Set(r.choices.map(c=>c.id)).size,3);
      assert.ok(r.rerollDraft());
      assert.ok(!r.choices.some(c=>c.id===starter));
    }
  }
});

test('foreign modifications and out of order picks cannot affect the pilot or spend a level',()=>{
  const r=makeRun();
  for (const id of ['cinder','missing','__proto__','winter']) assert.equal(r.applyCard({kind:'mod',id}),false);
  r.phase='draft'; r.level=5; r.choices=[{kind:'mod',id:'winter'}];
  assert.equal(r.choose(0),false);
  assert.equal(r.phase,'draft');
  assert.equal(r.mod,null);
  r.choices=r.makeDraft();assert.ok(r.choose(2));
  assert.equal(r.applyCard({kind:'mod',id:'flank'}),false);
  assert.equal(r.mod,'feast');
});

test('Singularity can burn a group, cover its flanks, or cash in four swallowed ships',()=>{
  const burst=modded('singularity','cinder');
  const first=target(burst,98), other=target(burst,90,37);
  shoot(burst,'spark',.32);
  near(hurt(first),18); near(hurt(other),6);
  const flanks=modded('singularity','flank'); shoot(flanks);
  assert.equal(live(flanks,'spark').length,3);
  near(flanks.shots[1].damage,8.4);
  const full=modded('singularity','feast');
  full.kill(target(full,60),false);
  full.kill(full.spawn('asteroid',full.x+52,full.y),true);
  assert.equal(full.modCharge,0);
  for(let i=0;i<5;i++) full.kill(target(full,55),true);
  assert.equal(full.modCharge,4); shoot(full);
  assert.equal(live(full,'shard').length,8); assert.equal(full.modCharge,0);
  shoot(full); assert.equal(live(full,'shard').length,8);
});

test('Pulsar cuts a target at most once in each direction and retargets its moving core',()=>{
  const r=modded('pulsar','returning'), e=target(r,122);
  shoot(r,'sickle',.45);
  near(hurt(e),13);
  advance(r,.6);
  near(hurt(e),39);assert.equal(live(r,'sickle').length,0);
  const fan=modded('pulsar','forked'); target(fan,110);
  shoot(fan);
  assert.equal(live(fan,'sickle').length,2);
  near(fan.shots[0].damage,10.4);
  assert.ok(fan.shots[0].angle<0 && fan.shots[1].angle>0);
  const runner=modded('pulsar','runner'); target(runner,110);
  runner.trackTravel(72,96); shoot(runner,'sickle',.45);
  assert.equal(live(runner,'sickle').length,2);
  assert.equal(runner.modCharge,0);
  const side=target(runner,105,65);runner.y+=130;
  advance(runner,.8);
  near(hurt(side),13);
  assert.equal(live(runner,'sickle').length,0);
});

test('Quasar trades mass for reach and heat, pulls non-bosses or scatters piercing embers',()=>{
  const heat=modded('quasar','redshift');heat.mass=850;
  const edge=target(heat,145);
  shoot(heat); near(hurt(edge),16*1.6);
  const spiral=modded('quasar','eddy');
  const normal=target(spiral,71), boss=target(spiral,-71);boss.boss=true;
  shoot(spiral);assert.ok(normal.x<spiral.x+71 && normal.slow>0);near(boss.x,spiral.x-71);
  const ring=modded('quasar','prominence');shoot(ring);
  assert.equal(live(ring,'nova').length,6);
  assert.ok(ring.shots.every(p=>p.pierce===1 && p.damage===8));
});

test('Wormhole fires from both ends of a blink, or gains piercing or nonrecursive splitting',()=>{
  const portal=modded('wormhole','gateway');
  const x=portal.x;
  assert.ok(portal.blink(1,0));
  assert.equal(portal.shots.filter(s=>s.x===x).length,6);
  assert.equal(portal.shots.filter(s=>s.x===portal.x).length,6);
  assert.equal(portal.blink(1,0),false); assert.equal(portal.shots.length,12);
  const barbs=modded('wormhole','barbs');shoot(barbs);
  assert.ok(barbs.shots.length===3 && barbs.shots.every(s=>s.pierce===2));
  const split=modded('wormhole','splinters'), victim=target(split,115);
  shoot(split,'shard',.47);
  const children=split.shots.filter(p=>p.damage===4);
  near(hurt(victim),24);
  assert.equal(children.length,6);
  assert.ok(children.every(p=>!p.splits && p.hit.has(victim.id)));
});

test('Magnetar can jump farther, focus an elite, or discharge stored motes',()=>{
  const long=modded('magnetar','longjump');
  const line=Array.from({length:6},(_,i)=>target(long,87+i*146));
  shoot(long);assert.deepEqual(line.map(hurt),[14,14,14,14,14,0]);
  const priority=modded('magnetar','ground');
  const weak=target(priority,68), strong=target(priority,274);strong.elite=true;
  shoot(priority); near(hurt(strong),28);near(hurt(weak),0);
  const battery=modded('magnetar','battery');
  for(let i=0;i<10;i++)battery.drop(battery.x,battery.y,3);
  battery.pickups(.01,battery.stats());assert.equal(battery.modCharge,8);
  const first=target(battery,88);shoot(battery);
  near(hurt(first),14*2.65);assert.equal(battery.modCharge,0);
});

test('Binary can fork the sun beam, freeze a wider area or shatter a chilled group once',()=>{
  const noon=modded('binary','highnoon');
  const first=target(noon,104), second=target(noon,60,125);
  shoot(noon,'needle'); near(hurt(first),14);near(hurt(second),14);
  const winter=modded('binary','winter');
  const center=target(winter,114), far=target(winter,105,79);
  shoot(winter,'rime',.45);
  near(center.slow,2.2);near(far.slow,2.2);
  shoot(winter,'needle'); near(hurt(center),11+14*1.6);
  const eclipse=modded('binary','umbra');
  const row=[target(eclipse,104),target(eclipse,152)];
  for (const e of row)e.slow=1;
  const side=target(eclipse,123,45);
  shoot(eclipse,'needle');
  near(hurt(row[0]),14*2.6);near(hurt(row[1]),14*2.6);near(hurt(side),14);
});

test('White Hole clears only three shots, heals on a group with a cooldown, or leaves a delayed echo',()=>{
  const wall=modded('whitehole','breakwater'); orbs(wall,5);shoot(wall);
  assert.equal(wall.hostile.filter(p=>p.life>0).length,2);
  const heal=modded('whitehole','mend');heal.hp-=12;
  for(let i=0;i<3;i++)target(heal,69,i*10);
  shoot(heal);near(heal.hp,heal.maxHp-12);
  target(heal,-90); shoot(heal);shoot(heal);near(heal.hp,heal.maxHp-9);
  heal.time+=2.5;shoot(heal);near(heal.hp,heal.maxHp-6);
  const echo=modded('whitehole','reverb'), before=target(echo,64);
  shoot(echo); echo.x+=500; advance(echo,.35);
  near(hurt(before),18);advance(echo,.05);near(hurt(before),18*1.55);
});

test('Neutron can scale with hull, reflect intercepted shots, or cover its rear with a penalty',()=>{
  const ram=modded('neutron','ram'), e=target(ram,70), back=target(ram,-90);
  shoot(ram);near(hurt(e),26+ram.maxHp*.12);near(hurt(back),0);
  const reflect=modded('neutron','refract');orbs(reflect,3);
  const elite=target(reflect,172,22);elite.elite=true;target(reflect,80);
  shoot(reflect);
  assert.equal(reflect.hostile.filter(p=>p.life<=0).length,1);
  assert.equal(live(reflect,'shard').length,1);assert.equal(reflect.shots[0].target,elite);
  const full=modded('neutron','wheel');
  const front=target(full,70), rear=target(full,-100);
  shoot(full); near(hurt(front),26*.85);near(hurt(rear),26*.85);
});

function fusion(id,enhanced=false) {
  const r=makeRun();
  r.weapons.length=0;
  for (const gear of require('../frontier.js').recipes[id].pair) {
    assert.ok(r.addWeapon(gear));
    r.weapons.at(-1).level=2;
  }
  r.voyage.updateFusions(r);
  assert.ok(r.voyage.has(id));
  assert.ok(r.voyage.found.has(id));
  if (enhanced) r.voyage.relics.add('crown');
  return r;
}
test('ten fusions cover the whole arsenal with two different ingredients per recipe',()=>{
  const recipes=require('../frontier.js').recipes;
  const pairs=Object.values(recipes).map(p=>p.pair.slice().sort());
  assert.equal(pairs.length,10);
  assert.equal(new Set(pairs.map(p=>p.join('/'))).size,10);
  assert.deepEqual([...new Set(pairs.flat())].sort(),Object.keys(Catalog.weapons).sort());
  for(const pair of pairs)assert.ok(pair.length===2 && pair[0]!==pair[1]);
  for(const path of Object.values(Catalog.paths)){
    const guns=path.cards.filter(k=>Catalog.weapons[k]);
    assert.equal(guns.length,6);
    assert.equal(guns.filter(k=>Catalog.weapons[k].outer).length,2);
  }
});
test('Solar Rampart scales with blocks. Return Lane creates two returning cutters',()=>{
  const r=fusion('sunwall');
  orbs(r,4);r.passives.shield=1;r.syncSynergies(true);shoot(r,'aegis');
  assert.equal(live(r,'spark').length,6);
  assert.equal(r.hostile.filter(p=>p.life>0).length,1);
  const lane=fusion('perigee');
  const side=target(lane,-119,41);shoot(lane,'wake');
  const volley=live(lane,'sickle');
  assert.equal(volley.length,2);
  assert.ok(volley.every(p=>p.returning));
  advance(lane,.6);
  near(hurt(side),24);
  assert.equal(live(lane,'sickle').length,0);
});
test('Sunfall produces exactly one delayed corona per seed blast, including the evolved repeat',()=>{
  const r=fusion('sunfall');
  const seed=r.weapons.find(w=>w.id==='seed');
  seed.evolved=true;seed.level=3;
  const victim=target(r,92);
  shoot(r,'seed',.61);near(hurt(victim),85);
  advance(r,.46);near(hurt(victim),85*1.78);
  advance(r,1.4);near(hurt(victim),85*3.56);
  assert.equal(r.zones.filter(z=>z.life>0).length,0);
  assert.equal(r.effects.filter(f=>f.kind==='corona').length,2);
});
test('Convergence joins prism vertices on one elite. Crown strengthens fusion rays only',()=>{
  for(const crown of [false,true]) {
    const r=fusion('aperture',crown);
    const left=target(r,90,-56), right=target(r,90,56), boss=target(r,298);
    boss.elite=true;
    shoot(r,'prism');
    near(hurt(left),22); near(hurt(right),22);
    near(hurt(boss),22*.36*2*(crown?1.5:1));
    assert.equal(r.effects.filter(f=>f.kind==='lance').length,2);
  }
});
test('Frostwatch counts actual volleys and freezes a group once every three rounds',()=>{
  const r=fusion('cryonet');const first=target(r,94), other=target(r,134);
  shoot(r,'sentry',.5);near(hurt(first),38);near(hurt(other),0);
  advance(r,.12);near(hurt(first),19*3.8);near(hurt(other),19*.8);
  near(other.slow,1.2);advance(r,2);
  near(hurt(first),19*4.8);
  assert.equal(r.effects.filter(f=>f.kind==='frost').length,1);
});

test('pinning respects ring availability, avoids duplicates and expires on fusion or a full ring',()=>{
  const r=makeRun(), v=r.voyage;
  r.level=8; r.phase='draft';
  r.choices=['rotation','efficiency','speed'].map(id=>({kind:'passive',id}));
  assert.equal(v.pin(r,'rain'),false);
  assert.equal(v.pin(r,'__proto__'),false);
  assert.ok(v.pin(r,'sunwall'));
  assert.equal(r.rerollTarget().id,'aegis');
  assert.ok(r.rerollDraft());assert.equal(r.rerolls,1);
  assert.equal(r.choices.filter(c=>c.id==='aegis').length,1);
  assert.notEqual(r.rerollTarget()?.id,'aegis');
  assert.ok(r.choose(r.choices.findIndex(c=>c.id==='aegis')));
  assert.equal(v.pinned,'sunwall');
  r.applyCard({kind:'weapon',id:'spark'});
  r.applyCard({kind:'weapon',id:'aegis'});
  assert.ok(v.has('sunwall'));assert.equal(v.pinned,null);
  assert.equal(v.pin(r,'sunwall'),false);

  const p=makeRun('pulsar');
  p.level=8;p.phase='draft'; p.choices=['rotation','efficiency','speed'].map(id=>({kind:'passive',id}));
  assert.ok(p.voyage.pin(p,'perigee'));
  assert.notEqual(p.rerollTarget()?.id,'wake');
  p.time=361; assert.equal(p.rerollTarget()?.id,'wake');
  for(const id of ['mine','tether','comet'])p.applyCard({kind:'weapon',id});
  assert.equal(p.voyage.pinned,null);assert.equal(p.voyage.pin(p,'perigee'),false);
});

test('seven opens exactly one path weapon even in a short campaign, and eight preserves its offer beside focus',()=>{
  const paths={storm:'sentry',tide:'seed',drift:'wake'};
  for(const mission of [null,'quarry','yard','binary','maw','glass']) for (const [path,gun] of Object.entries(paths)){
    const r=new Run('pulsar',{mission},()=>.31,'survival');
    r.time=17;r.hp=60;r.weapons[0].level=4;
    assert.ok(Object.values(paths).every(k=>!r.outerAvailable(k)));
    r.level=6; r.xp=xpNeeded(6)+xpNeeded(7);r.checkDraft();
    assert.equal(r.level,7);
    assert.ok(r.choose(r.choices.findIndex(c=>Catalog.pathOf[c.id]===path)));
    assert.equal(r.level,8);
    assert.equal(r.outerUnlocked,false);
    assert.equal(r.pathWeapon,gun);
    assert.deepEqual(Object.values(paths).filter(k=>r.outerAvailable(k)),[gun]);
    assert.deepEqual(Object.values(paths).filter(k=>r.draftPools().weapon.includes(k)),[gun]);
    assert.ok(r.choices[0].focus && r.choices[0].id==='sickle');
    assert.equal(new Set(r.choices.map(c=>c.id)).size,3);
    const choice=r.choices.findIndex(c=>c.pathGear && c.id===gun);
    assert.ok(choice>0);
    assert.ok(r.choose(choice));
    assert.ok(r.hasOwned(gun));
    if (path==='drift') {
      assert.ok(r.voyage.has('perigee'),'a level 4 sickle and a new Slipstream already form Return Lane');
      assert.equal(r.voyage.canPin(r,'perigee'),false);
    } else {
      assert.equal(r.voyage.canPin(r,'perigee'),true);
      assert.ok(!r.draftPools().weapon.includes('wake'));
    }
    const before=r.weapons.length;
    r.level=12;r.phase='draft';r.choices=r.makeDraft();
    assert.ok(r.rerollDraft());
    assert.equal(r.weapons.length,before);
  }
});

test('both orbit rings use their whole circumference for firing and mount positions',()=>{
  const r=makeRun();
  for(const id of ['pulse','aegis','corona','arc','nova','wake','sentry','mine'])r.addWeapon(id);
  r.outerAngle=.2; r.angle=.4;
  for(const w of r.weapons) {
    const outer=Catalog.weapons[w.id].outer;
    near(Catalog.mountAngle(r,w),(outer?.2:.4)+w.slot*(outer?2:1)*Math.PI/3);
  }
  assert.equal(r.freeSlots(true),0);assert.equal(r.freeSlots(false),0);
});

test('Pulsar earns one short guard by catching a displaced sickle, never for standing still or a fusion projectile',()=>{
  for (const [distance,cooldown,guard] of [[0,0,0],[69,0,0],[70,14,0],[70,0,.18]]) {
    const r=makeRun('pulsar');
    r.catchAt=cooldown;target(r,150);shoot(r);
    r.y+=distance;orbs(r,3);advance(r,1.1);
    assert.equal(r.hostile.filter(p=>p.life>0).length,guard?2:3);
    near(r.salvageUntil,guard?r.catchAt-1+.18:0);
    assert.equal(live(r,'sickle').length,0);
    near(r.invulnerable,guard);
    if (guard) assert.ok(r.catchAt>r.time+.7 && r.catchAt<r.time+1);
    else assert.equal(r.catchAt,cooldown);
  }
  const r=makeRun('pulsar');
  r.weapons[0].level=3;r.addWeapon('wake');r.voyage.updateFusions(r);
  shoot(r,'wake');assert.equal(live(r,'sickle').length,2);
  r.y+=80;advance(r,1);
  assert.equal(r.catchAt,0);
  const guest=makeRun(); guest.addWeapon('sickle');target(guest,147);
  shoot(guest,'sickle');guest.y+=82;advance(guest,1.2);
  assert.equal(guest.invulnerable,0);
});

test('Quasar spends mass only when a regular projectile actually hits with 150 or more mass',()=>{
  for (const [id,mass,source,ward,used,loss] of [
    ['quasar',150,'orb',false,8,5],['quasar',151,'fan',false,8,5],['quasar',160,'mirror',false,8,5],
    ['quasar',149,'fan',false,0,10],['quasar',240,'orb',true,0,0],['quasar',222,'ring',false,0,10],
    ['quasar',240,'collision',false,0,10],['pulsar',222,'orb',false,0,10]
  ]){
    const r=makeRun(id), hp=r.hp;
    r.mass=mass; r.voyage.gridWard=ward;
    r.hurt(10,0,0,null,source);
    r.hurt(10,0,0,null,'orb');
    near(r.hp,hp-loss);near(r.mass,mass-used);
    near(r.metrics.damageTaken,loss);
  }
});

test('Wormhole swivels the shard fan, reloads only on a successful blink, and extends guard on a live crossing',()=>{
  const r=makeRun('wormhole');
  target(r,-124);shoot(r);
  assert.ok(live(r,'shard').every(p=>p.vx<0));
  r.addWeapon('spark');const other=r.weapons[1],fan=r.weapons[0];
  assert.equal(r.blink(0,0),false); near(fan.cooldown,100);
  const cooldown=other.cooldown;
  assert.ok(r.blink(1,0)); near(fan.cooldown,0);near(other.cooldown,cooldown);
  near(r.invulnerable,.18);
  advance(r,.01);assert.equal(fan.fired,2);
  const pending=fan.cooldown;
  assert.equal(r.blink(1,0),false);near(fan.cooldown,pending);
  for(const state of ['dead','phased','live']){
    const q=makeRun('wormhole'),ship=target(q,66);
    if (state!=='live') ship[state]=true;
    assert.ok(q.triggerActive(1,0));
    near(q.invulnerable,state==='live'?.6:.18);
  }
  const guest=makeRun();guest.addWeapon('shard');target(guest,-120);
  shoot(guest,'shard');
  assert.ok(live(guest,'shard').every(p=>p.vx>0));
});

function loadPair(id,active=true) {
  const r=makeRun(), [gear,partner]=Catalog.synergies[id].req;
  r.weapons.length=0;
  r.addWeapon(gear);
  if (active) {
    if (Catalog.weapons[partner]) r.addWeapon(partner);
    else r.passives[partner]=1;
  }
  r.syncSynergies(true);
  assert.equal(r.hasSynergy(id),active);
  return r;
}

test('Lunar, Fireline and Parapet affect reach, speed and projectile counts in flight',()=>{
  for (const active of [false,true]) {
    const crescent=loadPair('lunar',active), rock=target(crescent,258);
    shoot(crescent);
    near(crescent.shots[0].speed,active?610:460);
    advance(crescent,.55);
    assert.equal(hurt(rock)>0,active);
    const corona=loadPair('fireline',active);corona.mass=300;
    const rim=target(corona,Catalog.weapons.corona.radius[0]+58);
    shoot(corona);
    assert.equal(hurt(rim)>0,active);
    const guard=loadPair('parapet',active);orbs(guard,4);
    shoot(guard);
    assert.equal(guard.hostile.filter(p=>p.life<=0).length,active?3:1);
  }
});

test('A fourth prism vertex, chilled beam damage and in-well draining depend on the matching item',()=>{
  for (const active of [false,true]) {
    const prism=loadPair('refraction',active);
    Object.assign(prism.weapons[0],{level:5,evolved:true});
    const vertices=[[100,62],[100,-62],[195,62],[195,-62]].map(([x,y])=>target(prism,x,y));
    shoot(prism);
    assert.equal(vertices.filter(e=>hurt(e)>0).length, active?4:3);
    const binary=loadPair('equinox',active),cold=target(binary,145);
    cold.slow=1;
    shoot(binary);
    near(hurt(cold),Catalog.weapons.needle.damage[0]*(active?1.6:1));
    for (const inside of [false,true]) {
      const siphon=loadPair('siphonEdge',active);
      const enemy=target(siphon,siphon.stats().pull+(inside?-10:10));
      shoot(siphon);
      near(hurt(enemy),Catalog.weapons.tether.damage[0]*(active&&inside?.5:.25));
    }
  }
});

test('Outer equipment gains extra volleys, a deeper well and a wider slowing wake only with matching gear',()=>{
  for (const active of [false,true]){
    const gun=loadPair('beacons',active);target(gun,132);shoot(gun);
    const post=gun.zones[0];advance(gun,2.2);
    assert.equal(post.volley,Catalog.weapons.sentry.shots[0]+(active?2:0));
    const seed=loadPair('singing',active);target(seed,112);shoot(seed);
    const well=seed.zones[0];
    near(well.reach,well.radius*(active?1.95:1.3));near(well.pull,active?195:130);
    const trail=loadPair('slip',active);
    trail.facingX=1;trail.facingY=0;
    const flank=target(trail,-130,31);shoot(trail);
    near(trail.zones[0].width,active?32:16);
    assert.equal(hurt(flank)>0,active);
    assert.equal(flank.slow>0,active);
  }
});

test('Phase step keeps each rank distinct for empty and occupied blinks, including the secondary branch',()=>{
  for (const cross of [false,true]) for (const [paths,base] of [
    [[],.18],[['drift'],.38],[['drift','storm'],.58],[['drift','storm','tide'],.82],
    [['storm','drift'],.38],[['storm','drift','tide'],.58]
  ]) {
    const r=makeRun('wormhole');
    for (const [index,path] of paths.entries()) {
      r.level=Catalog.mutationLevels[index];
      r.applyCard({kind:'mutation',id:Catalog.paths[path].traits[0]});
    }
    if (cross) { target(r,55); target(r,92); }
    assert.ok(r.triggerActive(1,0));
    near(r.invulnerable,base+(cross?.42:0));
    r.time+=6;
    r.invulnerable=0;
    assert.ok(r.triggerActive(1,0));
    near(r.invulnerable,base);
  }
});

test('Split Moon and Twin Moons still reach a small enemy straight down the middle',()=>{
  for (const [evolved,mod] of [[false,'forked'],[true,null],[true,'forked'],[true,'returning']]) {
    const r=mod?modded('pulsar',mod):makeRun('pulsar');
    const w=r.weapons[0]; w.level=5; w.evolved=evolved;
    const small=target(r,155);
    small.r=6;
    shoot(r,'sickle',.43);
    const damage=Catalog.weapons.sickle.damage[evolved?5:4];
    assert.ok(hurt(small)>=damage,'the upgrade must not open a blind spot');
    const outbound=hurt(small);
    advance(r,.61);
    near(hurt(small),outbound*(mod==='returning'?3:2));
  }
});

test('Sickles do not waste a volley on an unreachable windup or send Light Run into the forward arc',()=>{
  const r=modded('pulsar','runner');
  r.facingX=0; r.facingY=1;
  const decoy=target(r,0,-259);decoy.windup=.35;
  const e=target(r,155);
  r.trackTravel(120,0);
  shoot(r);
  const [aim,back]=live(r,'sickle');
  near(aim.angle,0);near(back.vx,0);assert.ok(back.vy<0);
  advance(r,.42);near(hurt(e),13);
  near(hurt(decoy),0);
});

test('Forbidden Twin uses the actual firing interval even if only the opposite mount can see a target',()=>{
  for (const [id,range] of Object.entries({arc:180,tether:260,needle:334,prism:268,rime:290})) {
    const r=makeRun();
    r.weapons.length=0; r.addWeapon(id);
    const w=r.weapons[0], d=Catalog.weapons[id];
    r.voyage.contracts.add('copies');
    const victim=target(r,-range);
    w.cooldown=0;
    Disk.step(r,.01,r.stats());
    assert.equal(w.fired,1,id);
    near(w.cooldown,1.6/d.rate[0]-.01);
    w.cooldown=0;victim.dead=true;
    Disk.step(r,.01,r.stats());
    assert.equal(w.fired,1);
    assert.ok(w.cooldown>0 && w.cooldown<.32);
  }
});

test('Eclipse detonates once per volley, including both Forbidden Twin beams',()=>{
  const r=modded('binary','umbra');
  r.voyage.contracts.add('copies');
  const e=target(r,121), side=target(r,122,56);
  e.slow=1;
  shoot(r,'needle');
  near(hurt(e),14*(1+1.6*2));near(hurt(side),14);
  shoot(r,'needle');
  near(hurt(side),28);
});

test('Reverb keeps the original pulse footprint and Harvest credit after the pilot moves',()=>{
  for(const harvest of [false,true]) {
    const r=modded('whitehole','reverb');
    if (harvest) {r.passives.horizon=1;r.syncSynergies(true);}
    const e=target(r,148,0,23),outside=target(r,164);
    shoot(r);r.x+=350;
    near(hurt(e),18);near(hurt(outside),0);
    advance(r,.41);
    assert.ok(e.dead);near(hurt(outside),0);
    near(r.motes.reduce((s,m)=>s+m.value,0),e.mass*(harvest?1:.5));
    assert.equal(r.metrics.enemiesDestroyed,1);
    assert.equal(r.metrics.enemiesDevoured,0);
  }
});

test('An evolved mine fires a nearby charge at full strength without consuming a remote one',()=>{
  const r=makeRun();
  r.weapons.length=0;
  const first=target(r,20),second=target(r,135);
  for(const dx of [20,112,300])r.zones.push({kind:'mine',x:r.x+dx,y:r.y,life:6,arm:0,damage:50,radius:70,chain:true});
  Disk.step(r,.01,r.stats());
  near(hurt(first),50);near(hurt(second),50);
  assert.equal(r.zones.length,1);near(r.zones[0].x,r.x+300);
  advance(r,.5);near(hurt(second),50);
});

test('A kiting Pulsar can catch its own blade while moving away at full speed',()=>{
  for (const boosted of [false,true]) {
    const r=makeRun('pulsar');
    if (boosted) r.speedBoostUntil=r.time+1.1;
    const victim=target(r,-150);
    shoot(r);
    for(let i=0;i<180 && r.shots.length;i++) {
      r.x+=r.stats().speed/60;r.time+=1/60;
      Disk.step(r,1/60,r.stats());
    }
    near(hurt(victim),26);
    near(r.invulnerable,.18);
    assert.ok(r.catchAt>r.time);
    assert.equal(r.shots.length,0);
  }
});

test('Blink cuts a narrow corridor, scales with the Shard Storm and respects the real exit',()=>{
  for (const evolved of [false,true]) {
    const r=makeRun('wormhole');
    const fan=r.weapons[0];
    fan.evolved=evolved;
    const ship=target(r,43),offAxis=target(r,62,76),beyond=target(r,161);
    const phased=target(r,90);phased.phased=true;
    const rock=r.spawn('asteroid',r.x+90,r.y);
    for(const [x,y] of [[35,2],[116,-4],[62,74],[160,0]]) r.hostileOrb(r.x+x,r.y+y,0,100,8,'fan');
    assert.ok(r.triggerActive(1,0));
    near(hurt(ship),Catalog.weapons.shard.damage[evolved?5:0]*2);
    assert.equal(r.feat,1);
    for (const e of [offAxis,beyond,phased,rock]) near(hurt(e),0);
    assert.deepEqual(r.hostile.map(p=>p.life>0),[false,false,true,true]);
    near(r.invulnerable,.6);
    assert.equal(r.triggerActive(-1,0),false);
    near(hurt(ship),Catalog.weapons.shard.damage[evolved?5:0]*2);
  }
  const r=makeRun('wormhole');r.x=r.bounds().right-r.coreRadius;
  r.hostileOrb(r.x,r.y,0,100,8);
  assert.equal(r.triggerActive(1,0),false);
  assert.ok(r.hostile[0].life>0);
});

test('Inward Tide stops outside contact range even as a Quasar grows',()=>{
  const r=modded('quasar','eddy');
  r.mass=900;
  const nearShip=target(r,r.coreRadius+22), far=target(r,140);
  shoot(r);
  assert.ok(nearShip.x-r.x>=r.coreRadius+nearShip.r);
  assert.ok(nearShip.x-r.x<r.coreRadius+22);
  near(far.x-r.x,92);
  near(nearShip.slow,1);
});

test('Void Tether specializes in strong targets and keeps the in-well synergy multiplicative',()=>{
  for(const active of [false,true])for(const kind of ['boss','elite']) {
    const r=loadPair('siphonEdge',active);
    const ordinary=target(r,29),large=target(r,62);large[kind]=true;
    shoot(r,'tether');
    near(hurt(ordinary),0);near(hurt(large),Catalog.weapons.tether.damage[0]*(active?1:.5));
  }
});

test('Chain Mines leave unarmed and idle charges in place, then trigger an armed neighbour under a ship',()=>{
  const r=makeRun();r.weapons.length=0;
  const place=(x,arm)=>r.zones.push({kind:'mine',x:r.x+x,y:r.y,life:5,arm,damage:50,radius:70,chain:true});
  place(0,0);place(90,.4);place(-100,0);
  const victim=target(r,3),other=target(r,140);
  Disk.step(r,.01,r.stats());
  near(hurt(victim),50);near(hurt(other),0);
  assert.deepEqual(r.zones.map(z=>z.x-r.x),[90,-100]);
  place(0,0);r.zones[0].arm=0;
  other.x=r.x+160;
  Disk.step(r,.01,r.stats());
  near(hurt(victim),100);near(hurt(other),50);
  assert.equal(r.zones.length,1);near(r.zones[0].x-r.x,-100);
});

test('Jet and Lance correct a near miss without turning into rear-seeking weapons',()=>{
  for(const id of ['spark','lance']) {
    const r=makeRun();
    r.weapons.length=0;r.addWeapon(id);
    const mount=r.coreRadius+12, angle=id==='spark'?0:Math.PI/2;
    const at=a=>target(r,mount+150*Math.cos(a),150*Math.sin(a));
    const side=at(angle+.24), back=at(angle+Math.PI);
    side.r=back.r=6;
    shoot(r,id,.48);
    near(hurt(side),Catalog.weapons[id].damage[0]);
    near(hurt(back),0);
    near(r.weapons[0].muzzle.direction,angle+.24);
    side.dead=true;
    shoot(r,id,.48);
    near(r.weapons[0].muzzle.direction,angle);
    near(hurt(back),0);
  }
});

test('A corrected Photon Lance uses the same axis for the beam, the burn and its split',()=>{
  const r=fusion('kaleido'), w=r.weapons.find(i=>i.id==='lance');
  w.evolved=true;
  const a=Math.PI/2-.23,x=r.coreRadius+12;
  const e=target(r,x+182*Math.cos(a),182*Math.sin(a)), far=target(r,122,247);
  shoot(r,'lance');
  const burn=r.zones.find(z=>z.kind==='burn');
  assert.ok(burn);
  near(w.muzzle.direction,a);
  near(burn.dx,Math.cos(a));near(burn.dy,Math.sin(a));
  near(hurt(e),65);near(hurt(far),65*.84);
  advance(r,.25);
  near(hurt(e),67.5);near(hurt(far),65*.84);
});

test('Both Helix Cannon strands cross the central lane and stay symmetric under load',()=>{
  for(const dense of [false,true])for(const x of [90,155,226]) {
    const r=makeRun(), w=r.weapons[0];
    w.evolved=true;w.level=5;
    const e=target(r,x);e.r=6;
    if(dense) {
      for(let n=0;n<100;n++)target(r,-270,n*3-150);
      for(let n=0;n<23;n++)Disk.projectile(r,r.x,r.y+450,0,180,500,1,'shard','#fff');
    }
    shoot(r,'spark',.08);
    const [one,two]=live(r,'spark');
    assert.ok(one.y!==two.y);
    near(one.y+two.y,2*r.y);
    advance(r,.54);
    near(hurt(e),2*Catalog.weapons.spark.damage.at(-1));
    assert.equal(!!r.shotGrid,dense);
  }
});

test('Blink vacuums local salvage without replacing a longer bounty or pulling the whole arena',()=>{
  const r=makeRun('wormhole');
  assert.ok(r.blink(1,0));
  near(r.salvageUntil,r.time+1.15);
  const mote=dx=>({x:r.x+dx,y:r.y,vx:0,vy:0,age:0,value:1});
  const close=mote(200),far=mote(600);
  r.motes.push(close,far);
  r.pickups(.1,r.stats());
  near(close.x,r.x+159);near(far.x,r.x+600);
  r.time+=4;r.salvageUntil=r.time+4;
  assert.ok(r.blink(-1,0));
  near(r.salvageUntil,r.time+4);
});

test('Evolving Dark Mines adds blast reach on top of the Gravity Mine bonus',()=>{
  for(const pull of [false,true])for(const evolved of [false,true]){
    const r=loadPair('gravityMine',pull);
    const mine=r.weapons[0];mine.level=3;mine.evolved=evolved;
    shoot(r,'mine');
    const z=r.zones[0];
    near(z.radius,70+(pull?25:0)+(evolved?26:0));
    assert.equal(z.chain,evolved);
    const victim=target(r,z.x-r.x);
    advance(r,.3);
    near(hurt(victim),evolved?50:0);
  }
});

test('Super Collapse uses normal projectile state on the burst frame and respects the shared shot limit',()=>{
  for (const existing of [0,250,256]) for (const evolved of [false,true]) {
    const r=loadPair('superCollapse'), w=r.weapons[0];
    w.evolved=evolved;
    for (let i=0;i<existing;i++) Disk.projectile(r,r.x,r.y,0,300,200,7,'spark','#fff');
    const {CHAIN}=require('../engine.js');
    r.collapse={x:r.x+48,y:r.y,radius:180,age:CHAIN.charge,fired:false};
    r.updateCollapse(1/60,r.stats());
    assert.equal(r.shots.length,Math.min(256,existing+12));
    const wave=r.shots.filter(p=>p.kind==='nova');
    assert.equal(wave.length,Math.min(12,256-existing));
    for(const p of wave) {
      assert.ok(Number.isFinite(p.vx) && Number.isFinite(p.vy));
      near(p.x,r.x+48);near(p.y,r.y);near(p.life,.72);
      near(p.damage,16+r.stats().shred);
      assert.equal(p.splash,evolved);
    }
    if(wave.length) {
      Disk.step(r,1/60,r.stats());
      near(wave[0].x,r.x+48+275/60);
    }
  }
});

test('A lethal grid hit cannot be undone by a White Hole repair pulse on the same tick',()=>{
  for(const revived of [false,true]) {
    const r=modded('whitehole','mend');
    if(revived) r.voyage.relics.add('feather');
    for (let i=0;i<4;i++) target(r,52,i*6);
    r.hp=1;
    r.weapons[0].cooldown=0;
    r.voyage.warnings.push({owner:0,kind:'lane',source:'grid',x:r.x-90,y:r.y,
      ux:1,uy:0,length:180,r:14,at:r.time+.01,damage:16});
    r.step(.01);
    assert.equal(r.defeatCause,revived?null:'grid');
    near(r.hp,revived?r.maxHp*.4+3:0);
    assert.equal(r.phase,revived?'running':'lost');
    assert.equal(r.voyage.featherSpent,revived);
  }
});

test('Sunfall waits the full 0.4s after the seed impact, independent of the step size',()=>{
  for (const hz of [10,60,100]) {
    const r=fusion('sunfall');
    const seed=r.weapons.find(w=>w.id==='seed');
    const victim=target(r,92);
    for (const gear of r.weapons) gear.cooldown=gear===seed?0:100;
    const stats=r.stats(), tick=()=>{r.time+=1/hz;Disk.step(r,1/hz,stats);};
    for(let n=0;n<.6*hz;n++) tick();
    const damage=hurt(victim);
    assert.ok(damage>0);
    near(r.zones.find(z=>z.solar).life,.4);
    for(let n=1;n<.4*hz;n++) tick();
    near(hurt(victim),damage);
    tick();
    near(hurt(victim),damage*1.78);
  }
});

test('Splinters travel only for the time remaining after impact, with and without a shot grid',()=>{
  for (const dense of [false,true]) for (const part of [.25,.75,1]) {
    const r=modded('wormhole','splinters');
    r.weapons[0].cooldown=100;
    const victim=target(r,50);
    const dt=.08, impactX=victim.x-victim.r-3;
    const shot=Disk.projectile(r,impactX-300*dt*part,victim.y,0,300,140,8,'shard','#fff');
    shot.splits=true;
    if (dense) {
      for(let i=0;i<80;i++) target(r,-300);
      for(let i=0;i<30;i++) Disk.projectile(r,r.x,r.y+50,0,240,180,5,'spark','#fff');
    }
    const stats=r.stats();
    Disk.step(r,dt,stats);
    assert.equal(Boolean(r.shotGrid),dense);
    const children=live(r,'shard');
    assert.equal(children.length,2);
    for(const c of children) {
      near(Math.hypot(c.x-impactX,c.y-victim.y),360*dt*(1-part));
      near(c.life,156/360-dt*(1-part));
    }
    Disk.step(r,dt,stats);
    near(hurt(victim),8);
    for(const c of children) near(c.life,156/360-dt*(2-part));
  }
});

test('Supernova Rain always marks three delayed strikes even on a crowded battlefield',()=>{
  for(const count of [0,34,35,36,64]) {
    const r=fusion('rain');
    for(const w of r.weapons) w.cooldown=100;
    for(let i=0;i<count;i++) r.zones.push({kind:'aftershock',x:r.x-320,y:r.y,life:4,radius:20,damage:10});
    const e=target(r,75);
    for(let n=0;n<3;n++) Disk.projectile(r,e.x-12,e.y,0,245,180,10,'nova','#fff');
    Disk.step(r,.05,r.stats());
    const waves=r.zones.filter(z=>z.followup);
    assert.equal(waves.length,3);
    for(let i=0;i<3;i++) near(waves[i].life,.46+i*.15);
    near(hurt(e),30);
    advance(r,.45);near(hurt(e),30);
    advance(r,.01);near(hurt(e),50);
    advance(r,.3);near(hurt(e),90);
    assert.equal(r.zones.length,count);
  }
});

test('Inward Tide only softens contact with a hull it pulled and never shortens existing protection',()=>{
  const r=modded('quasar','eddy'), stats=r.stats();
  const pulled=target(r,72), grazing=target(r,r.coreRadius+13), guarded=target(r,-75);
  const boss=target(r,-69);boss.boss=true;
  const part=target(r,-71);part.module=true;
  guarded.tidalUntil=guarded.age+.8;
  shoot(r);
  near(pulled.tidalUntil,pulled.age+.25);
  near(guarded.tidalUntil,guarded.age+.8);
  for(const other of [grazing,boss,part]) assert.ok(!other.tidalUntil);
  const collide=(enemy,dt)=>{
    enemy.x=r.x+stats.core;
    enemy.y=r.y;
    r.updateEnemy(enemy,dt,stats);
  };
  const hp=r.hp;
  collide(pulled,.01);
  near(r.hp,hp);
  near(r.invulnerable,0);
  collide(grazing,.01);
  near(r.hp,hp-grazing.damage);
  r.invulnerable=0;
  pulled.age=pulled.tidalUntil-.01;
  collide(pulled,.01);
  near(r.hp,hp-grazing.damage-pulled.damage);
});

test('Backcut sweeps a wider lane only on the return, including when using the shot grid',()=>{
  for (const dense of [false,true]) for (const mod of [null,'returning']) {
    const r=mod?modded('pulsar',mod):makeRun('pulsar');
    const middle=target(r,100), side=target(r,146,18), outer=target(r,146,21);
    side.r=outer.r=6;
    if (dense) {
      for(let i=0;i<80;i++) target(r,-300);
      for(let i=0;i<30;i++) Disk.projectile(r,r.x,r.y+80,0,220,400,4,'spark','#fff');
    }
    shoot(r,'sickle',.45);
    near(hurt(side),0);
    const blade=live(r,'sickle')[0];
    advance(r,.36);
    assert.equal(Boolean(r.shotGrid),dense);
    near(hurt(middle),mod?39:26);
    near(hurt(side),mod?26:0);
    near(hurt(outer),0);
    assert.equal(Boolean(blade.backcut),Boolean(mod));
  }
});

test('Long Jump acquires from 225 units out, with a separate 165-unit hop limit',()=>{
  for(const [distance,hit] of [[225,true],[226,false]]) {
    const r=modded('magnetar','longjump');
    const x=r.stats().core+12+distance;
    const first=target(r,x),next=target(r,x+165),tooFar=target(r,x+331);
    shoot(r,'arc');
    near(hurt(first),hit?14:0);
    near(hurt(next),hit?14:0);
    near(hurt(tooFar),0);
  }
});

test('An overloaded field discharges only the oldest burn without losing its remaining damage',()=>{
  for (const extra of [0,1]) {
    const r=makeRun();
    r.weapons.length=0;
    const victim=target(r,96),second=target(r,-100);
    for(const dx of [1,-1]) r.zones.push({kind:'burn',x:r.x,y:r.y,dx,dy:0,
      length:220,color:'#fff',life:dx>0?.75:3,tick:.25});
    for(let i=0;i<46+extra;i++) r.zones.push({kind:'aftershock',x:r.x+350,y:r.y,life:4,radius:25,damage:10});
    advance(r,.01);
    assert.equal(r.zones.length,48);
    near(hurt(victim),extra?7.5:0);
    near(hurt(second),0);
    advance(r,.74);
    near(hurt(victim),7.5);
    near(hurt(second),7.5);
    assert.equal(r.zones.filter(z=>z.kind==='burn').length,1);
    assert.equal(r.zones.filter(z=>z.kind==='aftershock').length,46+extra);
  }
});
