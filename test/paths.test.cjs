const test = require('node:test');
const assert = require('node:assert/strict');
const { Run } = require('../engine.js');
const Catalog = require('../catalog.js');
const Disk = require('../disk.js');
const UI = require('../ui.js');

function flight(core = 'singularity', upgrades = {}, mode = 'survival', hard = false) {
  const run = new Run(core,upgrades,() => .31,mode,hard);
  run.enemies.length = run.weapons.length = 0;
  run.director = () => {};
  run.time = 5;
  return run;
}

function take(run, id, count = 1) {
  const kind = Catalog.weapons[id] ? 'weapon' : Catalog.passives[id] ? 'passive' : Catalog.mutations[id] ? 'mutation' : 'emergency';
  for (let i=0;i<count;i++) run.applyCard({kind,id});
}

test('each persistent draft choice belongs to exactly one path and the first mutation covers all paths', () => {
  const ids = Object.values(Catalog.paths).flatMap(def => [...def.cards,...def.traits]);
  assert.deepEqual(ids.sort(), [...Object.keys(Catalog.weapons),...Object.keys(Catalog.passives),...Object.keys(Catalog.mutations)].sort());
  const run = flight();
  let seed = 10;
  run.random = () => (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  for (let i=0;i<100;i++) {
    const hand = run.makeDraft(null,7);
    assert.equal(new Set(hand.map(card => Catalog.pathOf[card.id])).size,3);
    run.phase='draft'; run.level=7; run.rerolls=1; run.choices=hand;
    assert.ok(run.rerollDraft());
    assert.equal(new Set(run.choices.map(card => Catalog.pathOf[card.id])).size,3);
    assert.ok(run.choices.every(c => !hand.some(prev => prev.id===c.id)));
  }
  assert.deepEqual(run.pathPoints,{storm:0,tide:0,drift:0});
});

test('only paid picks advance the tree, including Take All, and awakening needs a matching mutation', () => {
  const run = flight();
  take(run,'snack'); take(run,'repair');
  assert.deepEqual(run.pathPoints,{storm:0,tide:0,drift:0});
  run.phase = 'draft'; run.level = 2; run.xp = 58;
  run.choices = [{kind:'weapon',id:'spark'},{kind:'passive',id:'rotation'},{kind:'weapon',id:'arc'}];
  assert.ok(run.takeAll());
  assert.equal(run.pathPoints.storm,3);
  assert.ok(Math.abs(run.stats().rotation-1.15*1.14)<1e-9);
  take(run,'magnet',5);
  assert.equal(run.awakened,null);
  take(run,'shell');
  assert.equal(run.awakened,null);
  take(run,'polaris');
  assert.equal(run.awakened,'storm');
  assert.equal(run.pathPoints.storm,8);
  take(run,'speed',5); take(run,'shield',3);
  assert.equal(run.awakened,'storm');
  const build = UI.summarizeRun(run,{bestLevel:0,bestTime:0,bestKills:0}).build;
  assert.equal(build.awakened,'storm');
  assert.deepEqual(build.pathPoints,run.pathPoints);
  assert.notEqual(build.pathPoints,run.pathPoints);
  assert.equal(flight().awakened,null);
});

test('the level seven hand sets this run’s path after the pick and keeps the same lanes on reroll', () => {
  for (const mode of Object.keys(Catalog.modes)) for (const hard of [false,true]) {
    for (const [i,path] of Object.keys(Catalog.paths).entries()) for (const rank of [0,1,2,3]) {
      const training={ storm:3, tide:3, drift:3, [path]:rank };
      const run=flight('singularity',{ training, attuned:'drift' },mode,hard);
      training[path]=rank===3 ? 0 : 3;
      assert.equal(run.attuned,null);
      assert.equal(run.training,0);
      assert.deepEqual(run.pathPoints,{storm:0,tide:0,drift:0});
      run.pathPoints[path]=3;
      run.time=12; run.level=6; run.xp=76; run.checkDraft();
      const first=run.choices.map(c=>c.id);
      assert.deepEqual(first.map(id=>Catalog.pathOf[id]),['storm','tide','drift']);
      assert.ok(run.rerollDraft());
      assert.ok(run.choices.every((c,j)=>!first.includes(c.id) && Catalog.pathOf[c.id]===Catalog.pathOf[first[j]]));
      const preview=run.pathPreview(run.choices[i].id);
      assert.equal(preview.points,rank>=2 ? 5 : 4);
      assert.equal(preview.guards,rank>=2);
      assert.equal(run.attuned,null);
      assert.ok(run.choose(i));
      assert.equal(run.attuned,path);
      assert.equal(run.training,rank);
      assert.equal(run.pathPoints[path],preview.points);
      assert.equal(run.guardPath,rank>=2 ? path : null);
      assert.equal(run.pathOffers,rank ? 2 : 1);
    }
  }
});

test('path offers coexist with Focus and survive a reroll or a Take All until a real hand is taken', () => {
  const run=flight('singularity',{training:{tide:2,drift:3}});
  run.addWeapon('spark');
  run.time=12; run.level=6; run.xp=76; run.checkDraft();
  assert.ok(run.choose(1));
  assert.equal(run.pathPoints.tide,2);
  const { xpNeeded }=require('../engine.js');
  run.xp=xpNeeded(7)+xpNeeded(8)+xpNeeded(9)+xpNeeded(10);
  run.checkDraft();
  const offered=()=>run.choices.some(c=>c.kind==='weapon' && Catalog.pathOf[c.id]==='tide');
  assert.ok(offered());
  assert.equal(run.choices[0].id,'spark');
  assert.ok(run.choices[0].focus);
  assert.equal(new Set(run.choices.map(c=>c.id)).size,3);
  const first=run.choices.map(c=>c.id);
  assert.ok(run.rerollDraft());
  assert.equal(run.pathOffers,2);
  assert.ok(run.choices.every(c=>!first.includes(c.id)));
  assert.ok(run.takeAll());
  assert.equal(run.level,11);
  assert.equal(run.pathOffers,1);
  assert.ok(offered());
  assert.ok(run.choose(0));
  assert.equal(run.pathOffers,0);
  const preview=run.pathPreview('shell');
  assert.equal(preview.points,run.pathPoints.drift+1);
  take(run,'shell');
  assert.equal(run.pathPoints.drift,preview.points);
  assert.equal(run.attuned,'tide');
  assert.equal(run.training,2);
  assert.equal(run.pathOffers,0);
});

test('rank three only increases damage of its matching awakened attack', () => {
  for (const [path,base] of [['storm',44],['tide',65],['drift',66]]) {
    for (const ids of ['same','other','untrained']) {
      const attuned=ids==='other'?(path==='drift'?'storm':'drift'):path;
      const run=flight('singularity',{training:{[attuned]:ids==='untrained'?2:3}});
      run.level=7;
      if (attuned!==path) take(run,Catalog.paths[attuned].traits[0]);
      run.pathPoints[path]=7;
      take(run,Catalog.paths[path].traits[0]);
      run.pathDistance=100;
      const e=run.spawn('husk',run.x+100,run.y,true);
      Disk.step(run,1/60,run.stats());
      assert.equal(e.maxHp-e.hp,base*(ids==='same'?1.25:1));
    }
  }
});

test('Deflection activates once on the first matched five, repairs one fan hit and protects shots already in flight', () => {
  for (const first of ['rotation','echo']) {
    const run=flight();
    run.hp=41;
    const shooter=run.spawn('spitter',run.x-220,run.y);
    shooter.hunter=true; shooter.speed=0; shooter.shotTimer=.42;
    run.updateEnemy(shooter,.04,run.stats());
    for (let i=0;i<8;i++) run.updateEnemy(shooter,.05,run.stats());
    assert.equal(run.hostile.length,3);
    const shot=run.hostile[1];
    assert.equal(shot.damage,18);
    if (first==='echo') take(run,'echo');
    take(run,'rotation',first==='echo'?3:4);
    assert.equal(run.guardPath,null);
    const pick=first==='echo'?'rotation':'echo';
    assert.equal(run.pathPreview(pick).guards,true);
    assert.equal(run.pathPreview(pick).repair,18);
    take(run,pick);
    assert.equal(run.guardPath,'storm');
    assert.equal(run.hp,59);
    assert.equal(run.awakened,null);
    shot.x=run.x; shot.y=run.y;
    run.step(.01);
    assert.equal(run.metrics.damageTaken,9);
    run.invulnerable=0;
    run.hostileOrb(run.x,run.y,0,130,10);
    run.step(.01);
    assert.equal(run.metrics.damageTaken,19);
    const before=run.hp;
    take(run,'grip',4); take(run,'blades');
    assert.equal(run.guardPath,'storm');
    assert.equal(run.hp,before);
  }
});

test('a mutation in the wrong path gives no defense, and a late match never heals past max hull', () => {
  const run=flight('pulsar',{hull:5});
  take(run,'speed',5);
  take(run,'polaris');
  assert.equal(run.guardPath,null);
  assert.equal(run.pathPreview('shell').guards,true);
  assert.equal(run.pathPreview('shell').repair,0);
  run.hp-=2;
  assert.equal(run.pathPreview('shell').repair,2);
  take(run,'shell');
  assert.equal(run.guardPath,'drift');
  assert.equal(run.hp,run.maxHp);
  assert.equal(run.pathPreview('startrail').guards,false);
});

test('Take All previews the first eligible awakening in actual card order and preserves a simultaneous synergy', () => {
  const run=flight();
  run.addWeapon('spark');
  run.phase='draft'; run.level=18; run.xp=1000;
  run.pathPoints.storm=6; run.pathPoints.tide=7;
  run.mutations.add('blades'); run.mutations.add('echo');
  run.choices=[{kind:'passive',id:'magnet'},{kind:'weapon',id:'arc'},{kind:'weapon',id:'pulse'}];
  assert.equal(run.takeAllAwakening(),'storm');
  assert.ok(run.takeAll());
  assert.equal(run.awakened,'storm');
  assert.ok(run.synergies.has('ionStorm'));
  assert.match(run.banner.title,/雷暴|Storm/);
  assert.match(run.banner.sub,/离子风暴|Ion Storm/i);
});

test('Polar Jets intercept shots along both beams and provide a brief escape window', () => {
  const run=flight('pulsar');
  for (const [x,y] of [[110,10],[-220,0],[355,0],[105,26]]) run.hostileOrb(run.x+x,run.y+y,0,140,10);
  assert.ok(run.triggerActive(1,0));
  assert.deepEqual(run.hostile.map(p=>p.life>0),[false,false,true,true]);
  assert.equal(run.invulnerable,.65);
  assert.ok(!run.triggerActive(1,0));
  for (let i=0;i<7;i++) run.step(.1);
  assert.equal(run.invulnerable,0);
});

test('Flux Overload interrupts local gunner warnings once without delaying the boss or distant ships', () => {
  const run=flight('magnetar');
  const near=run.spawn('spitter',run.x+207,run.y,true);
  const far=run.spawn('spitter',run.x+328,run.y,true);
  const boss=run.spawn('knight',run.x+218,run.y);
  near.hunter=true; near.fanAim=0;
  near.shotTimer=far.shotTimer=boss.shotTimer=.1;
  for (const x of [150,165]) run.hostileOrb(run.x+x,run.y,0,140,10);
  assert.ok(run.triggerActive());
  assert.deepEqual(run.hostile.map(p=>p.life>0),[false,true]);
  assert.equal(near.fanAim,null);
  assert.equal(near.shotTimer,1.5);
  assert.equal(far.shotTimer,.1);
  assert.equal(boss.shotTimer,.1);
  run.updateEnemy(near,.1,run.stats());
  assert.equal(near.shotTimer,1.4);
});

test('Crust Quake clears its radius and repairs only for four direct ship kills, before Starburst', () => {
  for(const count of [3,4,8]) {
    const run=flight('neutron');
    run.hp=64; run.starburst=160;
    run.spawn('asteroid',run.x-60,run.y);
    const outside=run.spawn('swarmer',run.x+290,run.y);
    for(let i=0;i<count;i++) run.spawn('spitter',run.x+204,run.y+i);
    assert.ok(run.triggerActive());
    assert.ok(outside.dead);
    assert.equal(run.hp,count>=4?70:64);
    assert.equal(run.salvageUntil,run.time+1.25);
  }
  const run=flight('neutron');
  for (const x of [205,215]) run.hostileOrb(run.x+x,run.y,0,140,10);
  run.salvageUntil=run.time+3;
  assert.ok(run.triggerActive());
  assert.deepEqual(run.hostile.map(p=>p.life>0),[false,true]);
  assert.equal(run.salvageUntil,run.time+3);
});

test('Storm chains through distinct targets and never strikes a phased enemy', () => {
  const run = flight();
  take(run,'rotation',5);
  const ghost = run.spawn('wraith',run.x+32,run.y); ghost.phased=true;
  const ships = Array.from({length:7},(_,i)=>run.spawn('husk',run.x+80+24*i,run.y));
  Disk.step(run,1/60,run.stats());
  assert.deepEqual(ships.map(e=>e.maxHp-e.hp),[24,24,24,0,0,0,0]);
  assert.equal(ghost.hp,ghost.maxHp);
  take(run,'echo'); take(run,'magnet',2);
  assert.equal(run.awakened,'storm');
  run.time+=2;
  Disk.step(run,1/60,run.stats());
  assert.deepEqual(ships.map(e=>e.maxHp-e.hp),[68,68,68,44,44,44,44]);
  assert.equal(ghost.hp,ghost.maxHp);
});

test('Tide clears nearby orbs and earns repair only from a six-ship awakened wave', () => {
  const run = flight();
  take(run,'grip',5);
  assert.ok(Math.abs(run.stats().shredDps - run.stats().shred*1.35)<1e-9);
  run.hp = 44;
  run.hostileOrb(run.x+140,run.y,0,15,10);
  run.hostileOrb(run.x+250,run.y,0,15,10);
  Disk.step(run,1/60,run.stats());
  assert.equal(run.hostile[0].life,0);
  assert.ok(run.hostile[1].life>0);
  assert.equal(run.hp,44);
  take(run,'blades'); take(run,'horizon',2);
  assert.equal(run.awakened,'tide');
  assert.equal(run.hp,62);
  run.hp=44;
  for(const type of ['asteroid','swarmer']) {
    for(let i=0;i<6;i++) run.spawn(type,run.x+210,run.y);
    run.time+=3; Disk.step(run,1/60,run.stats());
    assert.equal(run.hp,type==='asteroid'?44:47);
  }
});

test('Drift tracks real travel, including jumps, and its cross only hits once at the intersection', () => {
  const run = flight('wormhole');
  take(run,'speed',5);
  assert.ok(run.triggerActive(1,0));
  assert.equal(run.pathDistance,120);
  const side = run.spawn('husk',run.x+48,run.y+145);
  side.speed=0;
  run.step(.1,1,0); run.step(.1,1,0);
  assert.equal(side.hp,side.maxHp-35);
  assert.ok(run.pathDistance < 30);
  take(run,'startrail'); take(run,'regen',2);
  const center = run.spawn('husk',run.x,run.y);
  run.pathDistance=100; run.invulnerable=0;
  Disk.step(run,1/60,run.stats());
  assert.equal(center.hp,center.maxHp-66);
  assert.equal(run.invulnerable,.2);
  assert.equal(run.pathDistance,0);
});

test('opening volleys approach from two sides even at the edge and stop after the hunt across all routes', () => {
  for (const mode of ['survival','rift','endless']) for (const hard of [false,true]) {
    const run = flight('pulsar',{},mode,hard);
    run.x = run.y = 30;
    run.facingX = run.facingY = -Math.SQRT1_2;
    for (let i=1;i<=6;i++) {
      run.time = i; run.openingHunt(i-1);
      if (run.enemies.length) break;
    }
    run.openingHunt(run.time);
    assert.equal(run.enemies.length,hard ? 3 : 2);
    assert.ok(run.enemies.every(e => e.type==='spitter' && e.hunter && e.shotTimer>=.65 && Math.hypot(e.x-run.x,e.y-run.y)>230));
    assert.ok(Math.abs(run.enemies[0].shotTimer-run.enemies[1].shotTimer)>=.5);
    assert.ok(Math.hypot(run.enemies[0].x-run.enemies[1].x,run.enemies[0].y-run.enemies[1].y)>120);
    run.enemies.length=0;
    run.time=mode==='rift'?60:180;
    run.openingHunt(run.time-10);
    assert.equal(run.enemies.length,0);
  }
});

test('hunter fans commit to their warning, cancel out of range and fire only three separated shots', () => {
  const run=flight(), s=run.stats();
  const e=run.spawn('spitter',run.x-220,run.y);
  e.hunter=true; e.speed=0; e.shotTimer=.46;
  run.updateEnemy(e,.02,s);
  run.y+=65;
  run.updateEnemy(e,.05,s);
  assert.equal(e.angle,0);
  e.x=run.x-310; run.updateEnemy(e,.05,s);
  e.x=run.x-220;
  for (let i=0;i<8;i++) run.updateEnemy(e,.05,s);
  assert.equal(run.hostile.length,0);
  const locked=Math.atan2(65,220);
  assert.ok(Math.abs(e.angle-locked)<1e-8);
  run.y-=55;
  run.updateEnemy(e,.06,s);
  assert.equal(run.hostile.length,3);
  const angles=run.hostile.map(p => Math.atan2(p.vy,p.vx));
  assert.ok(Math.abs(angles[1]-locked)<1e-8);
  assert.ok(angles[0]<locked-.25 && angles[2]>locked+.25);
  assert.ok(run.hostile.every(p => p.source==='fan'));
});

test('interceptors lead actual movement only until the visible charge starts', () => {
  const run=flight();
  const e=run.spawn('charger',run.x-224,run.y);
  e.hunter=true; e.abilityTimer=.02;
  run.step(.05,0,1);
  const aim=e.locked;
  assert.ok(e.windup>0 && aim>.15);
  for (let i=0;i<10;i++) run.step(.05,0,-1);
  assert.equal(e.locked,aim);
});

test('targeted attacks prefer threats over rocks, respect priority and reacquire within remaining range', () => {
  const run=flight();
  const {x,y}=run;
  const rock=run.spawn('asteroid',x+7,y);
  const near=run.spawn('swarmer',x+64,y);
  const charger=run.spawn('charger',x+115,y);
  const elite=run.spawn('husk',x+145,y,true);
  assert.equal(Disk.nearest(run,x,y,40),rock);
  assert.equal(Disk.nearest(run,x,y,150),near);
  charger.windup=.32;
  assert.equal(Disk.nearest(run,x,y,150),charger);
  assert.equal(Disk.nearest(run,x,y,150,null,true),elite);
  assert.equal(Disk.nearest(run,x,y,150,new Set([charger.id])),near);
  rock.dead=true; charger.phased=true;
  const shot={kind:'shard',target:charger,x,y,angle:0,speed:315,damage:8,life:.3};
  run.shots.push(shot);
  Disk.step(run,1/60,run.stats());
  assert.equal(shot.target,near);
  near.dead=true;
  Disk.step(run,1/60,run.stats());
  assert.equal(shot.target,null);
});
