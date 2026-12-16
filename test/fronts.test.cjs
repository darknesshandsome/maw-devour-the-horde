const test=require('node:test');
const assert=require('node:assert/strict');
const { Run, WIDTH, HEIGHT, SPITTER, voyages }=require('../engine.js');
const Career=require('../career.js');
const catalog=require('../catalog.js');

function battle(mode='survival',mission,seed=51) {
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  return new Run('singularity',{mission},rand,mode);
}
const distance=(run,e)=>Math.hypot(run.x-e.x,run.y-e.y);
const minEntry=480;
const check=(r,ships,label)=>{
  assert.ok(ships.length,label);
  const b=r.bounds();
  for(const e of ships){
    if(e.type==='asteroid')continue;
    assert.ok(distance(r,e)>=minEntry,label+' '+e.type+' at '+distance(r,e));
    assert.ok(e.x>=b.left+e.r && e.x<=b.right-e.r && e.y>=b.top+e.r && e.y<=b.bottom-e.r,label+' inside '+e.type);
  }
};

test('the opening wave enters at range and closes before the first upgrade without point-blank damage',()=>{
  for(const [mode,mission] of [...Object.keys(catalog.modes).map(k=>[k]),...Career.stages.map(m=>['rift',m.id])]){
    const r=battle(mode,mission);
    const ships=r.enemies.filter(e=>e.damage>0);
    check(r,ships,mission||mode);
    assert.ok(ships.length>=45);
    assert.ok(r.enemies.some(e=>e.type==='asteroid'&&distance(r,e)<60));
    for(let i=0;i<36;i++) r.step(.05);
    assert.equal(r.hp,r.maxHp);
    assert.ok(ships.filter(e=>distance(r,e)<345).length>=25,mission||mode);
  }
});

test('director, hunters, patrols and sector reinforcements keep their standoff even at shrinking corners',()=>{
  for(const [x,y] of [[0,0],[0,HEIGHT],[WIDTH,0],[WIDTH,HEIGHT],[WIDTH/2,HEIGHT/2]]) {
    for(const t of [0,599,1800]){
      const r=battle('endless');
      r.time=t;const b=r.bounds();
      r.x=Math.max(b.left+16,Math.min(b.right-16,x));r.y=Math.max(b.top+16,Math.min(b.bottom-16,y));
      r.enemies=[];
      for(let i=0;i<14;i++)r.spawn('husk',undefined,undefined,i%2===0);
      r.spawnGroup('swarmer',12);r.spawn('knight');r.spawn('dwarf');
      check(r,r.enemies,'ambient');
      r.enemies=[];r.nextFleet=t;r.fleets(9,.05);
      check(r,r.enemies,'wave');
      r.enemies=[];r.voyage.patrols(r,false);
      check(r,r.enemies,'patrol');
      r.enemies=[];r.voyage.prey(r,'leech',3);
      check(r,r.enemies,'prey');
      r.enemies=[];r.time=6;r.openingHunt(5.9);
      check(r,r.enemies,'volley');
      r.enemies=[];r.time=16;r.openingHunt(15.9);
      check(r,r.enemies,'charge');
      for(const id of Object.keys(voyages.book.guardians)){
        r.enemies=[];const e=voyages.guardians.summon(r,id);
        check(r,[e],id);
        assert.ok(e.parts.every(p=>distance(r,p)>330));
      }
    }
  }
});

test('a delayed pincer never materializes its reinforcements on a player who reached its beacon',()=>{
  const r=battle();r.enemies=[];r.nextFleet=Infinity;
  r.pincer(16);const f=r.fronts[0];
  r.x=f.x;r.y=f.y;r.time=f.at;r.fleets(0,.05);
  assert.equal(r.enemies.length,32);
  check(r,r.enemies,'moving pilot');
});

test('interceptors cut across a moving route, artillery circles, and visible fan aim stays frozen',()=>{
  const r=battle();r.enemies=[];r.spawnCredit=-1e6;
  for(let i=0;i<6;i++) r.step(.05,0,1);
  const interceptor=r.spawn('leech',r.x-310,r.y);
  const gun=r.spawn('spitter',r.x+195,r.y);
  const stats=r.stats();
  r.updateEnemy(interceptor,.05,stats);r.updateEnemy(gun,.05,stats);
  assert.ok(interceptor.vy>6);assert.ok(Math.abs(gun.vy)>5);
  gun.hunter=true;gun.shotTimer=SPITTER.warning;r.updateEnemy(gun,.05,stats);
  const aim=gun.fanAim;
  assert.ok(Number.isFinite(aim));
  for(let i=0;i<4;i++)r.step(.05,0,-1);
  assert.equal(gun.fanAim,aim);
  assert.equal(gun.vx,0);assert.equal(gun.vy,0);
});

test('far arrivals brake once, without a rubber band when the player escapes',()=>{
  const r=battle();r.enemies=[];
  const e=r.spawn('drifter');const s=r.stats();
  r.updateEnemy(e,.05,s);
  assert.ok(Math.hypot(e.vx,e.vy)>e.speed*2);
  e.x=r.x+185;e.y=r.y;r.updateEnemy(e,.05,s);
  assert.ok(Math.hypot(e.vx,e.vy)<=e.speed+.01);
  e.x=r.x+620;r.updateEnemy(e,.05,s);
  assert.ok(Math.hypot(e.vx,e.vy)<=e.speed+.01);
});

test('a beacon and a boss next to the player send escorts from the perimeter',()=>{
  const r=battle();
  r.enemies.length=0;
  r.breach={x:r.x,y:r.y,until:12,bounty:8};
  r.updateBreach();
  check(r,[r.breach.target],'courier');
  for(const type of ['knight','dwarf']) {
    r.enemies.length=0;
    const boss=r.spawn(type,r.x+30,r.y);
    boss.summonTimer=.01;
    r.bossAction(boss,.05,-1,0,30);
    const escorts=r.enemies.filter(e=>!e.boss);
    assert.equal(escorts.length,type==='dwarf'?2:6);
    check(r,escorts,type);
  }
});

test('a gunner leads a steady crossing, then a reversal escapes its three frozen firing lanes',()=>{
  const r=battle(),s=r.stats();
  r.enemies=[];
  const e=r.spawn('spitter',r.x-220,r.y);
  e.hunter=true; e.shotTimer=.46; r.vy=120;
  r.updateEnemy(e,.02,s);
  const lock=e.fanAim;
  assert.ok(lock>.57 && lock<.77);
  r.vy=-120;
  for (let i=0;i<9;i++) {r.y-=6;r.updateEnemy(e,.05,s);}
  assert.equal(r.hostile.length,3);
  assert.ok(r.hostile.every(p=>p.vy>0));
  assert.ok(Math.abs(Math.atan2(r.hostile[1].vy,r.hostile[1].vx)-lock)<1e-6);
});

test('hunters close the gap before committing a dash and the visible heading never follows a dodge',()=>{
  const r=battle(),s=r.stats();r.enemies=[];
  const e=r.spawn('charger',r.x-300,r.y);
  e.hunter=true; e.abilityTimer=0;
  r.vy=135; r.updateEnemy(e,.05,s);
  assert.equal(e.windup,0);
  e.x=r.x-225; r.updateEnemy(e,.05,s);
  assert.ok(e.windup>0 && e.locked>.5);
  const angle=e.locked;
  r.vy=-135; r.y-=40;
  for (let i=0;i<8;i++) r.updateEnemy(e,.05,s);
  assert.equal(e.locked,angle);
});
