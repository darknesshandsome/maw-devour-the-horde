const test=require('node:test');
const assert=require('node:assert/strict');
const {Run,WIDTH,HEIGHT,xpNeeded}=require('../engine.js');
const catalog=require('../catalog.js');
const disk=require('../disk.js');

function quietRun(core='singularity') {
  let seed=239;
  const game=new Run(core,{},() => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  game.enemies=[]; game.weapons=[]; game.spawnCredit=-10000;
  return game;
}
const step=(game,frames,x=0,y=0) => { for (let i=0;i<frames;i++) game.step(1/60,x,y); };

test('base stats, evaporation, diagonal speed and world bounds',() => {
  const g=quietRun(), origin={x:g.x,y:g.y}, s=g.stats();
  assert.equal(s.pull,90); assert.equal(s.core,16); assert.equal(s.speed,147);
  assert.ok(Math.abs(s.evaporation-.0084)<1e-9);
  step(g,60,1,1);
  assert.ok(g.mass<100 && g.mass>99); assert.equal(g.xp,0);
  assert.ok(Math.abs(Math.hypot(g.x-origin.x,g.y-origin.y)-147)<.1);
  g.x=WIDTH; g.y=HEIGHT; step(g,1,1,1);
  assert.ok(g.x<=WIDTH-g.stats().core+.001 && g.y<=HEIGHT-g.stats().core+.001);
});

test('a rock spirals inward and yields full mass on crossing the core',() => {
  const g=quietRun(), rock=g.spawn('asteroid',g.x+63,g.y);
  rock.speed=0;
  step(g,8);
  assert.ok(rock.y<g.y-1); assert.ok(Math.hypot(rock.x-g.x,rock.y-g.y)<63);
  step(g,120);
  assert.equal(g.kills,1); assert.equal(g.consumed,12); assert.equal(g.xp,12);
  assert.ok(g.mass>109 && g.mass<112); assert.equal(g.motes.length,0);
});

test('weapon kills drop half value, which becomes XP only on pickup',() => {
  const g=quietRun(), e=g.spawn('asteroid',g.x+40,g.y);
  g.hit(e,999); assert.equal(g.consumed,0);
  assert.equal(g.motes.reduce((n,m)=>n+m.value,0),6);
  step(g,50); assert.equal(g.consumed,6); assert.equal(g.xp,6); assert.equal(g.motes.length,0);
});

test('drafts freeze simulation, offer unique choices and carry excess XP',() => {
  const g=quietRun(); g.feed(42); step(g,1);
  assert.equal(g.phase,'draft'); assert.equal(g.level,2); assert.equal(g.xp,42-xpNeeded(1));
  assert.equal(new Set(g.choices.map(c=>c.kind+c.id)).size,3);
  const time=g.time, mass=g.mass; step(g,120,1,0);
  assert.equal(g.mass,mass); assert.equal(g.time,time); assert.equal(g.choose(9),false);
  assert.equal(g.choose(0),true); assert.equal(g.phase,'draft'); assert.equal(g.level,3);
  g.choose(0); assert.equal(g.phase,'running'); assert.equal(g.xp,2);
});

test('a final duplicate evolves in the same slot and leaves the draft pool',() => {
  const g=quietRun(); g.addWeapon('spark'); g.weapons[0].level=5;
  g.phase='draft'; g.choices=[{kind:'weapon',id:'spark'}]; g.choose(0);
  assert.equal(g.weapons.length,1); assert.equal(g.weapons[0].slot,0); assert.equal(g.weapons[0].evolved,true);
  for (let i=0;i<100;i++) assert.ok(!g.makeDraft().some(c=>c.id==='spark' || catalog.weapons[c.id]?.outer));
  g.time=360;
  assert.ok(Array.from({length:80},()=>g.makeDraft()).flat().some(c=>catalog.weapons[c.id]?.outer));
});

test('both bosses spawn once, outer ring opens, the boundary shrinks and survival wins',() => {
  const g=quietRun(), cross=t => { g.time=t-.01; g.step(.02); };
  cross(270); assert.equal(g.enemies.filter(e=>e.type==='knight').length,1);
  step(g,2); assert.equal(g.enemies.filter(e=>e.type==='knight').length,1);
  cross(360); assert.match(g.banner.title,/外环/); assert.ok(g.zones.some(z=>z.kind==='meteor'));
  cross(510); assert.equal(g.enemies.filter(e=>e.type==='dwarf').length,1); assert.equal(g.banner.boss,'dwarf');
  cross(570); assert.ok(g.bounds().left>0); assert.ok(g.bounds().right<WIDTH);
  cross(600); assert.equal(g.time,600); assert.equal(g.phase,'won');
  assert.ok(g.enemies.some(e=>e.type==='dwarf')); assert.equal(g.reward(),20);
});

test('all nine weapons deal damage in base and evolved forms',() => {
  for (const id of Object.keys(catalog.weapons)) for (const evolved of [false,true]) {
    const g=quietRun(); g.addWeapon(id); const w=g.weapons[0]; w.evolved=evolved; w.cooldown=0;
    const s=g.stats(), r=s.core+(catalog.weapons[id].outer ? 37 : 12);
    const targets=[[r+12,0],[r,12],[r+2,2],[30,-16]].map(([dx,dy])=>g.spawn('husk',g.x+dx,g.y+dy));
    for (const e of targets) { e.hp=5000; e.maxHp=5000; }
    for (let i=0;i<100;i++) disk.step(g,1/60,s);
    assert.ok(targets.some(e=>e.hp<5000),id+' evolved='+evolved);
  }
});

test('a lost run stops and dark matter derives from banked gameplay totals',() => {
  const g=quietRun(); g.time=124; g.bossKills=1; g.consumed=248;
  assert.equal(g.reward(),11); g.hp=1; g.hostileOrb(g.x,g.y,0,0,8); step(g,1); assert.equal(g.phase,'lost');
  const time=g.time; step(g,120,1,0); assert.equal(g.time,time); assert.equal(g.hp,0);
});
