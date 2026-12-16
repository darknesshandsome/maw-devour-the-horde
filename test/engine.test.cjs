const test=require('node:test');
const assert=require('node:assert/strict');
const {Run,WIDTH,HEIGHT,CHAIN,NOVA,DASH,FLEET,BEACON_RADIUS,xpNeeded}=require('../engine.js');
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

test('a wraith spawned out of phase ignores even the first volley',() => {
  const g=quietRun();
  g.random=()=>0;
  const w=g.spawn('wraith',640,640);
  g.shots.push({x:640,y:640,angle:0,speed:100,life:1,damage:w.hp,pierce:0});
  disk.step(g,1/60,g.stats());
  assert.equal(w.hp,w.maxHp);
  assert.equal(w.phased,true);
  assert.equal(w.phaseLeft,1.5);
});

test('a wraith emerging inside the core becomes vulnerable before contact can hurt',() => {
  for (const hz of [20,60,120]) {
    const g=quietRun(), w=g.spawn('wraith',g.x,g.y), hp=g.hp;
    w.seed=1.38;
    const tick=() => g.updateEnemy(w,1/hz,g.stats());
    tick();
    assert.equal(w.phased,true);
    while (w.age<.12) tick();
    assert.equal(w.phased,false);
    assert.equal(g.hp,hp);
    assert.equal(g.invulnerable,0);
    assert.ok(w.hp<w.maxHp && !w.dead);
    for (let i=0;i<Math.floor(hz*.14);i++) tick();
    assert.equal(g.hp,hp);
    tick(); tick();
    assert.equal(g.hp,hp-w.damage);
  }
});

test('a wraith crossing the contact edge on its first visible frame gives the same reaction time',() => {
  for (const hz of [20,60,120]) {
    const g=quietRun(), w=g.spawn('wraith',g.x,g.y), s=g.stats();
    const edge=s.core+w.r*.55;
    w.x+=edge+.1;
    w.seed=1.5-.5/hz; w.phased=true;
    g.updateEnemy(w,1/hz,s);
    assert.equal(w.phased,false);
    assert.ok(Math.hypot(w.x-g.x,w.y-g.y)<edge);
    assert.equal(g.hp,g.maxHp);
    assert.equal(g.invulnerable,0);
    assert.equal(w.contactAt,w.age+.15);
    g.hit(w,w.maxHp);
    assert.ok(w.dead);
  }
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
  const g=quietRun(); g.time=12; g.feed(42); step(g,1);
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

test('all eighteen weapons deal damage in base and evolved forms',() => {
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

test('fixed steps reach each mode deadline and bank the exact elapsed minutes', () => {
  for (const [mode, dt, seconds, phase, reward] of [
    ['survival', 1 / 60, 600, 'won', 20],
    ['survival', .025, 600, 'won', 20],
    ['rift', .1, 180, 'won', 6],
    ['rift', 1 / 49, 180, 'won', 6],
    ['endless', 1 / 49, 60, 'running', 2],
    ['endless', 1 / 60, 1200, 'running', 40]
  ]) {
    const run = new Run('singularity', {}, () => .5, mode);
    run.weapons.length = run.enemies.length = 0;
    run.director = () => {};
    run.updateSectorEvents = () => {};
    const frames = Math.round(seconds / dt);
    for (let i = 1; i < frames; i++) run.step(dt);
    assert.equal(run.phase, 'running', mode);
    assert.ok(run.time < seconds, mode);
    run.step(dt);
    assert.equal(run.phase, phase, mode);
    if (phase === 'won') assert.equal(run.time, seconds, mode);
    else assert.ok(Math.abs(run.time - seconds) < 1e-10, mode);
    assert.equal(run.reward(), reward, mode);
  }
});

test('all eight selectable cores start with their advertised loadout; binary upgrades fill free mounts',() => {
  assert.equal(Object.keys(catalog.cores).length,8);
  for (const [id,core] of Object.entries(catalog.cores)) {
    const g=new Run(id);
    assert.equal(g.mass,core.mass);
    assert.deepEqual(g.weapons.map(w=>w.id),core.starters);
  }
  const twin=new Run('binary');
  assert.deepEqual(twin.weapons.map(w=>w.slot),[0,3]);
  for (const id of ['arc','lance','pulse','nova']) twin.addWeapon(id);
  assert.deepEqual(twin.weapons.map(w=>w.slot).sort(),[0,1,2,3,4,5]);
});

test('wormhole blinks along the last input, respects the wall, cooldown and paused time',() => {
  const g=quietRun('wormhole'); step(g,1,0,-1); const y=g.y;
  assert.equal(g.blink(),true); assert.equal(y-g.y,120); assert.equal(g.blink(),false);
  g.phase='paused'; step(g,240); assert.equal(g.blink(),false);
  g.phase='running'; step(g,181); g.x=WIDTH-40;
  assert.equal(g.blink(1,0),true); assert.equal(g.x,WIDTH-g.stats().core);
  assert.equal(quietRun().blink(),false);
});

test('wormhole buffers one aimed blink in the final 80 ms and cancels it on pause',() => {
  const g=quietRun('wormhole');
  assert.equal(g.triggerActive(1,0),true);
  g.time=g.blinkReady-.081;
  assert.equal(g.acceptsActiveInput,false);
  g.triggerActive(1,0);
  assert.equal(g.bufferedActive,null);

  g.time=g.blinkReady-.08;
  assert.equal(g.acceptsActiveInput,true);
  g.time=g.blinkReady-.05;
  const x=g.x, y=g.y;
  g.triggerActive(0,-1);
  g.triggerActive(-1,0);
  step(g,2);
  assert.equal(g.y,y);
  step(g,2);
  assert.equal(g.x,x); assert.equal(g.y,y-120);
  assert.equal(g.bufferedActive,null);
  step(g,8);
  assert.equal(g.sounds.filter(sound=>sound==='warp').length,2);

  g.time=g.blinkReady-.05;
  g.triggerActive(0,1);
  g.phase='paused'; step(g,1); g.phase='running'; step(g,6);
  assert.equal(g.y,y-120);
});

test('every core buffers one active in the last 80 ms, keeps the first aim and never fires early',() => {
  for (const id of Object.keys(catalog.cores)) {
    const g=quietRun(id);
    assert.equal(g.triggerActive(),true,id);
    const deadline=g.activeReady;
    g.time=deadline-.081;
    assert.equal(g.acceptsActiveInput,false,id);
    g.triggerActive(0,1);
    assert.equal(g.bufferedActive,null);
    g.time=deadline-.08;
    assert.equal(g.acceptsActiveInput,true);
    g.triggerActive(0,-1); g.triggerActive(1,0);
    assert.deepEqual(g.bufferedActive,{mx:0,my:-1});
    g.sounds.length=0;
    step(g,4);
    assert.equal(g.activeReady,deadline);
    step(g,2);
    assert.ok(g.activeReady>deadline);
    assert.equal(g.bufferedActive,null);
    assert.equal(g.sounds.filter(s=>s==='active'||s==='warp').length,1);
    g.time=g.activeReady-.06; g.triggerActive();
    g.xp=xpNeeded(g.level); g.checkDraft();
    assert.equal(g.bufferedActive,null);
  }
});

test('full hull excludes repair on every draft and reroll, even if only food is left',() => {
  const g=quietRun();
  assert.ok(!g.draftPools().emergency.includes('repair'));
  for(let i=0;i<32;i++) assert.ok(g.makeDraft().every(c=>c.id!=='repair'));
  g.hp-=.25;
  assert.ok(!g.draftPools().emergency.includes('repair'));
  g.hp-=.75;
  assert.ok(g.draftPools().emergency.includes('repair'));
  g.hp=g.maxHp; g.time=370;
  for(const id of Object.keys(catalog.weapons)) { g.addWeapon(id);g.weapons.at(-1).evolved=true; }
  for(const id of Object.keys(catalog.passives)) g.passives[id]=5;
  g.xp=xpNeeded(1);g.checkDraft();
  assert.deepEqual(g.choices,[{kind:'emergency',id:'snack'}]);
  assert.equal(g.rerollDraft(),false);
  const mass=g.mass;
  assert.equal(g.choose(0),true);
  assert.equal(g.mass,mass+40);
  assert.equal(g.phase,'running');
});

test('lance recoil follows the beam and arc contacts light in order while damage lands immediately',() => {
  const lance=quietRun('neutron');
  lance.addWeapon('lance',0); lance.weapons[0].cooldown=0;
  const ship=lance.spawn('husk',lance.x+lance.stats().core+12,lance.y+70);
  disk.step(lance,0,lance.stats());
  assert.equal(ship.impact.angle,Math.PI/2);

  const g=quietRun('magnetar');
  g.addWeapon('arc',0); g.weapons[0].cooldown=0;
  const ships=[90,165,240].map(offset=>g.spawn('husk',g.x+offset,g.y));
  disk.step(g,0,g.stats());
  assert.ok(ships.every(e=>e.hp<e.maxHp));
  assert.deepEqual(ships.map(e=>Boolean(e.impact)),[true,false,false]);
  const arcs=g.effects.filter(f=>f.kind==='bolt');
  assert.deepEqual(arcs.map(f=>f.target.id),ships.map(e=>e.id));
  assert.equal(arcs[1].age,-.03); assert.equal(arcs[2].age,-.06);
  step(g,2);
  assert.deepEqual(ships.map(e=>Boolean(e.impact)),[true,true,false]);
  step(g,2);
  assert.ok(ships.every(e=>e.impact && e.flash>0));
  const scout=g.spawn('drifter',g.x+200,g.y+40);
  g.arcHit(g.x,g.y,scout,scout.hp,'#79dbff',2);
  const burst=g.effects.find(f=>f.kind==='burst' && f.victim===scout);
  assert.ok(scout.dead && burst.age<0);
  step(g,4);
  assert.ok(burst.age>=0);
});

test('a moving core leaves its sixth swallow at the blast site and both collapse sounds survive a crowded mix',() => {
  const g=quietRun(), x=g.x, y=g.y;
  for (let i=0;i<5;i++) g.kill(g.spawn('asteroid',x,y),true);
  assert.deepEqual(g.sounds.map(s=>s.chain),[1,2,3,4,5]);
  for (let i=0;i<24;i++) g.signal('spark');
  g.kill(g.spawn('asteroid',x,y),true);
  const trail=g.effects.filter(f=>f.kind==='infall').at(-1);
  assert.equal(trail.anchor,g.collapse);
  step(g,29,1,0);
  assert.ok(g.x-x>60 && g.collapse.fired);
  assert.deepEqual([trail.anchor.x,trail.anchor.y],[x,y]);
  assert.equal(g.sounds.length,24);
  assert.deepEqual(g.sounds.filter(s=>s==='inversion'||s==='impact'),['inversion','impact']);
});

test('magnetar reaches distant motes, neutron retaliates on its own cooldown',() => {
  for (const id of ['singularity','magnetar']) {
    const g=quietRun(id); g.motes=[{x:g.x+105,y:g.y,vx:0,vy:0,value:5,age:0}];
    step(g,75); assert.equal(g.consumed,id==='magnetar' ? 5 : 0);
  }
  const g=quietRun('neutron'), e=g.spawn('husk',g.x+62,g.y);
  assert.equal(g.maxHp,125);
  g.hurt(5); assert.equal(e.hp,44);
  g.time=.7; g.invulnerable=0; g.hurt(5); assert.equal(e.hp,44);
  g.time=1.7; g.invulnerable=0; g.hurt(5); assert.equal(e.hp,28);
});

test('six consecutive swallows collapse once, clear nearby orbs and repair a white hole',() => {
  const g=quietRun('whitehole'); g.hp=58; g.time=1;
  g.hit(g.spawn('drifter',g.x+230,g.y),100); g.feed(5); assert.equal(g.chain,0);
  const swallow=()=>g.kill(g.spawn('asteroid',g.x,g.y),true);
  swallow(); g.time+=CHAIN.window+.01; g.updateCollapse(.01,g.stats()); assert.equal(g.chain,0);
  for (let i=0;i<CHAIN.goal;i++) { swallow(); g.time+=.1; }
  assert.equal(g.collapses,1); swallow(); assert.equal(g.chain,0);
  const near=g.spawn('husk',g.x+110,g.y), far=g.spawn('husk',g.x+230,g.y);
  const center=g.spawn('husk',g.x,g.y);
  g.hostileOrb(g.x+70,g.y,0,0,8); g.hostileOrb(g.x+220,g.y,0,0,8);
  g.phase='paused'; step(g,100); assert.equal(g.collapse.age,0); g.phase='running';
  g.y+=90;
  for (let i=0;i<60;i++) g.updateCollapse(1/60,g.stats());
  assert.equal(g.hp,70); assert.equal(g.collapse,null); assert.ok(near.hp<near.maxHp && near.x<g.x+110);
  assert.ok(center.hp<center.maxHp); assert.ok(Math.abs(near.impact.angle)<1e-8);
  assert.equal(far.hp,far.maxHp); assert.equal(g.hostile[0].life,0); assert.ok(g.hostile[1].life>0);
});

test('collapse fires on the charge boundary and burn applies all 12 ticks in three seconds', () => {
  for (const hz of [20, 30, 49, 60]) {
    const g=quietRun(), stats=g.stats(), dt=1/hz;
    g.beginCollapse();
    for (let n=1; n<Math.ceil(CHAIN.charge*hz); n++) g.updateCollapse(dt,stats);
    assert.equal(g.collapse.fired,false);
    g.updateCollapse(dt,stats);
    assert.equal(g.collapse.fired,true);
    const enemy=g.spawn('anchor',g.x+80,g.y);
    g.zones.push({ kind:'burn', x:g.x, y:g.y, dx:1, dy:0, length:300, tick:.25, life:3 });
    for (let i=0; i<3*hz; i++) disk.step(g,dt,stats);
    assert.equal(enemy.maxHp-enemy.hp,30);
    assert.equal(g.zones.length,0);
  }
});

test('burn resolves once per tick and cannot damage newly split children in the same tick', () => {
  const g=quietRun(), splitter=g.spawn('splitter',g.x+80,g.y);
  splitter.hp=2;
  g.zones.push({ kind:'burn', x:g.x, y:g.y, dx:1, dy:0, length:300, tick:0, life:3 });
  disk.step(g,1/60,g.stats());
  assert.ok(splitter.dead);
  const children=g.enemies.filter(e => e.type==='swarmer');
  assert.equal(children.length,3);
  for (const child of children) assert.equal(child.hp,child.maxHp);
});

test('all live White Dwarfs pull salvage and the nearest wins overlapping fields', () => {
  const g=quietRun(), stats=g.stats();
  const first=g.spawn('dwarf',g.x-330,g.y), second=g.spawn('dwarf',g.x-100,g.y);
  g.drop(second.x,second.y,4);
  g.drop(second.x-80,second.y,4);
  g.pickups(1/60,stats);
  assert.equal(g.motes.length,1);
  assert.ok(g.motes[0].x>second.x-80);
  first.dead=second.dead=true;
  g.drop(g.x,g.y,4);
  g.pickups(1/60,stats);
  assert.equal(g.consumed,4);
});

test('nova waves leave two opposed safe gaps and cannot damage a player twice',() => {
  for (const [angle,safe] of [[0,true],[Math.PI,true],[NOVA.gap-.01,true],[NOVA.gap+.01,false],[Math.PI/2,false]]) {
    const g=quietRun(), x=g.x,y=g.y;
    g.x+=Math.cos(angle)*110; g.y+=Math.sin(angle)*110;
    g.bossWaves=[{x,y,radius:90,opening:0,hit:false}];
    g.updateBossWaves(.1,g.stats().core);
    assert.equal(g.hp,safe ? 100 : 100-NOVA.damage);
    g.invulnerable=0; g.updateBossWaves(.01,g.stats().core); assert.equal(g.hp,safe ? 100 : 100-NOVA.damage);
  }
});

test('rift uses real elapsed time, two boss encounters, a separate unlock and a 180s victory',() => {
  const g=new Run('singularity',{},Math.random,'rift'); g.weapons=[]; g.enemies=[];
  const cross=t=>{g.time=t-.01;g.step(.02)};
  g.feed(9); assert.equal(g.consumed,9); assert.equal(g.xp,18); g.xp=0;
  cross(81); assert.equal(g.enemies.find(e=>e.type==='knight').maxHp,900*.55);
  assert.equal(g.outerUnlocked,false); cross(108); assert.equal(g.outerUnlocked,true);
  assert.ok(g.zones.some(z=>z.kind==='meteor')); cross(153); assert.ok(g.enemies.some(e=>e.type==='dwarf'));
  cross(171); assert.ok(g.bounds().left>0); cross(180); assert.equal(g.phase,'won'); assert.equal(g.time,180);
  assert.equal(g.reward(),6);
});

test('an opening rift swallow gives full XP and leaves three seconds to move before the first draft',() => {
  const g=new Run('wormhole',{},Math.random,'rift');
  g.enemies=[]; g.weapons=[]; g.spawnCredit=-1000; g.feed(12);
  step(g,175,0,-1); assert.equal(g.phase,'running'); assert.equal(g.xp,24); assert.ok(g.y<900);
  assert.equal(g.blink(),true); step(g,7);
  assert.equal(g.phase,'draft'); assert.equal(g.xp,8);
});

test('all three openings bring in light ships from the perimeter and leave the first feeding lane clear',() => {
  for (const mode of Object.keys(catalog.modes)) {
    const g=new Run('singularity',{},()=>.42,mode);
    const enemies=g.enemies.filter(e=>e.damage>0);
    const distance=e=>Math.hypot(e.x-g.x,e.y-g.y);
    assert.ok(enemies.length>=45,mode);
    assert.ok(enemies.every(e=>distance(e)>=480));
    assert.ok(!enemies.some(e=>distance(e)<185 && e.x>g.x && Math.abs(e.y-g.y)<35));
    assert.ok(g.enemies.some(e=>e.type==='asteroid' && distance(e)<65));
    const scouts=enemies.filter(e=>e.mass===1);
    assert.ok(scouts.length>=30 && scouts.every(e=>e.damage<=3));
    step(g,45);
    assert.equal(g.hp,g.maxHp);
    step(g,63);
    assert.ok(scouts.filter(e=>distance(e)<345).length>=15,mode);
  }
});

test('opening reinforcements reach the flight path after a clear, with limits on time and crowd size',() => {
  const g=quietRun();
  g.facingX=0; g.facingY=-1; g.time=3;
  for (let i=0;i<14;i++) g.spawn('drifter',g.x+i,g.y+165);
  g.fleets(0,1/60);
  const wing=g.enemies.slice(14);
  assert.equal(wing.length,10);
  assert.ok(wing.every(e=>Math.hypot(e.x-g.x,e.y-g.y)>200));
  assert.ok(wing.filter(e=>e.y<g.y).length>=8);
  g.time=4; g.fleets(0,1/60); assert.equal(g.enemies.length,24);

  g.enemies=[];
  for (let i=0;i<34;i++) g.spawn('drifter',g.x+i,g.y+165);
  g.time=5; g.fleets(0,1/60); assert.equal(g.enemies.length,34);
  g.enemies=[]; g.time=7; g.fleets(0,1/60); assert.equal(g.enemies.length,10);
  g.enemies=[]; g.time=45; g.fleets(0,1/60); assert.equal(g.enemies.length,0);
});

test('light patrols fill quiet stretches after the opening without surrounding a crowded pilot', () => {
  for (const mode of ['survival','endless']) {
    const g=new Run('singularity',{},()=>.5,mode);
    g.time=90; g.enemies=[]; g.level=3;
    g.fleets(1,1/60);
    assert.equal(g.enemies.length,0);
    g.level=4;
    g.fleets(1,1/60);
    assert.ok(g.enemies.length>0 && g.enemies.length<=7);
    assert.ok(g.enemies.every(e=>e.mass===1 && e.damage<=3 && Math.hypot(e.x-g.x,e.y-g.y)>200));
    g.enemies=[]; g.time+=1; g.fleets(1,1/60);
    assert.equal(g.enemies.length,0);
    for (let i=0; i<12; i++) g.spawn('drifter',g.x-120,g.y+i);
    g.time+=3; g.fleets(1,1/60);
    assert.equal(g.enemies.length,12);
  }
});

test('dense projectile buckets match a sparse volley at cell boundaries and index same-frame splitter children',() => {
  function volley(dense) {
    const g=quietRun(); const x=640, y=640;
    const rock=g.spawn('asteroid',x-1,y+6), splitter=g.spawn('splitter',x+2,y+1);
    rock.hp=1; splitter.hp=1;
    const bolt={x:x+2,y:y+2,angle:0,speed:0,life:2,damage:40,pierce:0};
    g.shots=[{...bolt},{...bolt},{...bolt,x:x+4,pierce:2}];
    if (dense) {
      for (let i=0;i<70;i++) g.enemies.push({...rock,x:50,y:50,id:10000+i});
      for (let i=0;i<40;i++) g.shots.push({...bolt,x:1100,y:100});
    }
    disk.step(g,1/60,g.stats());
    if (dense) {
      assert.ok(g.shotGrid.cells.size > 0);
      assert.ok([...g.shotGrid.cells.values()].every(bucket => bucket.length === 0));
    }
    return g.enemies.filter(e=>e.id<10000).map(e=>[e.type,e.hp,e.dead]);
  }
  assert.deepEqual(volley(true),volley(false));
});

test('late fleets refill the area around the player after a clear and respect local and global limits',() => {
  const g=quietRun();
  g.time=100; g.fleets(1,1/60); assert.equal(g.enemies.length,0);
  g.time=550;
  for (let i=0;i<90;i++) g.spawn('husk',100,100);
  const distant=g.enemies.length;
  for (let i=0;i<12;i++) { g.fleets(9,1/60); g.time++; }
  const local=()=>g.enemies.filter(e=>g.committed(e,(e.x-g.x)**2+(e.y-g.y)**2,425));
  assert.ok(local().length>=catalog.nearbyTargets[9]); assert.ok(g.enemies.length>distant+100);
  const full=g.enemies.length; g.fleets(9,1/60); assert.equal(g.enemies.length,full);
  g.enemies.splice(distant); g.time++; g.fleets(9,1/60); assert.ok(local().length>=20);
  while (g.enemies.length<400) g.spawn('drifter',100,100);
  g.enemies.length=399; g.time++; g.fleets(9,1/60); assert.equal(g.enemies.length,400);
});

test('both final waves sustain visible enemies under repeated area damage',() => {
  for (const mode of ['survival','rift']) {
    let seed=29;
    const g=new Run('singularity',{},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),mode);
    g.time=g.mode.duration*.84; g.mass=850;
    for (const id of ['pulse','arc','nova','shard','comet']) g.addWeapon(id);
    for (const w of g.weapons) w.level=w.id==='comet' ? 2 : 4;
    // Hold the loadout and health constant to isolate the director from draft and survival outcomes.
    g.checkDraft=()=>{};
    const visible=[];
    for (let frame=0;frame<1200;frame++) {
      g.hp=g.maxHp; g.step(1/60,Math.cos(frame/85),Math.sin(frame/85));
      if (frame>=300 && frame%60===59) visible.push(g.enemies.filter(e=>e.type!=='asteroid' &&
        Math.abs(e.x-g.x)<498 && Math.abs(e.y-g.y)<280).length);
    }
    visible.sort((a,b)=>a-b);
    assert.ok(visible[7]>=25,mode+' median visible foes: '+visible[7]);
    assert.ok(g.kills>150);
  }
});

test('pincer entrances stay separated at arena corners, warn before launching and leave a dodge route',() => {
  for (const [x,y] of [[0,0],[WIDTH,0],[0,HEIGHT],[WIDTH,HEIGHT],[WIDTH/2,HEIGHT/2]]) {
    const g=quietRun(); g.time=575;
    const b=g.bounds(), core=g.stats().core;
    g.x=Math.max(b.left+core,Math.min(x,b.right-core)); g.y=Math.max(b.top+core,Math.min(y,b.bottom-core));
    g.pincer(21);
    const [left,right]=g.fronts; assert.ok(Math.hypot(left.x-right.x,left.y-right.y)>165);
    for (const f of g.fronts) {
      g.launchFleet(f,f.count,true);
      for (const e of g.enemies) {
        assert.ok(Math.hypot(e.x-g.x,e.y-g.y)>245);
        assert.ok(e.x>=b.left+e.r && e.x<=b.right-e.r && e.y>=b.top+e.r && e.y<=b.bottom-e.r);
      }
    }
  }
  for (const dodge of [false,true]) {
    const g=quietRun(); g.pincer(7);
    const [front]=g.fronts; g.fronts=[front];
    if (dodge) { g.x-=Math.sin(front.a)*72; g.y+=Math.cos(front.a)*72; }
    const tick=()=>{g.time+=1/60;g.fleets(0,1/60);};
    while (g.time+1/60<FLEET.warning) tick();
    assert.equal(g.enemies.length,0); assert.equal(g.hp,g.maxHp);
    while (g.fronts.length) tick();
    assert.equal(g.enemies.length,7); assert.equal(g.hp,g.maxHp-(dodge ? 0 : FLEET.damage));
  }
});

test('bounties use each mode’s clock, a marked moving target and a single payout with a four-second pickup field',() => {
  for (const mode of ['survival','rift']) {
    const g=new Run('singularity',{},()=>.25,mode);
    for (const [wave,bounty] of [[210,8],[420,14]]) {
      g.time=wave*g.mode.duration/600; g.director(.02,g.time-.01);
      const b=g.breach; assert.equal(b.bounty,bounty); assert.ok(!b.target);
      assert.ok(Math.hypot(g.x-b.x,g.y-b.y)>BEACON_RADIUS);
      g.x=b.x; g.y=b.y; g.updateBreach();
      const e=b.target; assert.equal(e.type,'courier'); assert.ok(Math.hypot(g.x-e.x,g.y-e.y)>150);
      assert.equal(b.until-g.time,mode==='rift' ? 16 : 20);
      const origin=[e.x,e.y]; g.updateEnemy(e,.1,g.stats()); assert.notDeepEqual([e.x,e.y],origin);
      g.phase='paused'; step(g,180); assert.equal(b.until-g.time,mode==='rift' ? 16 : 20); g.phase='running';
      const reward=g.reward(); g.hit(e,1000); g.hit(e,1000);
      assert.equal(g.reward(),reward+bounty); assert.equal(g.breach,null); assert.equal(g.salvageUntil,g.time+4);
      g.motes=[{x:g.x+160,y:g.y,vx:0,vy:0,value:5,age:0}];
      for (let i=0;i<60;i++) g.pickups(1/60,g.stats());
      assert.equal(g.motes.length,0);
      g.time=g.salvageUntil+.01; g.motes=[{x:g.x+160,y:g.y,vx:0,vy:0,value:5,age:0}];
      g.pickups(.1,g.stats()); assert.equal(g.motes[0].x,g.x+160);
    }
    assert.equal(g.bountyDM,22);
  }
});

test('ignoring a beacon or letting the transport escape gives no kills, currency or pickup field',() => {
  for (const accept of [false,true]) {
    const g=quietRun(); g.time=210; g.director(.02,209.99);
    const b=g.breach;
    if (accept) { g.x=b.x; g.y=b.y; g.updateBreach(); }
    g.time=b.until; g.updateBreach();
    assert.equal(g.breach,null); assert.equal(g.bountyDM,0); assert.equal(g.kills,0); assert.equal(g.salvageUntil,0);
    if (accept) { assert.ok(b.target.dead); g.kill(b.target,false); assert.equal(g.bountyDM,0); }
    else assert.ok(!g.enemies.some(e=>e.type==='courier'));
  }
});

test('a single pulse clears a wing, shows one volley count and records the run’s peak',() => {
  const g=quietRun(); g.addWeapon('pulse'); g.weapons[0].cooldown=0;
  for (let i=0;i<12;i++) g.spawn('swarmer',g.x+70+i,g.y);
  step(g,1); assert.equal(g.bestVolley,12); assert.equal(g.kills,12);
  assert.equal(g.effects.filter(f=>f.kind==='volley').length,1);
  step(g,30); assert.equal(g.bestVolley,12);
  for (let i=0;i<4;i++) g.kill(g.spawn('asteroid',g.x,g.y),true);
  assert.equal(g.intakeMass,48); assert.ok(g.effects.every(f=>f.text!=='+12'));
  g.time+=.3; g.kill(g.spawn('drifter',g.x,g.y),true); assert.equal(g.intakeMass,6);
});

test('a core active that wipes a wing records and displays the volley immediately', () => {
  const g = quietRun('quasar');
  for (let i = 0; i < 12; i++) g.spawn('swarmer', g.x + 90 + i, g.y);
  assert.equal(g.triggerActive(), true);
  assert.equal(g.kills, 12);
  assert.equal(g.bestVolley, 12);
  assert.equal(g.effects.filter(f => f.kind === 'volley').length, 1);
  step(g, 1);
  assert.equal(g.effects.filter(f => f.kind === 'volley').length, 1);
});

test('invalid time, movement, active aim and draft indices leave the run usable', () => {
  const g = quietRun('wormhole');
  for (const dt of [NaN, Infinity, -1, 0, '0.01']) g.step(dt);
  assert.equal(g.time, 0);
  g.step(Number.MAX_VALUE);
  assert.equal(g.time, 0);

  const { x, y } = g;
  step(g, 1, Infinity, NaN);
  assert.equal(g.x, x);
  assert.equal(g.y, y);
  assert.equal(g.triggerActive(Infinity, 0), false);
  assert.equal(g.blink(Number.MAX_VALUE, 0), true);
  assert.equal(g.x, x + 120);

  g.time = 3;
  g.feed(xpNeeded(g.level));
  g.checkDraft();
  for (const index of ['length', 'constructor', -1, 9, NaN]) assert.equal(g.choose(index), false);
  assert.equal(g.phase, 'draft');
  assert.equal(g.choose(0), true);
});

test('large finite diagonal input preserves movement and blink direction', () => {
  const g = quietRun('wormhole'), { x, y } = g, amount = Number.MAX_VALUE;
  step(g, 1, -amount, amount);
  assert.ok(g.x < x && g.y > y);
  assert.ok(Math.abs((x - g.x) - (g.y - y)) < 1e-9);
  const before = [g.x, g.y];
  assert.equal(g.triggerActive(-amount, amount), true);
  assert.ok(g.x < before[0] && g.y > before[1]);
  assert.ok(Math.abs(Math.hypot(g.x - before[0], g.y - before[1]) - 120) < 1e-9);
});

test('zero, negative and nonfinite combat amounts cannot poison hull, XP or drops', () => {
  const g = quietRun(), foe = g.spawn('husk', g.x + 200, g.y);
  const { hp, mass } = g;
  for (const amount of [0, -10, NaN, Infinity, -Infinity, '20']) {
    g.hurt(amount);
    g.hit(foe, amount);
    g.drop(g.x, g.y, amount);
    assert.equal(g.feed(amount), 0);
  }
  assert.equal(g.hp, hp);
  assert.equal(g.mass, mass);
  assert.equal(g.xp, 0);
  assert.equal(g.metrics.damageTaken, 0);
  assert.equal(foe.hp, foe.maxHp);
  assert.equal(g.motes.length, 0);
  assert.equal(g.effects.length, 0);
  const { x, y } = g;
  g.hurt(10, Infinity, NaN);
  assert.equal(g.metrics.damageTaken, 10);
  assert.equal(g.x, x);
  assert.equal(g.y, y);
});

test('empty drafts leave the run playable with XP banked, and maxed builds get emergency cards', () => {
  const g = quietRun();
  g.time = 361;
  g.xp = xpNeeded(1);
  const realPools = g.draftPools;
  g.draftPools = () => ({ weapon: [], passive: [], emergency: [] });
  g.checkDraft();
  assert.equal(g.phase, 'running');
  assert.equal(g.level, 1);
  assert.equal(g.xp, xpNeeded(1));
  assert.deepEqual(g.choices, []);

  g.draftPools = realPools;
  g.weapons.length = 0;
  for (const [id, def] of Object.entries(catalog.weapons)) {
    g.addWeapon(id);
    Object.assign(g.weapons.at(-1), { level: def.damage.length - 1, evolved: true });
  }
  for (const id of Object.keys(catalog.passives)) g.passives[id] = 5;
  g.hp-=30;
  g.checkDraft();
  assert.equal(g.phase, 'draft');
  assert.deepEqual(g.choices.map(card => card.id).sort(), ['repair', 'snack']);
  assert.equal(g.rerollDraft(), false);
  assert.equal(g.choose(0), true);
  assert.equal(g.phase, 'running');
  assert.equal(g.level, 2);
});

test('lethal fleet damage ends a White Hole run even when a collapse lands in the same step', () => {
  const g = quietRun('whitehole');
  g.hp = 1;
  g.beginCollapse();
  g.collapse.age = CHAIN.charge;
  g.fronts.push({ x: g.x, y: g.y, a: 0, at: 0, launched: true, hit: false });
  g.step(1 / 60);
  assert.equal(g.collapse.fired, true);
  assert.equal(g.hp, 0);
  assert.equal(g.phase, 'lost');
  assert.ok(g.metrics.damageTaken >= 1 && g.metrics.damageTaken < 1.01);

  for (const core of Object.keys(catalog.cores)) {
    const alreadyEmpty = quietRun(core);
    alreadyEmpty.hp = 0;
    alreadyEmpty.passives.regen = 5;
    const { x, y } = alreadyEmpty;
    assert.equal(alreadyEmpty.triggerActive(1, 0), false, core);
    alreadyEmpty.step(1 / 60, 1);
    assert.deepEqual([alreadyEmpty.phase, alreadyEmpty.hp, alreadyEmpty.time, alreadyEmpty.x, alreadyEmpty.y],
      ['lost', 0, 0, x, y], core);
  }
});

test('contact followed by a hostile orb and a Volatile blast accepts one hit for each core', () => {
  for (const core of Object.keys(catalog.cores)) {
    for (const hp of [1, 20]) {
      const run = quietRun(core);
      run.hp = hp;
      const ship = run.spawn('drifter', run.x + 1, run.y);
      run.hostileOrb(run.x, run.y, 0, 0, 25);
      run.volatileFuses.push({ x: run.x, y: run.y, until: 0 });
      run.step(1 / 60);
      const hit = Math.min(hp + run.stepStats.regen / 60, ship.damage);
      assert.ok(Math.abs(run.metrics.damageTaken - hit) < 1e-9, core);
      assert.equal(run.phase, hp === 1 ? 'lost' : 'running', core);
      assert.equal(run.damageFx.contact, true, core);
      assert.equal(run.hostile.length + run.volatileFuses.length, 0, core);
    }
  }
});

test('a full mote pool keeps fresh salvage at its drop site without teleporting existing loot', () => {
  const g=quietRun();
  for (let i=0; i<260; i++) g.drop(g.x+700,g.y,2);
  for (const m of g.motes) { m.driftX=180; m.driftY=-60; }
  g.drop(g.x,g.y,500);
  const fresh = g.motes.find(m=>m.value===500);
  assert.deepEqual([fresh.driftX,fresh.driftY],[0,0]);
  g.drop(g.x-300,g.y,60);
  assert.equal(g.motes.length,260);
  assert.equal(g.motes.reduce((sum,m) => sum+m.value,0),1080);
  g.pickups(1/60,g.stats());
  assert.equal(g.consumed,500);
  g.x-=300;
  g.pickups(1/60,g.stats());
  assert.equal(g.consumed,560);
  assert.equal(g.motes.reduce((sum,m) => sum+m.value,0),520);
});

test('a full pickup pool matches a fresh closest-pair scan through bursts, ties, movement and refill',()=>{
  const g=quietRun();
  // Pin a closest pair to either side of the 16-pair cache boundary.
  for(let i=0;i<260;i++)g.drop(g.x+320+(i%32)*7,g.y+Math.floor(i/32)*8,1+i%3);
  for(const i of [16,32,160,257])g.motes[i].x=g.motes[i-1].x;
  function burst(offset) {
    for (let k=0;k<135;k++){
      const m=g.motes;
      let d=Infinity, first;
      for (let i=0;i<m.length-1;i++) {
        const d2=(m[i].x-m[i+1].x)**2+(m[i].y-m[i+1].y)**2;
        if (d2<d) { d=d2; first=i; }
      }
      const slot=first+Number(m[first].value>m[first+1].value);
      const neighbor=slot===first?slot+1:first, total=m[slot].value+m[neighbor].value;
      const x=g.x+160+(k%32)*9,y=g.y+(k*23%88)+offset;
      g.drop(x,y,4);
      assert.deepEqual([m[slot].x,m[slot].y,m[slot].value,m[neighbor].value],[x,y,4,total]);
    }
  }
  burst(0);
  g.pickups(1/60,g.stats());
  burst(110);
  g.motes.splice(23,2);
  g.spawnMassRain({direction:1,side:1,batch:0});
  assert.equal(g.motes.length,260);
  burst(220);
});

test('a lone small mote stays collectible when a dense cluster can supply the slot', () => {
  const g=quietRun();
  g.drop(g.x,g.y,1);
  for (let i=1; i<260; i++) g.drop(g.x-440,g.y,3);
  g.drop(g.x+400,g.y,100);
  g.pickups(1/60,g.stats());
  assert.equal(g.consumed,1);
});

test('salvage respects the mote cap even when a large drop fills the last slot', () => {
  const g = quietRun();
  for (let i = 0; i < 259; i++) g.drop(g.x, g.y, 1);
  g.drop(g.x, g.y, 100);
  g.drop(g.x, g.y, 42);
  assert.equal(g.motes.length, 260);
  assert.equal(g.motes.reduce((sum, m) => sum + m.value, 0), 401);
});

test('projectiles stop at their last reachable point and expired mines cannot detonate', () => {
  const g = quietRun();
  const target = g.spawn('swarmer', g.x + 16, g.y);
  const hp = target.hp;
  const shot = { x: g.x, y: g.y, angle: 0, speed: 420, life: 0.005, damage: hp, pierce: 0 };
  g.shots.push(shot);
  g.zones.push({ kind: 'mine', x: target.x, y: target.y, radius: 70, life: 0.005, arm: 0, damage: hp, color: '#ee99ff' });
  disk.step(g, 1 / 60, g.stats());
  assert.equal(target.hp, hp);
  assert.deepEqual(g.shots, []);
  assert.deepEqual(g.zones, []);
  assert.ok(Math.abs(shot.x - (g.x + 2.1)) < 1e-9);
});

test('field-wide magnet boosts reach far motes but a bounty only pulls nearby salvage', () => {
  for (const source of ['magnetBoostUntil','siphonUntil','salvageUntil']) {
    const g=quietRun('magnetar');
    g.drop(g.x+980,g.y,3);
    const m=g.motes[0], x=m.x;
    m.vx=m.vy=0;
    if (source==='magnetBoostUntil') g.triggerActive();
    else g[source]=9;
    g.step(1/60);
    assert.equal(m.x<x,source!=='salvageUntil',source);
    assert.equal(g.consumed,0);
  }
});

test('white hole repulsion breaks leech contact at the wall and at exact overlap', () => {
  for (const offset of [-20,0]) {
    const g=quietRun('whitehole');
    g.x=g.y=g.coreRadius;
    const e=g.spawn('leech',g.x+offset,g.y);
    e.attached=true;
    g.triggerActive();
    g.step(1/60);
    assert.equal(e.attached,false);
    assert.ok(Math.hypot(e.x-g.x,e.y-g.y)>g.coreRadius+20);
    assert.ok(e.x>=e.r && e.y>=e.r);
  }
});

test('dash travel and the last nova step stop at the telegraphed reach', () => {
  for (const dt of [1/60,.05,.1]) {
    const g=quietRun(), e=g.spawn('charger',g.x-600,g.y), x=e.x;
    const spec=DASH.charger;
    e.dash=spec.duration; e.locked=0;
    while (e.dash>0) g.updateEnemy(e,dt,g.stats());
    assert.ok(Math.abs(e.x-x-spec.speed*spec.duration)<1e-8);
    g.bossWaves.push({ x:g.x-NOVA.reach-NOVA.width-g.coreRadius-2,y:g.y,
      radius:NOVA.reach-1,opening:Math.PI/2,hit:false });
    g.updateBossWaves(dt,g.coreRadius);
    assert.equal(g.hp,g.maxHp);
    assert.equal(g.bossWaves.length,0);
  }
});

test('projectiles hit along their path in both sparse and indexed combat', () => {
  for (const dense of [false,true]) for (const dt of [1/60,.05,.1]) {
    const g=quietRun(), x=620, y=640, speed=420;
    const target=g.spawn('swarmer',x+speed*dt/2,y+8.9);
    const shot={x,y,angle:0,speed,life:1,damage:11,pierce:0};
    g.shots.push(shot);
    if (dense) {
      for (let i=0;i<60;i++) g.spawn('drifter',100,100);
      for (let i=0;i<40;i++) g.shots.push({...shot,x:1100,y:100});
    }
    disk.step(g,dt,g.stats());
    assert.equal(target.dead,true);
    assert.equal(shot.life,0);
  }
  const g=quietRun();
  g.hostile.push({ x:g.x-7, y:g.y+g.coreRadius+2.5, vx:140, vy:0, life:1, damage:10 });
  g.step(.1);
  assert.equal(g.hp,g.maxHp-10);
});

test('piercing follows contact order even when enemies were added in reverse', () => {
  for (const dense of [false,true]) {
    const g=quietRun();
    const foes=[46,29,10].map(dx=>g.spawn('swarmer',620+dx,640));
    const shot={x:620,y:640,angle:0,speed:420,life:1,damage:11,pierce:1};
    g.shots.push(shot);
    if (dense) {
      for (let i=0;i<60;i++) g.spawn('drifter',100,100);
      for (let i=0;i<40;i++) g.shots.push({...shot,x:1100,y:100});
    }
    disk.step(g,.1,g.stats());
    assert.deepEqual(foes.map(e=>e.dead),[false,true,true]);
  }
});

test('mines detect the post-pull position and trigger on bosses without moving them', () => {
  for (const type of ['knight','drifter']) {
    const g=quietRun(), x=type==='knight' ? 640 : 641;
    const enemy=g.spawn(type,x,640);
    const other=g.spawn('drifter',700,640);
    g.zones.push({kind:'mine',x:600,y:640,radius:70,life:1,arm:0,pull:true,damage:5});
    disk.step(g,1/60,g.stats());
    assert.equal(g.zones.length,0);
    assert.equal(enemy.hp,enemy.maxHp-5);
    if (enemy.boss) assert.equal(enemy.x,x);
    assert.ok(other.x<700);
  }
});

test('hostile shots cannot hit beyond their remaining lifetime', () => {
  const g = quietRun(), distance = g.coreRadius + 3 + 5;
  const orb = { x: g.x + distance, y: g.y, vx: -600, vy: 0, life: .003, damage: 99 };
  g.hostile.push(orb);
  g.step(1 / 60);
  assert.equal(g.hp, g.maxHp);
  assert.equal(g.hostile.length, 0);
  assert.ok(Math.abs(orb.x - (g.x + distance - 1.8)) < 1e-9);
});

test('the last finite-mode step cannot take damage after the timer ends', () => {
  for (const mode of ['survival', 'rift']) for (const dt of [1 / 120, 1 / 60, .05, .1]) {
    const g = new Run('singularity', {}, () => .5, mode);
    g.enemies.length = g.weapons.length = 0;
    g.nextElite = g.nextPulse = g.nextFleet = g.nextAnomaly = Infinity;
    g.time = g.mode.duration - .004;
    g.hostile.push({ x: g.x + g.coreRadius + 11, y: g.y, vx: -1000, vy: 0, life: 1, damage: 999 });
    g.step(dt);
    assert.equal(g.hp, g.maxHp);
    assert.equal(g.time, g.mode.duration);
    assert.equal(g.phase, 'won');
  }
});

test('catalog.js, package.json and the index.html cache tags carry the same version', () => {
  const fs=require('node:fs'), path=require('node:path');
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const tags=[...html.matchAll(/\?v=([^"]+)"/g)].map(m => m[1]);
  assert.match(catalog.version,/^\d+\.\d+\.\d+$/);
  assert.equal(require('../package.json').version,catalog.version);
  assert.ok(tags.length >= 8);
  for (const tag of tags) assert.equal(tag,catalog.version);
});
