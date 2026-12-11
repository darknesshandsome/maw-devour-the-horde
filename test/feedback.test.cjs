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
  assert.equal(run.damageFx.angle, -Math.PI / 2);
  assert.equal(run.hp, 24);
  assert.equal(run.lowHull, true);
  run.hp = 30;
  assert.equal(run.lowHull, false);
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
