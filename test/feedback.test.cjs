const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const MAW = require('../engine.js');
const Catalog = require('../catalog.js');
const Disk = require('../disk.js');
const I18n = require('../i18n.js');

const sceneSource = readFileSync(require.resolve('../scene.js'), 'utf8');
const Scene = runInNewContext(sceneSource + '\nSpace.Scene', { MAW, Catalog, I18n });
const AudioEngine = runInNewContext(readFileSync(require.resolve('../music.js'), 'utf8') + '\nAudioKit.Engine');
const dt = 1 / 60;

function quietRun() {
  const run = new MAW.Run('singularity', {}, () => .5);
  run.enemies.length = 0;
  run.weapons.length = 0;
  run.spawnCredit = -10000;
  return run;
}

function makeScene() {
  const scene = Object.create(Scene.prototype);
  scene.resetJuice();
  return scene;
}

function swallow(run, offset = 16) {
  const rock = run.spawn('asteroid', run.x + offset, run.y);
  run.kill(rock, true);
  return rock;
}

test('blink markers follow the actual destination at the walls, in shrinking space and on a queued turn', () => {
  const scene = makeScene(), run = new MAW.Run('wormhole');
  run.enemies.length = 0;
  run.director = () => {};
  const marks = [];
  const c = new Proxy({ translate(x, y) { marks.push([x, y]); } }, {
    get: (obj, key) => obj[key] || (() => {})
  });
  run.time = 579;
  run.x = run.bounds().right - run.coreRadius - 14;
  run.facingX = run.facingY = 1;
  const { x, y } = run;
  scene.skillAim(c, run, run.stats());
  assert.equal(run.x, x);
  assert.ok(run.triggerActive());
  assert.deepEqual(marks, [[run.x - x, run.y - y]]);
  assert.equal(run.x, run.bounds().right - run.coreRadius);
  marks.length = 0;
  scene.skillAim(c, run, run.stats());
  assert.equal(marks.length, 0);
  for (let i = 0; i < 59; i++) run.step(.05);
  const before = run.y;
  assert.equal(run.triggerActive(0, -1), false);
  assert.ok(run.bufferedActive);
  scene.skillAim(c, run, run.stats());
  assert.deepEqual(marks, [[0, -120]]);
  run.step(.05);
  assert.equal(run.y, before - 120);
  assert.equal(run.bufferedActive, null);
  run.time = 600;
  run.x = run.bounds().right - run.coreRadius;
  run.facingY = 0;
  marks.length = 0;
  scene.skillAim(c, run, run.stats());
  assert.equal(marks.length, 0);
  assert.equal(run.triggerActive(), false);
});

test('Pulsar range marks and both beams use the same heading and reach, and hide while recharging', () => {
  const scene = makeScene(), run = new MAW.Run('pulsar');
  const ends = [];
  let a = 0;
  const c = new Proxy({
    rotate(v) { a += v; },
    lineTo(x, y) { if (x > 300 && y === 0) ends.push([Math.round(x * Math.cos(a)), Math.round(x * Math.sin(a))]); }
  }, { get: (obj, key) => obj[key] || (() => {}) });
  run.facingX = 0; run.facingY = -1;
  scene.skillAim(c, run, run.stats());
  assert.deepEqual(ends, [[0, -350], [0, 350]]);
  assert.ok(run.triggerActive());
  const beams = run.effects.filter(f => f.kind === 'lance');
  assert.deepEqual(beams.map(f => [f.x2 - run.x, f.y2 - run.y]), ends);
  scene.skillAim(c, run, run.stats());
  assert.equal(ends.length, 2);
});

test('close Wraith warnings stay above Starburst and visible Volatile blasts with either motion setting', () => {
  const run = quietRun(), ghost = run.spawn('wraith',run.x+48,run.y);
  ghost.phased = true;
  run.fx('starburst',run.x,run.y,{color:'#ffcd65',radius:400,life:.35});
  run.fx('volatileBlast',run.x+40,run.y,{radius:90,life:.35});
  run.fx('volatileBlast',run.x+600,run.y,{radius:90,life:.35});
  for (const reduced of [false,true]) {
    const marks = [], scene = makeScene();
    const c = new Proxy({ arc(x,y,r) {
      if (x === ghost.x && y === ghost.y && r >= ghost.r) marks.push([c.globalCompositeOperation,r]);
    } }, { get: (target,k) => target[k] ?? (() => {}) });
    Object.assign(scene,{ c,canvas:{width:800,height:600},width:800,height:600,scale:1,leadX:0,leadY:0,
      bounds:{},stats:{},budget:{reduced,detail:{}},background(){},enemy(){},player(){},
      drawJuice(){},intake(){},effect(ctx,f){ marks.push(f.kind); } });
    const draw = time => {
      marks.length = 0;
      ghost.phaseLeft = time;
      scene.draw(run,null,false);
      assert.deepEqual(marks.slice(0,2),['starburst','volatileBlast']);
      assert.equal(marks[2]?.[0],'source-over');
      return marks[2][1];
    };
    const early = draw(.54), late = draw(.08);
    if (reduced) assert.equal(early,late);
    else assert.ok(early>late);
    ghost.phaseLeft = .65;
    marks.length = 0;
    scene.draw(run,null,false);
    assert.deepEqual(marks,['starburst','volatileBlast']);
  }
});

test('a charging gunner marks the firing side, including with reduced motion', () => {
  const scene = makeScene(), run = quietRun();
  const e = run.spawn('spitter',run.x - 200,run.y);
  e.shotTimer = .15; e.angle = .45;
  for (const reduced of [true,false]) {
    scene.budget = { reduced };
    const marks = [], ctx = new Proxy({}, { get: (_, key) => (...args) => {
      if (key === 'rotate' || key === 'arc') marks.push([key,...args]);
    }});
    scene.warning(ctx,e,run.stats());
    assert.deepEqual(marks[0], ['rotate', e.angle]);
    assert.ok(marks.some(([key,x]) => key === 'arc' && x > e.r));
  }
});

test('hunter shots keep their own silhouette above the playfield with either motion setting', () => {
  for (const reduced of [true,false]) {
    const run = quietRun(), scene = makeScene(), shots = [];
    run.hostileOrb(run.x + 105,run.y,Math.PI,130,10);
    run.hostileOrb(run.x + 130,run.y,Math.PI,175,18,'fan');
    const c = new Proxy({ drawImage(image) { shots.push(image); } }, { get:(o,k)=>o[k]??(()=>{}) });
    scene.setReducedMotion(reduced);
    Object.assign(scene,{ c,canvas:{width:800,height:500},width:800,height:500,scale:1,
      hostileBolt:{},hunterBolt:{},bounds:{},stats:{},background(){},player(){},drawJuice(){},intake(){} });
    scene.draw(run,null,false);
    assert.equal(shots.length,2);
    assert.equal(shots[0],scene.hostileBolt);
    assert.equal(shots[1],scene.hunterBolt);
  }
});

test('Starburst marks its true radius with a stationary rim even in reduced motion', () => {
  const scene = makeScene(), radius = MAW.STARBURST.radius;
  for (const reduced of [true,false]) {
    scene.budget = { reduced };
    const radii = [], rays = [];
    const c = new Proxy({
      arc(x,y,r) { radii.push(r); },
      lineTo(x,y) { rays.push(Math.hypot(x,y)); },
      fillRect() { assert.fail('no screen flash'); }
    }, { get: (obj, key) => obj[key] ?? (() => {}) });
    scene.effect(c, {kind:'starburst',x:0,y:0,color:'#ffcd65',age:.11,life:.35,radius});
    assert.ok(radii.includes(radius));
    assert.ok([...radii,...rays].every(r => r > 0 && r <= radius));
    if (reduced) assert.deepEqual(rays, []);
    else assert.ok(rays.length >= 8 && rays.length <= 24 && radii.length >= 2);
  }
});

test('nova markers point inside both safe gaps during the warning and the expanding wave', () => {
  const scene = makeScene(), opening = .37;
  for (const [radius, warning] of [[65,true], [36,false], [230,false], [MAW.NOVA.reach,false]]) {
    const marks = [];
    let aim;
    const ctx = new Proxy({}, { get: (_, key) => (...args) => {
      if (key === 'rotate') aim = args[0];
      if ((key === 'moveTo' || key === 'lineTo') && Number.isFinite(aim)) marks.push([aim, ...args]);
      if (key === 'restore') aim = undefined;
    } });
    scene.nova(ctx, 0, 0, radius, opening, warning);
    assert.equal(marks.length, 12);
    for (const [index, [angle, x, y]] of marks.entries()) {
      assert.equal(angle, opening + (index < 6 ? 0 : Math.PI));
      assert.ok(x > 0 && Math.abs(Math.atan2(y, x)) < MAW.NOVA.gap);
    }
  }
});

test('Overrun shows all eight firing lanes at their locked angle before the volley', () => {
  const scene = makeScene();
  const run = new MAW.Run('quasar', {}, () => .5, 'survival', true);
  run.kill(run.spawn('husk', run.x - 110, run.y - 70, true), false);
  const [z] = run.zones;
  const rays = [];
  const ctx = new Proxy({}, { get: (_, name) => (...args) => {
    for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg), name);
    if (name === 'moveTo' && Math.hypot(...args) < 20) rays.push(args);
  } });
  scene.zone(ctx, z, 0);
  run.y += 100;
  for (let i = 0; i < 60; i++) run.step(dt);
  assert.equal(rays.length, 8);
  assert.equal(run.hostile.length, 8);
  for (const [i, [x, y]] of rays.entries()) {
    const {vx, vy} = run.hostile[i];
    assert.ok(Math.abs(x * vy - y * vx) < 1e-8 && x * vx + y * vy > 0);
  }
});

test('equipment glyphs stay distinguishable without relying on color', () => {
  const icon = runInNewContext(sceneSource + '\nSpace.icon', { MAW, Catalog, I18n });
  const shapes = new Map();
  for (const id of [...Object.keys(Catalog.weapons), ...Object.keys(Catalog.passives)]) {
    const drawing = [];
    const ctx = new Proxy({}, { get: (_, name) => (...args) => drawing.push([name, ...args]) });
    icon({ getContext: () => ctx }, id, '#ffffff');
    const key = JSON.stringify(drawing);
    assert.ok(!shapes.has(key), id + ' shares its icon with ' + shapes.get(key));
    shapes.set(key, id);
  }
});

test('devours merge the mass actually awarded and restart the number on the merge boundary', () => {
  const run = quietRun();
  run.passives.efficiency = 2;
  run.siphonUntil = 1;
  const before = run.mass;
  const first = swallow(run);
  const infall = run.effects.find(f => f.kind === 'infall');
  assert.equal(infall.victim, first);
  assert.equal(infall.distance, 16);
  run.time = .18;
  swallow(run);
  assert.equal(run.intakeMass, 24);
  assert.ok(Math.abs(run.intakeGain - (run.mass - before)) < 1e-12);
  assert.equal(run.xp, 24);
  assert.equal(run.intakeAt, .18);
  const scene = makeScene(), popups = [];
  const canvas = { save() {}, restore() {}, strokeText() {}, fillText(...args) { popups.push(args); } };
  scene.intake(canvas, run, 16);
  run.time = .24;
  scene.intake(canvas, run, 16);
  assert.equal(popups[0][0], '+40.3');
  assert.equal(popups[1][0], popups[0][0]);
  assert.ok(popups[1][2] < popups[0][2]);

  const poses = [];
  scene.enemy = (_, enemy, x, y, scale) => poses.push({ enemy, x, y, scale });
  const geometry = { save() {}, restore() {}, beginPath() {}, arc() {}, stroke() {} };
  scene.infall(geometry, infall, run, 16);
  infall.age = infall.life * .65;
  scene.infall(geometry, infall, run, 16);
  assert.equal(poses[0].enemy, first);
  assert.ok(poses[1].scale < poses[0].scale && poses[1].y !== poses[0].y);
  assert.ok(Math.hypot(poses[1].x - run.x, poses[1].y - run.y) < infall.distance);

  run.time = run.intakeUntil;
  swallow(run);
  assert.equal(run.intakeMass, 12);
  assert.ok(Math.abs(run.intakeGain - 20.16) < 1e-12);
});

test('chain warning follows the existing expiry, and the collapse presents a single impact', () => {
  const run = quietRun(), scene = makeScene();
  swallow(run);
  run.time = run.chainUntil - .81;
  assert.equal(run.chainExpiring, false);
  run.time = run.chainUntil - .79;
  assert.equal(run.chainExpiring, true);
  swallow(run);
  assert.equal(run.chainExpiring, false);
  for (let i = 0; i < MAW.CHAIN.goal - 2; i++) swallow(run);
  assert.ok(run.collapse);
  assert.equal(scene.sync(run, dt).collapseBoom, false);
  assert.ok(scene.swallowPulse > 0 && scene.collapseFlash > 0);
  for (let i = 0; i < 28; i++) run.step(dt);
  assert.ok(run.collapse.fired);
  assert.equal(scene.sync(run, dt).collapseBoom, true);
  assert.equal(scene.sync(run, dt).collapseBoom, false);
  assert.ok(run.shake > 0 && scene.particles.count > 0);

  const expired = quietRun();
  swallow(expired);
  expired.time = expired.chainUntil;
  expired.updateCollapse(dt, expired.stats());
  assert.equal(expired.chain, 0);
  assert.equal(expired.chainExpiring, false);
});

test('scaled hit feedback records accepted damage, distinguishes contact, and flags low hull', () => {
  const run = quietRun(), scene = makeScene();
  run.hurt(4);
  scene.sync(run, 0);
  const light = run.damageFx.strength, lightKick = Math.hypot(scene.kickX, scene.kickY);
  assert.equal(run.damageFx.contact, false);
  assert.equal(run.damageFx.directed, false);
  assert.equal(run.hp, 96);
  run.time += .1;
  run.hurt(35);
  assert.equal(run.damageFx.time, 0);
  assert.equal(run.hp, 96);

  run.time = 1; run.invulnerable = 0; run.hp = 48;
  const ship = run.spawn('husk', run.x, run.y - 12);
  run.hurt(24, 0, 0, ship);
  scene.stepFx(.7, null);
  scene.sync(run, 0);
  assert.ok(run.damageFx.strength > light);
  assert.ok(Math.hypot(scene.kickX, scene.kickY) > lightKick);
  assert.equal(run.damageFx.contact, true);
  assert.equal(run.damageFx.directed, true);
  assert.equal(run.damageFx.angle, -Math.PI / 2);
  assert.equal(run.hp, 24);
  assert.equal(run.lowHull, true);
  run.hp = 30;
  assert.equal(run.lowHull, false);
});

test('ranged hits indicate where the attack came from, including waves and explosions', () => {
  const scene = makeScene(), run = quietRun();
  run.hostileOrb(run.x + 19, run.y, Math.PI, 130, 10);
  run.step(dt);
  assert.equal(run.damageFx.directed, true);
  assert.equal(run.damageFx.contact, false);
  assert.ok(Math.abs(run.damageFx.angle) < 1e-6);
  scene.sync(run, 0);
  assert.ok(scene.kickX < 0 && Math.abs(scene.kickY) < 1e-6);
  const nova = quietRun();
  nova.bossWaves.push({ x: nova.x, y: nova.y - 60, radius: 59, opening: 0 });
  nova.step(dt);
  assert.equal(nova.damageFx.directed, true);
  assert.equal(nova.damageFx.angle, -Math.PI / 2);
  const blast = quietRun();
  blast.volatileFuses.push({ x: blast.x, y: blast.y + 25, until: 0 });
  blast.step(dt);
  assert.equal(blast.damageFx.directed, true);
  assert.equal(blast.damageFx.angle, Math.PI / 2);
});

test('recharge sounds once per cooldown and stays quiet for the opening and queued casts', () => {
  const run = quietRun();
  run.step(dt);
  assert.ok(!run.sounds.includes('ready'));
  run.triggerActive();
  run.time = run.activeReady - .02;
  for (let i = 0; i < 30; i++) run.step(dt);
  assert.equal(run.sounds.filter(id => id === 'ready').length, 1);
  run.triggerActive();
  run.time = run.activeReady - .02;
  run.triggerActive(); run.sounds.length = 0;
  run.step(dt); run.step(dt);
  assert.ok(run.sounds.includes('active'));
  assert.ok(!run.sounds.includes('ready'));
});

test('fleet and boss warnings reach the banner and audio queue during a crowded frame in both languages', () => {
  const previous = I18n.getLang();
  try {
    for (const lang of ['zh', 'en']) {
      I18n.setLang(lang);
      for (const [mark, title, cue] of [
        [45, 'bannerSwarmTitle', 'warning'], [165, 'bannerPincerTitle', 'warning'],
        [180, 'bannerFleetTitle', 'warning'], [270, 'bossKnight', 'boss']
      ]) {
        const run = quietRun();
        run.time = mark - .01;
        if (mark > 165) run.nextPulse = mark + 10;
        for (let i = 0; i < 24; i++) run.signal('spark');
        run.step(.02);
        const alert = run.visibleBanner;
        assert.equal(alert.title, I18n.t(title));
        assert.equal(alert.warning, cue === 'boss' ? 'boss' : 'fleet');
        assert.ok(run.sounds.includes(cue));
        assert.equal(run.sounds.length, 24);
        run.time += 1;
        run.announce(I18n.t('bannerOuterTitle'));
        assert.equal(run.visibleBanner, alert);
        if (cue === 'boss') {
          run.kill(run.enemies.find(e => e.boss), false);
          assert.equal(run.visibleBanner.title, I18n.t('bannerBossDownTitle'));
        } else {
          run.time = alert.until;
          assert.equal(run.visibleBanner.title, I18n.t('bannerOuterTitle'));
        }
      }
    }
  } finally {
    I18n.setLang(previous);
  }
});

test('death debris scales with the victim and major deaths keep their cue in a crowd', () => {
  const counts = [];
  for (const [type, elite] of [['swarmer', false], ['husk', false], ['husk', true], ['knight', false]]) {
    const run = quietRun(), scene = makeScene();
    run.kill(run.spawn(type, run.x + 90, run.y, elite), false);
    scene.sync(run, 0);
    counts.push(scene.particles.count);
    assert.equal(scene.flares.count > 0, elite || type === 'knight');
    scene.sync(run, 0);
    assert.equal(scene.particles.count, counts.at(-1));
  }
  assert.ok(counts.every((n, i) => i === 0 || n > counts[i - 1]));

  const run = quietRun();
  for (let i = 0; i < 50; i++) run.kill(run.spawn('swarmer', run.x + 70, run.y), false);
  assert.equal(run.effectCounts.burst, 32);
  const boss = run.spawn('knight', run.x + 70, run.y);
  run.kill(boss, false);
  assert.ok(run.effects.some(f => f.kind === 'burst' && f.victim === boss));
  for (let i = 0; i < 9; i++) run.step(.09);
  assert.equal(run.effectCounts.burst, 0);
});

test('cosmetic budgets adapt to frame pressure and reuse storage while preserving important effects', () => {
  const scene = makeScene(), run = quietRun();
  const pool = scene.particles.items;
  for (let i = 0; i < 40; i++) scene.spawnShards(0, 0, 30, '#fff', 12, undefined, true);
  assert.equal(scene.particles.count, 224);
  for (let i = 0; i < 6; i++) scene.sampleFrame(5, 112);
  assert.equal(scene.budget.level, 1);
  assert.equal(scene.particles.count, 112);
  for (let i = 0; i < 6; i++) scene.sampleFrame(5, 26);
  assert.equal(scene.budget.level, 0);
  assert.equal(scene.particles.count, 48);
  assert.equal(scene.particles.items, pool);
  for (let i = 0; i < 119; i++) scene.sampleFrame(5, 1000 / 60);
  assert.equal(scene.budget.level, 0);
  scene.sampleFrame(5, 1000 / 60);
  assert.equal(scene.budget.level, 1);
  scene.setReducedMotion(true);
  assert.equal(scene.particles.count, 20);
  assert.equal(scene.budget.detail.flares, 0);
  for (let i = 0; i < 150; i++) scene.sampleFrame(5, 1000 / 60);
  assert.equal(scene.budget.level, 1);

  const enemy = run.spawn('husk', run.x + 80, run.y);
  run.hit(enemy, 5);
  assert.equal(scene.sync(run, dt).hits, 1);
  assert.equal(scene.sync(run, dt).hits, 0);
  assert.ok(enemy.flash > 0);
  assert.equal(enemy.hp, enemy.maxHp - 5);
});

test('camera follow depends on elapsed time and stays centered in reduced motion', () => {
  const run = quietRun(), a = makeScene(), b = makeScene();
  run.vx = 145;
  for (let i = 0; i < 6; i++) a.sync(run, 1/60);
  for (let i = 0; i < 12; i++) b.sync(run, 1/120);
  assert.ok(a.leadX > 0);
  assert.ok(Math.abs(a.leadX - b.leadX) < 1e-8);
  const lead = a.leadX;
  run.vx = 0;
  a.sync(run, .14);
  assert.ok(Math.abs(a.leadX) < .21 * lead, 'a stopped pilot recenters despite the remembered heading');
  run.vx = -190;
  a.sync(run, .2);
  assert.ok(a.leadX < 0 && a.leadX >= -19);
  b.setReducedMotion(true);
  b.sync(run, 1/60);
  assert.equal(b.leadX, 0);
});

test('the strongest impact drives one directional hit, with bounded shake and reduced motion', () => {
  const run = quietRun(), scene = makeScene();
  const left = run.spawn('anchor', run.x - 160, run.y);
  const right = run.spawn('anchor', run.x + 160, run.y);
  run.hit(right, 6);
  run.hit(left, 32);
  run.hit(right, 12);
  const hit = scene.sync(run, dt);
  assert.equal(hit.hits, 3);
  assert.equal(hit.maxDmg, 32);
  assert.ok(hit.pan < 0 && scene.kickX > 0);
  assert.equal(scene.flares.count, 1);
  assert.equal(scene.flares.items[0].x, left.x + left.r);
  const kick = scene.kickX;
  run.hit(left, 32);
  scene.sync(run, dt);
  assert.ok(scene.kickX < kick);
  assert.equal(scene.sync(run, dt).pan, 0);

  scene.resetJuice();
  scene.setReducedMotion(true);
  run.hit(right, 32);
  assert.ok(scene.sync(run, dt).pan > 0);
  assert.equal(scene.kickX, 0);
  assert.equal(scene.particles.count + scene.flares.count, 0);
});

test('delayed arc impacts wait for the bolt and keep the last hop direction on a kill', () => {
  const run = quietRun(), scene = makeScene();
  const enemy = run.spawn('drifter', run.x + 80, run.y);
  run.arcHit(enemy.x, enemy.y - 50, enemy, enemy.hp, '#fff', 2);
  const burst = run.effects.find(f => f.kind === 'burst');
  assert.equal(burst.angle, Math.PI / 2);
  scene.sync(run, dt);
  assert.equal(scene.particles.count, 0);
  burst.age = 0;
  scene.sync(run, dt);
  assert.ok(scene.particles.count > 0 && scene.flares.count === 1);
  assert.ok(scene.particles.items.slice(0, scene.particles.count).every(p => p.vy > 0));
  scene.sync(run, dt);
  assert.equal(scene.flares.count, 1);
});

test('manual effects quality uses the adaptive caps and still honors reduced motion', () => {
  const scene = makeScene();
  for (let i = 0; i < 40; i++) scene.spawnShards(0, 0, 30, '#fff', 12, undefined, true);
  scene.setPresentation('medium', false);
  assert.equal(scene.particles.count, 112);
  assert.equal(scene.damageNumbers, false);
  for (let i = 0; i < 30; i++) scene.sampleFrame(60, 60);
  assert.equal(scene.budget.detail.particles, 112);
  scene.setPresentation('low', true);
  assert.equal(scene.particles.count, 48);
  scene.setPresentation('high', true);
  assert.equal(scene.budget.detail.particles, 224);
  scene.setReducedMotion(true);
  assert.equal(scene.budget.detail.particles, 20);
  scene.setReducedMotion(false);
  scene.setPresentation('auto', true);
  for (let i = 0; i < 12; i++) scene.sampleFrame(60, 60);
  assert.equal(scene.budget.detail.particles, 48);
});

function audioTargets() {
  const audio = new AudioEngine();
  const sfx = [], music = [], filter = [], musicRamps = [], hum = [], pitch = [];
  const param = (targets, ramps) => ({ setTargetAtTime(value, time, ramp) {
    targets.push(value);
    if (ramps) ramps.push(ramp);
  } });
  audio.ac = { currentTime: 1 };
  audio.sfxBus = { gain: param(sfx) };
  audio.musicMaster = { gain: param(music, musicRamps) };
  audio.musicFilter = { frequency: param(filter) };
  audio.droneGain = { gain: param(hum) };
  audio.droneOscs = [{ frequency: param(pitch) }, { frequency: param(pitch) }];
  audio.applyBusTargets();
  return { audio, sfx, music, filter, musicRamps, hum, pitch };
}

test('audio mute targets silence at every slider position and unmutes to the chosen volume', () => {
  const { audio, sfx, music } = audioTargets();
  audio.setMuted(true, true);
  audio.setVolumes(.25, .5);
  assert.equal(sfx.at(-1), 0);
  assert.equal(music.at(-1), 0);
  audio.setMuted(false, false);
  assert.equal(sfx.at(-1), .42 * .25);
  assert.equal(music.at(-1), .23 * .5);
  audio.setVolumes(-12, Infinity);
  assert.equal(sfx.at(-1), 0);
  assert.equal(music.at(-1), .23);
});

test('routine HUD music updates automate only the audio parameters that change', () => {
  const { audio, sfx, music, filter } = audioTargets();
  for (let i = 0; i < 10; i++) audio.setMusicState('combat', i / 10);
  assert.deepEqual(sfx, [.42]);
  assert.deepEqual(music, [.23, .26]);
  assert.equal(filter.length, 11);
  audio.setMusicState('combat', .9);
  assert.equal(filter.length, 11);
});

test('independent audio controls and a steady hum avoid redundant gain automation', () => {
  const { audio, sfx, music, musicRamps, hum, pitch } = audioTargets();
  audio.setVolumes(1, .5);
  audio.setVolumes(1, 0);
  audio.setMuted(false, true);
  audio.setMuted(false, true);
  assert.deepEqual(sfx, [.42]);
  assert.deepEqual(music, [.23, .115, 0, 0]);
  assert.deepEqual(musicRamps.slice(-2), [.28, .14]);

  audio.setHum(true, 150);
  audio.setHum(true, 150);
  audio.setHum(true, 200);
  audio.setHum(false);
  audio.setHum(false);
  assert.deepEqual(hum, [.045, 0]);
  assert.deepEqual(pitch, [150, 200].flatMap(mass => [55, 82.5].map(hz => hz * (1 - mass / 6000))));
});

test('the score follows hot waves and boss tempo, keeps the beat through pause and recovers from collapse', () => {
  const { audio, music, filter } = audioTargets();
  audio.setMusicState('combat', 0);
  assert.equal(audio.currentBpm(), 130);
  audio.setMusicState('combat', 1, { surge: true });
  assert.equal(audio.currentBpm(), 144);
  const gain = music.at(-1), cutoff = filter.at(-1);
  audio.setCollapseDuck(true);
  assert.ok(music.at(-1) < gain && filter.at(-1) < cutoff);
  audio.musicFilter.frequency.cancelScheduledValues = () => {};
  audio.musicFilter.frequency.setValueAtTime = value => filter.push(value);
  audio.setCollapseDuck(false);
  audio.triggerCollapseDrop();
  assert.equal(music.at(-1), gain);
  assert.deepEqual(filter.slice(-2), [8400, cutoff]);
  audio.setMusicState('boss', 1);
  assert.equal(audio.currentBpm(), 148);
  audio.stepIndex = 77;
  audio.setMusicState('muffled');
  assert.equal(audio.currentBpm(), 148);
  audio.setMusicState('boss');
  assert.equal(audio.stepIndex, 77);
  audio.setMusicState('combat');
  assert.equal(audio.stepIndex, 0);
});

test('boss finales answer the riff and add drum fills without changing tempo or playing over pause', () => {
  const audio = new AudioEngine(), notes = [], drums = [];
  for (const kind of ['PadChord','Lead','Hat','Kick','Crash','SubDrop','BrassFifth','Snare','BassPulse']) audio['play' + kind] = () => {};
  audio.triggerSidechain = () => {};
  audio.playArpPluck = (freq, t, dur, vol, pan) => notes.push({ freq, pan });
  audio.playTom = (t, freq) => drums.push(freq);
  const phrase = () => {
    notes.length = drums.length = 0;
    for (let i = 0; i < 64; i++) audio.scheduleStep(i, i / 10, .1);
  };
  audio.setMusicState('boss', 1, { finalPhase: false });
  phrase();
  const baseline = notes.length;
  assert.equal(drums.length, 0);
  audio.setMusicState('boss', 1, { finalPhase: true });
  phrase();
  assert.equal(audio.currentBpm(), 148);
  assert.deepEqual(drums, [250, 190, 145]);
  assert.ok(notes.length > baseline);
  audio.setMusicState('muffled');
  phrase();
  assert.equal(drums.length, 0);
  assert.equal(notes.length, baseline);
});

test('a full sound queue preserves active, level and victory cues during mass devours', () => {
  const run = quietRun();
  run.time = 3;
  for (let i = 0; i < 50; i++) run.spawn('swarmer', run.x + 60, run.y);
  run.triggerActive();
  run.checkDraft();
  assert.equal(run.kills, 50);
  assert.equal(run.phase, 'draft');
  for (const id of ['ready', 'warp', 'win']) run.signal(id);
  for (const id of ['inversion', 'active', 'level', 'ready', 'warp', 'win']) assert.ok(run.sounds.includes(id), id);
  assert.ok(run.sounds.length <= 24);
});

test('resuming keeps an already queued beat and recovers a stale audio clock', async () => {
  const audio = new AudioEngine();
  audio.ac = { currentTime: 1, suspend: async () => {}, resume: async () => {} };
  audio.stepIndex = 72;
  audio.nextStepTime = 1.19;
  audio.setSuspended(true);
  audio.setSuspended(false);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(audio.nextStepTime, 1.19);
  assert.equal(audio.stepIndex, 72);
  audio.ac.currentTime = 5;
  audio.setSuspended(false);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(audio.nextStepTime >= 5);
});

test('a slow frame skips missed beats instead of playing them all at once', () => {
  let tick;
  const Engine = runInNewContext(readFileSync(require.resolve('../music.js'), 'utf8') + '\nAudioKit.Engine',
    { window: { setInterval(callback) { tick = callback; return 1; } } });
  const audio = new Engine(), notes = [];
  audio.ac = { state: 'running', currentTime: 1.28 };
  audio.mode = audio.lastActiveMode = 'boss';
  audio.nextStepTime = 1;
  audio.scheduleStep = (step, time) => notes.push([step, time]);
  audio.startScheduler();
  tick();
  assert.ok(notes.length > 0 && notes.every(([, time]) => time >= audio.ac.currentTime));
  assert.equal(notes[0][0], 3);
  assert.ok(Math.abs(notes[0][1] - (1 + 3 * 60 / 148 / 4)) < 1e-9);
});

test('active cues have a distinct attack per core and respect the effects mute switch', () => {
  const audio = new AudioEngine(), tones = [], attacks = new Set();
  audio.ac = { currentTime: 0 };
  audio.tone = (...args) => tones.push(args);
  audio.noiseBurst = () => {};
  for (const core of Object.keys(Catalog.cores)) {
    tones.length = 0;
    audio.sfx(core === 'wormhole' ? 'warp' : 'active', { core });
    assert.ok(tones.length >= 2);
    attacks.add(tones[0].join('/'));
  }
  assert.equal(attacks.size, 8);
  tones.length = 0;
  audio.sfx('ready');
  assert.equal(tones.length, 2);
  audio.sfxMuted = true;
  audio.sfx('ready'); audio.sfx('active', { core: 'binary' });
  assert.equal(tones.length, 2);
});

test('gates play a rising three-note sequence and the new combat cues respect mute', () => {
  const audio = new AudioEngine(), pitches = [];
  audio.ac = { currentTime: 0 };
  audio.tone = freq => pitches.push(freq);
  audio.noiseBurst = () => {};
  const notes = [1, 2, 3].map(step => {
    pitches.length = 0;
    audio.sfx('gate', { step });
    return pitches[0];
  });
  assert.ok(notes[0] < notes[1] && notes[1] < notes[2]);
  for (const cue of ['mutation', 'echo', 'shield', 'gate', 'evade', 'starburst']) {
    pitches.length = 0;
    audio.sfxMuted = false;
    audio.sfx(cue, { step: 1 });
    assert.ok(pitches.length && pitches.every(Number.isFinite));
    audio.sfxMuted = true;
    pitches.length = 0;
    audio.sfx(cue, { step: 1 });
    assert.equal(pitches.length, 0);
  }
});

test('a charged chain answers the last beat with ascending stereo notes', () => {
  const audio = new AudioEngine(), notes = [];
  for (const kind of ['Lead','Hat','Kick','Snare','BassPulse']) audio['play' + kind] = () => {};
  audio.playArpPluck = (freq, t, dur, vol, pan) => notes.push({ freq, pan });
  audio.setMusicState('combat', .5, { chain: .8 });
  for (let i = 12; i < 16; i++) audio.scheduleStep(i, i / 10, .1);
  assert.equal(notes.length, 4);
  for (let i = 1; i < 4; i++) {
    assert.ok(notes[i].freq > notes[i - 1].freq);
    assert.ok(notes[i].pan > notes[i - 1].pan);
  }
});

test('Volatile warns at the actual blast radius with reduced motion and shares the particle pool', () => {
  const run = quietRun(), scene = makeScene();
  for (let i = 0; i < 30; i++) run.hit(run.spawn('volatile', run.x + 100, run.y), 26);
  const fuse = run.volatileFuses[0], radii = [];
  const canvas = {
    save() {}, restore() {}, setLineDash() {}, beginPath() {}, fill() {}, stroke() {},
    arc(x, y, radius) { radii.push(radius); }
  };
  scene.volatileWarning(canvas, fuse, .3);
  assert.deepEqual(radii, [90, 49, 3.5]);
  radii.length = 0;
  scene.setReducedMotion(true);
  scene.volatileWarning(canvas, fuse, .3);
  assert.deepEqual(radii, [90, 3.5]);

  run.time = fuse.until;
  run.updateVolatileFuses();
  const pool = scene.particles.items;
  scene.sync(run, 0);
  assert.equal(run.effects.filter(f => f.kind === 'volatileBlast' && f.presented).length, 30);
  assert.equal(scene.particles.items, pool);
  assert.ok(scene.particles.count > 0 && scene.particles.count <= 20);
  assert.equal(scene.flares.count, 0);
});

test('meteor damage uses the marked radius and hostile warnings stay above friendly comets and skills', () => {
  for (const reduced of [false,true]) {
    const run = quietRun(), scene = makeScene(), order = [], radii = [];
    const meteor = { kind:'meteor', x:run.x+12, y:run.y-6, radius:37, life:.61, color:'#ff7a65' };
    const comet = { ...meteor, kind:'comet', radius:90, color:'#ffab72' };
    run.zones.push(meteor,comet);
    run.fx('starburst',run.x,run.y,{ color:'#ffcd65',radius:400,life:.32 });
    const ctx = new Proxy({
      globalCompositeOperation:'source-over',
      arc(x,y,r) { radii.push(r); },
      drawImage() { order.push('sprite'); }
    }, { get:(o,k)=>o[k]??(()=>{}) });
    scene.setReducedMotion(reduced);
    Object.assign(scene,{ c:ctx,canvas:{width:800,height:500},width:800,height:500,
      scale:1, bounds:{},stats:{},background(){},player(){order.push('player');},
      drawJuice(){},intake(){},effect(c,f){order.push(f.kind);},
      zone(c,z,t){
        order.push(z.kind);
        assert.equal(c.globalCompositeOperation,'source-over');
        Scene.prototype.zone.call(this,c,z,t);
      }
    });
    scene.draw(run,null,false);
    assert.deepEqual(order,['comet','player','starburst','meteor']);
    assert.ok(radii.includes(37) && radii.includes(90));
    assert.equal(radii.some(r=>Math.abs(r-(9+28*meteor.life/1.2))<1e-8), !reduced);
  }
  for (const offset of [36.99,37,37.01]) {
    const run = quietRun(), scene = makeScene(), hp = run.hp;
    run.invulnerable=0;
    run.zones.push({ kind:'meteor', x:run.x+offset, y:run.y, radius:37, life:dt, color:'#ff7a65' });
    run.step(dt);
    assert.equal(hp-run.hp,offset<37?15:0);
    assert.equal(run.effects.filter(f=>f.kind==='strike').length,1);
    scene.sync(run,dt);
    const count = scene.flares.count;
    assert.ok(count>0);
    scene.sync(run,0);
    assert.equal(scene.flares.count,count);
  }
});

test('damage text cannot cover another hit at the same spot or appear when numbers are switched off', () => {
  const run = quietRun(), scene = makeScene(), shown = [];
  for (const [i,x] of [0,2,3,150].entries()) {
    run.fx('label',run.x+x,run.y,{text:String(i),life:.25},'hitLabel');
  }
  run.fx('lance',run.x,run.y,{ x2:run.x+100,y2:run.y,life:.2 });
  Object.assign(scene,{ c:new Proxy({},{get:()=>()=>{}}),canvas:{width:800,height:500},width:800,height:500,
    scale:1,bounds:{},stats:{},background(){},player(){},drawJuice(){},intake(){},
    effect(c,f){shown.push(f.text??f.kind);} });
  scene.draw(run,null,false);
  assert.deepEqual(shown,['lance','0','3']);
  assert.equal(scene.hitLabels.length,0);
  shown.length=0; scene.damageNumbers=false; scene.draw(run,null,false);
  assert.deepEqual(shown,['lance']);
});

test('a chain of 60 resolved blasts keeps every radius in at most eight strokes',()=>{
  for (const reduced of [false,true]) {
    const scene=makeScene(),r=quietRun();
    let strokes=0;
    const outside=[],inside=[];
    scene.setReducedMotion(reduced);
    for(let i=0;i<60;i++)r.fx('volatileBlast',r.x+i,r.y,{age:i/60,life:1,radius:90,color:'#ff6585'});
    const c=new Proxy({stroke(){strokes++;},arc(x,y,rad){(rad===90?outside:inside).push(x);}},
      {get:(target,key)=>target[key] ?? (()=>{})});
    Object.assign(scene,{c,canvas:{width:800,height:500},width:800,height:500,scale:1,bounds:{},stats:{},
      background(){},player(){},drawJuice(){},intake(){}});
    scene.draw(r,null,false);
    assert.equal(outside.length,60);
    assert.equal(new Set(outside).size,60);
    assert.equal(inside.length,reduced?0:60);
    assert.ok(strokes<=8);
    assert.equal(scene.fadingBlasts.flat().length,0);
  }
});

test('crowded blast fields batch the timers and reuse fixed rims without losing danger markers',()=>{
  const scene=makeScene(), r=MAW.VOLATILE.radius, fuses=[];
  for (let i=0;i<80;i++) fuses.push({ x:20*i,y:i%2?50:100,until:i<40?.5:.8 });
  const original=scene.blastRim.bind(scene);
  let computations=0,paints=0;
  scene.blastRim=(...args)=>{computations++;return original(...args);};
  const arcs=[];
  const c={save(){},restore(){},moveTo(){},beginPath(){},setLineDash(){},
    stroke(){paints++;},fill(){paints++;},arc(...args){arcs.push(args);}};
  scene.volatileField(c,fuses,.38);
  assert.ok(paints<=8,'timer paints should not multiply by the number of fuses');
  assert.equal(arcs.filter(a=>a[2]===2.8).length,80);
  assert.equal(arcs.filter(a=>a[2]===r && a[3]===0 && a[4]===Math.PI*2).length,80);
  const timers=arcs.filter(a=>a[3]===-Math.PI/2);
  assert.equal(timers.length,80);
  assert.equal(new Set(timers.map(a=>a[4])).size,2);
  const last=computations;
  arcs.length=0;
  scene.volatileField(c,fuses,.4);
  assert.equal(computations,last,'advancing clocks should not solve circle intersections again');
  assert.notEqual(arcs.find(a=>a[3]===-Math.PI/2)[4],timers[0][4]);
  fuses[3]={x:200,y:250,until:.5};
  scene.volatileField(c,fuses,.42);
  assert.ok(computations>last,'a changed field must invalidate its edges');
  scene.setReducedMotion(true);
  arcs.length=0; scene.volatileField(c,fuses,.44);
  assert.equal(arcs.filter(a=>a[2]===8 && a[3]===-Math.PI/2).length,80);
});

test('a screen full of shredded ships uses one pair of trails per color on Canvas',()=>{
  const scene=makeScene(),run=quietRun(),colors=new Set();
  let drawn=0,strokes=0,lines=0;
  for (let i=0;i<120;i++) {
    const e=run.spawn(i%3?'swarmer':'drifter',run.x+i,run.y);
    e.trailCount=7;e.trailHead=14;e.trail=new Float32Array(16);colors.add(e.color);
  }
  const c=new Proxy({lineTo(){lines++;},stroke(){strokes++;}}, {get:(o,key)=>o[key]||(()=>{})});
  Object.assign(scene,{c,canvas:{width:800,height:500},width:800,height:500,scale:1,bounds:{},stats:{},
    background(){},vectorEnemy(){drawn++;},sprites:{},player(){},drawJuice(){},intake(){}});
  scene.draw(run,null,false);
  assert.equal(drawn,120);
  assert.equal(lines,7*120);
  assert.ok(strokes<=2*colors.size);
  scene.setReducedMotion(true);
  strokes=lines=0;
  scene.draw(run,null,false);
  assert.equal(lines,0);
  assert.equal(drawn,240);
});

test('only simultaneous blast circles share a rim, including coincident and tangent charges', () => {
  const scene = makeScene(), radius = MAW.VOLATILE.radius;
  const fuses = [ { x:0, y:0, until:1 }, { x:radius, y:0, until:1 } ];
  const tau = Math.PI * 2;
  const length = arcs => arcs.reduce((n, a, i) => n + (i % 2 ? a : -a), 0);
  for (let i = 0; i < 2; i++) {
    assert.ok(Math.abs(length(scene.blastRim(fuses, i)) - tau * 2/3) < 1e-9);
  }
  fuses[1].x = 0;
  assert.equal(length(scene.blastRim(fuses, 0)), tau);
  assert.equal(length(scene.blastRim(fuses, 1)), 0);
  fuses[1].x = radius * 2;
  assert.equal(length(scene.blastRim(fuses, 0)), tau);
  fuses[1].x = radius;
  fuses[1].until += dt;
  assert.equal(length(scene.blastRim(fuses, 0)), tau);

  // Check every surviving angular segment against a direct circle test.
  for (let i = 0; i < 24; i++) {
    const a = i * 2.39996, d = radius * (.72 + (i % 6) * .43);
    fuses.push({ x:d*Math.cos(a), y:d*Math.sin(a), until:1 });
  }
  for (let i = 0; i < fuses.length; i++) {
    const arcs = scene.blastRim(fuses, i), f = fuses[i];
    for (let k = 0; k < 144; k++) {
      const a = tau * (k + .4) / 144;
      const x = f.x + radius * Math.cos(a), y = f.y + radius * Math.sin(a);
      const visible = !fuses.some(g => g !== f && g.until === f.until && Math.hypot(x-g.x, y-g.y) < radius);
      assert.equal(arcs.some((start,j) => !(j%2) && start <= a && arcs[j+1] >= a), visible);
    }
  }
});

test('the render pose predicts a fraction of a step without mutating gameplay, including at the rim', () => {
  const run = quietRun(), scene = makeScene(), stats = run.stats(), bounds = run.bounds();
  const before = [run.x, run.y, run.facingX, run.facingY, run.time, run.angle, run.outerAngle];
  const pose = scene.project(run, bounds, stats, .007, { x:1, y:-1 });
  assert.ok(Math.abs(pose.x - run.x - stats.speed * .007 / Math.SQRT2) < 1e-9);
  assert.ok(Math.abs(pose.y - run.y + stats.speed * .007 / Math.SQRT2) < 1e-9);
  assert.deepEqual([run.x, run.y, run.facingX, run.facingY, run.time, run.angle, run.outerAngle], before);
  run.step(.007,1,-1);
  for (const k of ['x','y','angle','outerAngle','facingX','facingY']) assert.ok(Math.abs(pose[k]-run[k])<1e-9,k);
  assert.equal(pose.visualTime, run.time);
  run.x = bounds.right - stats.core;
  assert.equal(scene.project(run,bounds,stats,.014,{x:1,y:0}),pose);
  assert.equal(pose.x, run.x);
  const next = quietRun();
  assert.notEqual(scene.project(next,next.bounds(),next.stats(),.005,null),pose);
});

test('motion wakes wrap in place, cut on jumps or interruptions, and stay off in reduced motion', () => {
  const run = quietRun(), scene = makeScene(), storage = scene.wake;
  for (let i = 0; i < 50; i++) {
    run.time += dt * 2;
    run.x += 5;
    scene.sync(run,dt * 2);
  }
  assert.equal(scene.wake, storage);
  assert.equal(scene.wakeSize, storage.length / 3);
  run.x -= 120;
  scene.sync(run,0);
  assert.equal(scene.wakeSize,1);
  run.time += .04; scene.sync(run,.04);
  assert.equal(scene.wakeSize,2);
  run.time += 1; scene.sync(run,dt);
  assert.equal(scene.wakeSize,1);
  scene.setReducedMotion(true);
  run.time += .05; scene.sync(run,.05);
  assert.equal(scene.wakeSize,0);
  scene.drawWake({}, run, 20);
});

test('recoil spring returns to rest consistently at 30 Hz and 165 Hz', () => {
  function simulate(hz, seconds) {
    const scene = makeScene();
    scene.kickCamera(4,-3,12);
    for (let i = 0; i < Math.round(hz*seconds); i++) scene.stepFx(1/hz, null);
    return scene;
  }
  const a = simulate(30,.2), b = simulate(165,.2);
  for (const key of ['kickX','kickY','kickVX','kickVY']) assert.ok(Math.abs(a[key]-b[key])<1e-10,key);
  assert.ok(Math.hypot(a.kickX, a.kickY) < 1);
  const settled = simulate(60,1);
  assert.ok(Math.hypot(settled.kickX,settled.kickY)<.00001);
});

test('impact pooling keeps four strongest distinct surfaces and consumes the frame once', () => {
  const run = quietRun(), scene = makeScene(), batch = run.impacts;
  const cells = new Set(batch.points);
  const targets = [0,1,2,3,4,5].map(i => run.spawn(i===3?'husk':'drifter',run.x+90+i*15,run.y));
  for (const target of targets) target.hp = 1000;
  [22,17,53,14,39,19].forEach((damage,i)=>run.hit(targets[i],damage,false,0));
  run.hit(targets[3],67,false,Math.PI/2);
  run.hit(targets[3],8,false,0);
  run.hit(targets[2],61,false,0);
  assert.equal(batch.hits,9);
  assert.equal(batch.count,4);
  assert.deepEqual(batch.points.map(p=>p.amount),[67,61,39,22]);
  assert.equal(batch.points[0].y,run.y-targets[3].r);
  assert.equal(batch.points[0].armored,true);
  assert.equal(new Set(batch.points.map(p=>p.id)).size,4);
  const frame = scene.sync(run,dt);
  assert.equal(frame.hits,9);
  assert.equal(frame.maxDmg,67);
  assert.equal(frame.armored,true);
  assert.equal(scene.flares.count,3);
  assert.equal(batch.count,0);
  assert.equal(scene.sync(run,dt).hits,0);
  assert.equal(scene.summary.armored,false);
  assert.ok(batch.points.every(p => cells.has(p)));
});

test('break sounds wait for a delayed kill, never double count and exclude devours', () => {
  const run = quietRun(), scene = makeScene();
  run.kill(run.spawn('drifter',run.x+130,run.y,true),false,.09);
  swallow(run);
  const start = scene.sync(run,dt);
  assert.equal(start.kills,2);
  assert.equal(start.breaks,0);
  assert.equal(start.eliteKill,false);
  for (let i=0;i<5;i++) {
    run.step(dt);
    assert.equal(scene.sync(run,dt).breaks,0);
  }
  run.step(dt);
  assert.equal(scene.sync(run,dt).breaks,1);
  assert.equal(scene.summary.eliteKill,true);
  assert.equal(scene.sync(run,0).breaks,0);
  assert.equal(scene.summary.eliteKill,false);
});

test('directional mounts kick from the launch socket and never flash on a targetless retry', () => {
  for (const id of ['arc','tether','comet','lance']) {
    const run = quietRun(), scene = makeScene();
    run.addWeapon(id,0);
    const w = run.weapons[0], stats = run.stats();
    w.cooldown = 0;
    if (id !== 'lance') {
      Disk.step(run,dt,stats);
      assert.equal(w.fired,0,id);
      scene.sync(run,dt);
      assert.equal(scene.flares.count,0,id);
      w.cooldown=0;
    }
    const target = run.spawn('husk',run.x-35,run.y-85);
    const tx = target.x, ty = target.y;
    Disk.step(run,dt,stats);
    const {x,y,direction} = w.muzzle;
    const a = Catalog.weapons[id].outer ? run.outerAngle : run.angle;
    const expected = id === 'lance' ? a + Math.PI/2 : Math.atan2(ty-y,tx-x);
    assert.ok(Math.abs(direction-expected)<1e-9,id);
    assert.ok(Math.abs(Math.hypot(x-run.x,y-run.y)-stats.core-(Catalog.weapons[id].outer?37:12))<1e-9);
    run.x += 10;
    scene.sync(run,dt);
    const flash = scene.flares.items.find(f => f.nozzle);
    assert.ok(flash,id);
    const tip = id === 'lance' ? 9 : 6;
    assert.ok(Math.abs(flash.x-x-Math.cos(direction)*tip)<1e-9);
    assert.ok(Math.abs(flash.y-y-Math.sin(direction)*tip)<1e-9);
    assert.equal(w.recoil,1);
    scene.sync(run,.2);
    assert.equal(w.recoil,0);
    assert.equal(scene.flares.count,0);
  }
});

test('heavy armor hits can interrupt light impacts and crowd sounds stay bounded and finite', () => {
  const audio = new AudioEngine(), notes = [], bursts = [], pans = [];
  audio.ac = { currentTime:1 };
  audio.hitPan = { pan:{ setTargetAtTime(value){ pans.push(value); } } };
  audio.tone = (...a)=>notes.push(a);
  audio.noiseBurst = (...a)=>bursts.push(a);
  audio.sfx('hit',{dmg:4,pan:-1});
  assert.equal(notes.length,1);
  audio.sfx('hit',{dmg:40,armored:true,pan:1});
  assert.equal(notes.length,4);
  assert.equal(bursts.length,3);
  assert.deepEqual(pans,[-.78,.78]);
  for (let i=0;i<100;i++) audio.sfx('hit',{dmg:i});
  assert.equal(notes.length,4);
  audio.sfx('kill',{count:3.2});
  audio.sfx('kill',{count:100});
  assert.equal(notes.length,7);
  assert.ok(notes.every(n=>n.slice(0,4).every(Number.isFinite)));
  audio.sfxMuted = true;
  audio.ac.currentTime++;
  audio.sfx('hit',{dmg:34});
  audio.sfx('kill',{elite:true});
  assert.equal(notes.length,7);
});

test('shot buckets reuse their storage and release every indexed enemy after a volley', () => {
  const run = quietRun();
  for (let i = 0; i < 80; i++) run.spawn('husk', 640 + i, 640);
  for (let i = 0; i < 32; i++) {
    run.shots.push({ x:650, y:570, speed:0, angle:0, life:1, pierce:0, damage:5 });
  }
  const { shots } = run;
  Disk.step(run, dt, run.stats());
  const bucket = run.shotGrid.cells.values().next().value;
  const entries = bucket.entries, used = entries.length;
  assert.ok(used > 0 && entries.every(e => e === null));
  assert.equal(run.shotGrid.usedCount, 0);
  Disk.step(run, dt, run.stats());
  assert.equal(run.shots, shots);
  assert.equal(bucket.entries, entries);
  assert.equal(entries.length, used);
  assert.ok(entries.every(e => e === null));
});

test('a live Gear Serpent charge shows the remaining dash, including after its phase change', () => {
  const { guardians } = require('../voyage.js');
  const scene = makeScene(), run = quietRun();
  const head = guardians.summon(run,'serpent');
  head.x=run.x+240; head.y=run.y;
  const beams = [];
  const ctx = new Proxy({ drawImage(image,x,y,w,h) { beams.push([w,h]); } },
    { get: (obj,key) => obj[key] ?? (() => {}) });
  for (const stage of [1,2]) {
    run.time = head.guardUntil + .1;
    if (stage === 2) run.hit(head,1e7);
    head.next = run.time;
    run.step(dt);
    const forecast = run.voyage.warnings.find(p => p.owner === head.id);
    assert.equal(forecast?.kind,'dash');
    while (run.time < forecast.at) run.step(dt);
    assert.ok(head.dash > 0 && head.travel < forecast.length);
    const travel = head.travel;
    // The core can grow or evaporate after the initial forecast.
    const stats = run.stats();
    scene.warning(ctx,head,stats);
    assert.deepEqual(beams.pop(),[travel,(head.r + stats.core)*2]);
    run.step(dt);
    scene.warning(ctx,head,run.stats());
    assert.ok(beams.pop()[0] < travel);
  }
});

test('elite wrecks share paint passes while the core rim stays behind live warnings',()=>{
  for (const reduced of [false,true]) {
    const scene=makeScene(),r=quietRun();
    const hits=new Set(),order=[];
    let paint=0;
    for (let i=0;i<90;i++) {
      const e=r.spawn('swarmer',r.x+45+i,r.y,true);
      r.fx('burst',e.x,e.y,{victim:e,age:(i+.5)/90,life:1,color:'#ffcc7f'});
    }
    r.enemies.length=0;
    r.volatileFuses.push({x:r.x+190,y:r.y,until:r.time+.6});
    r.hostileOrb(r.x+76,r.y,0,125,4);
    scene.setReducedMotion(reduced);
    const c=new Proxy({
      stroke(){paint++;},fill(){paint++;},
      drawImage(img){if (img===scene.hostileBolt) order.push('hostile');},
      arc(x,y,rad,from,to){
        if (x===r.x && y===r.y && to-from<Math.PI) order.push('core');
        if (x>r.x && x<r.x+140 && y===r.y) hits.add(x);
      }
    },{get:(target,key)=>target[key] ?? (()=>{})});
    Object.assign(scene,{c,canvas:{width:800,height:500},width:800,height:500,scale:1,bounds:{},stats:{},
      background(){},player(){},drawJuice(){},intake(){},hostileBolt:{},volatileField(){order.push('danger');}});
    scene.draw(r,null,false);
    assert.equal(hits.size,90);
    assert.ok(paint<=16,'overlapping explosions should not repaint the same layer per ship');
    assert.ok(order.includes('core'));
    assert.deepEqual(order.slice(-2),['danger','hostile']);
    order.length=0; hits.clear(); r.effects.length=0;
    scene.draw(r,null,false);
    assert.equal(hits.size,0);
    assert.deepEqual(order,['danger','hostile']);
  }
});

test('dense fuse fields emphasize reachable rims and keep distant timers through motion and warps', () => {
  const scene = makeScene(), radius = MAW.VOLATILE.radius;
  const fuses = Array.from({length: 20}, (_, i) => ({ x: 40 * i, y: 0, until: .21 + i * .01 }));
  const rims = [], timers = [];
  let path, dashed = false;
  const c = {
    save() {}, restore() {}, moveTo() {}, fill() {},
    beginPath() { path = []; },
    setLineDash(dash) { dashed = dash.length > 0; },
    arc(x, y, r, a) {
      if (r === radius) path.push(x);
      if (a === -Math.PI / 2) timers.push(x);
    },
    stroke() { if (path.length && (dashed || this.lineWidth < 2)) rims.push({ dashed, xs: path }); }
  };
  for (const [x, speed] of [[0, 150], [0, 360], [760, 140]]) {
    rims.length = timers.length = 0;
    scene.volatileField(c, fuses, .1, { x, y: 0 }, speed);
    assert.equal(rims.length, 2);
    assert.equal(rims[0].dashed, false);
    assert.equal(rims[1].dashed, true);
    assert.deepEqual(timers, fuses.map(f => f.x));
    assert.deepEqual(rims.flatMap(r => r.xs).sort((a,b) => a-b), timers);
    for (const f of fuses) {
      if (Math.abs(f.x - x) <= radius + speed * MAW.VOLATILE.fuse) assert.ok(rims[1].xs.includes(f.x));
      if (Math.abs(f.x - x) > 480) assert.ok(rims[0].xs.includes(f.x));
    }
    scene.setReducedMotion(true);
  }
});
