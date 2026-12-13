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
  for (let i = 0; i < 6; i++) a.sync(run, 1/60);
  for (let i = 0; i < 12; i++) b.sync(run, 1/120);
  assert.ok(a.leadX > 0);
  assert.ok(Math.abs(a.leadX - b.leadX) < 1e-8);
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
