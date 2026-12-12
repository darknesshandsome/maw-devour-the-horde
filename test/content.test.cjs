const test = require('node:test');
const assert = require('node:assert/strict');
const Catalog = require('../catalog.js');
const Disk = require('../disk.js');
const I18n = require('../i18n.js');
const { Run, CHAIN, VOLATILE } = require('../engine.js');

const dt = 1 / 60;

function quietRun(core = 'singularity', mode = 'survival') {
  const run = new Run(core, {}, () => .5, mode);
  run.enemies.length = 0;
  run.weapons.length = 0;
  run.spawnCredit = -10000;
  run.nextPulse = run.nextElite = run.nextAnomaly = run.nextFleet = Infinity;
  return run;
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should be close to ${expected}`);
}

function cross(run, mark) {
  run.time = mark - .01;
  run.step(.02);
}

function pick(run, kind, id) {
  run.phase = 'draft';
  run.choices = [{ kind, id }];
  assert.equal(run.choose(0), true);
}

function moteMass(run) {
  return run.motes.reduce((sum, mote) => sum + mote.value, 0);
}

test('the wave director draws both new enemies from wave five onward in every mode', () => {
  assert.deepEqual(Catalog.rates, [60, 96, 136, 185, 240, 300, 360, 430, 500, 570]);
  for (const wave of Catalog.waves.slice(0, 4)) {
    assert.equal(wave.anchor, undefined);
    assert.equal(wave.volatile, undefined);
  }
  for (const mode of Object.keys(Catalog.modes)) {
    const run = quietRun('singularity', mode);
    for (let wave = 4; wave <= 9; wave++) {
      const { anchor, volatile } = Catalog.waves[Math.min(wave, 7)];
      run.time = (wave * 60 + 1) * (mode === 'rift' ? .3 : 1);
      for (const [type, roll] of [['anchor', 100 + anchor / 2], ['volatile', 100 + anchor + volatile / 2]]) {
        run.random = () => roll / (100 + anchor + volatile);
        run.enemies.length = 0;
        run.spawnCredit = 1;
        run.director(0, run.time);
        assert.deepEqual(run.enemies.map(e => e.type), [type], `${mode}, wave ${wave + 1}`);
      }
    }
  }
});

test('Anchor drifts at base speed and takes normal damage while resisting inward and orbital force', () => {
  const run = quietRun(), stats = run.stats();
  let anchor = run.spawn('anchor', run.x + 140, run.y);
  assert.deepEqual([anchor.hp, anchor.speed, anchor.mass, anchor.damage, anchor.r], [140, 22, 30, 20, 16]);
  run.updateEnemy(anchor, dt, stats);
  near(anchor.x, run.x + 140 - 22 * dt);
  assert.equal(anchor.y, run.y);

  anchor = run.spawn('anchor', run.x + 60, run.y);
  const drifter = run.spawn('drifter', anchor.x, anchor.y);
  for (const foe of [anchor, drifter]) run.updateEnemy(foe, dt, stats);
  const inward = foe => (run.x + 60 - foe.x) / dt - foe.speed;
  near(inward(anchor), .08 * inward(drifter));
  near(anchor.y - run.y, .08 * (drifter.y - run.y));
  near(anchor.maxHp - anchor.hp, stats.shred * dt);
  near(drifter.maxHp - drifter.hp, stats.shred * dt);
});

test('Anchor resists collapse and evolved Pulse displacement while taking the full hit', () => {
  const run = quietRun(), stats = run.stats();
  let anchor = run.spawn('anchor', run.x + 130, run.y);
  const drifter = run.spawn('drifter', anchor.x, anchor.y);
  run.beginCollapse();
  run.updateCollapse(.1, stats);
  near(run.x + 130 - anchor.x, .08 * (run.x + 130 - drifter.x));

  run.enemies.length = 0;
  anchor = run.spawn('anchor', run.x + 150, run.y);
  const husk = run.spawn('husk', run.x - 150, run.y);
  run.addWeapon('pulse');
  run.weapons[0].evolved = true;
  run.weapons[0].cooldown = 0;
  Disk.step(run, dt, stats);
  near(run.x + 150 - anchor.x, .08 * 120);
  near(husk.x - (run.x - 150), 120);
  assert.equal(anchor.hp, 140 - 55);
});

test('a Volatile fuse pauses, hits only targets within range, and gives secondary fuses their own delay', () => {
  const run = quietRun(), x = run.x + 85, y = run.y;
  const bomb = run.spawn('volatile', x, y);
  const nextBomb = run.spawn('volatile', x + 60, y);
  const nearShip = run.spawn('anchor', x + 89, y);
  const farShip = run.spawn('anchor', x + 91, y);
  nextBomb.speed = nearShip.speed = farShip.speed = 0;
  run.hit(bomb, bomb.hp);
  assert.equal(run.volatileFuses.length, 1);
  assert.equal(moteMass(run), 8);
  assert.equal(run.volatileFuses[0].until, .6);

  for (const phase of ['paused', 'draft']) {
    run.phase = phase;
    for (let i = 0; i < 7; i++) run.step(.1);
    assert.equal(run.time, 0);
    assert.equal(run.hp, run.maxHp);
  }
  run.phase = 'running';
  for (let i = 0; i < 35; i++) run.step(dt);
  assert.equal(run.hp, run.maxHp);
  assert.equal(nearShip.hp, 140);
  run.step(.02);
  assert.equal(run.hp, run.maxHp - 18);
  assert.equal(nearShip.hp, 100);
  assert.equal(farShip.hp, 140);
  assert.ok(nextBomb.dead);
  const fuse = run.volatileFuses[0];
  assert.equal(run.volatileFuses.length, 1);
  near(fuse.until - run.time, .6);

  cross(run, fuse.until);
  assert.equal(run.volatileFuses.length, 0);
  assert.equal(farShip.hp, 100);
  assert.ok(run.hp > run.maxHp - 18);
  assert.equal(run.kills, 2);
});

test('Volatile shred and remote active kills arm a fuse, while crossing the horizon awards bonus mass', () => {
  const run = quietRun();
  const shredded = run.spawn('volatile', run.x + 65, run.y);
  shredded.hp = .01;
  run.updateEnemy(shredded, dt, run.stats());
  assert.ok(shredded.dead);
  assert.equal(run.volatileFuses.length, 1);
  assert.equal(moteMass(run), 8);
  assert.equal(run.chain, 0);

  const swallowed = run.spawn('volatile', run.x + 23, run.y);
  swallowed.hp = .01;
  run.updateEnemy(swallowed, dt, run.stats());
  assert.ok(swallowed.dead);
  assert.equal(run.hp, run.maxHp - 8);
  assert.equal(run.volatileFuses.length, 1);
  assert.equal(run.consumed, 24);
  assert.equal(run.intakeGain, 24);
  assert.equal(run.xp, 24);
  assert.equal(run.chain, 1);

  const remote = run.spawn('volatile', run.x + 150, run.y);
  assert.equal(run.triggerActive(), true);
  assert.ok(remote.dead);
  assert.equal(run.volatileFuses.length, 2);
  assert.equal(run.consumed, 24);
});

test('the three passive cards enter the normal pool and cap at five ranks', () => {
  const run = quietRun();
  for (const id of ['collapseAmplifier', 'chainKeeper', 'horizonEdge']) {
    for (let rank = 1; rank <= 5; rank++) {
      assert.ok(run.draftPools().passive.includes(id));
      pick(run, 'passive', id);
      assert.equal(run.passives[id], rank);
    }
    assert.ok(!run.draftPools().passive.includes(id));
  }
  near(run.chainWindow, 4.95);
});

test('Chain Keeper extends a live chain and resets its window after the next swallow', () => {
  const run = quietRun();
  run.chainSwallow();
  run.time = 3.1;
  pick(run, 'passive', 'chainKeeper');
  near(run.chainUntil, 3.55);
  run.time = 3.4;
  run.chainSwallow();
  assert.equal(run.chain, 2);
  near(run.chainUntil - run.time, 3.55);
  run.time = run.chainUntil;
  run.updateCollapse(dt, run.stats());
  assert.equal(run.chain, 0);
});

test('Frenzy only converts a still-live chain into a collapse on the pickup step', () => {
  for (const offset of [-.001, 0, .001]) {
    const run = quietRun('whitehole');
    for (let i = 0; i < 3; i++) run.kill(run.spawn('asteroid', run.x, run.y), true);
    const expiry = run.chainUntil;
    run.time = expiry + offset - .05;
    run.anomaly = { x: run.x, y: run.y, kind: 'frenzy', until: expiry + 1 };
    run.step(.05);
    assert.equal(run.anomaly, null);
    assert.equal(run.chainGoal, 3);
    assert.equal(run.collapses, offset < 0 ? 1 : 0, 'pickup time relative to chain expiry: ' + offset);
    assert.equal(run.chain, 0);
    assert.equal(run.metrics.longestChain, 3);
  }
});

test('Frenzy respects the fixed-step chain deadline after live Chain Keeper upgrades', () => {
  for (const ranks of [0, 1, 2, 5]) for (const offset of [-1, 0, 1]) {
    const run = quietRun('whitehole');
    for (let i = 0; i < 4; i++) run.step(dt);
    for (let i = 0; i < 3; i++) run.chainSwallow();
    for (let i = 0; i < 170; i++) run.step(dt);
    for (let i = 0; i < ranks; i++) pick(run, 'passive', 'chainKeeper');
    const steps = Math.round(run.chainWindow / dt) + offset;
    for (let i = 170; i < steps - 1; i++) run.step(dt);
    run.anomaly = { x: run.x, y: run.y, kind: 'frenzy', until: run.time + 1 };
    run.step(dt);
    assert.equal(run.anomaly, null);
    assert.equal(run.chainGoal, 3);
    assert.equal(run.collapses, offset < 0 ? 1 : 0, `rank ${ranks}, step offset ${offset}`);
    assert.equal(run.chain, 0);
    assert.equal(run.metrics.longestChain, 3);
  }
});

test('an expired Frenzy cannot collapse a live chain and collapse cooldown ends on its fixed step', () => {
  const run = quietRun();
  run.anomaly = { x: run.x, y: run.y, kind: 'frenzy', until: 1 };
  run.step(dt);
  for (let i = 0; i < 500; i++) run.step(dt);
  run.chainSwallow();
  run.chainSwallow();
  pick(run, 'passive', 'chainKeeper');
  for (let i = 500; i < 600; i++) run.step(dt);
  assert.equal(run.chainGoal, 6);
  assert.equal(run.activeBuff().some(buff => buff.id === 'frenzy'), false);
  assert.equal(run.chainSwallow(), false);
  assert.equal(run.chain, 3);
  assert.equal(run.collapses, 0);

  const cooldown = quietRun();
  for (let i = 0; i < 4; i++) cooldown.step(dt);
  for (let i = 0; i < 6; i++) cooldown.chainSwallow();
  for (let i = 0; i < 180; i++) cooldown.step(dt);
  assert.equal(cooldown.chainSwallow(), false);
  assert.equal(cooldown.chain, 1);
  assert.equal(cooldown.collapses, 1);
});

test('Collapse Amplifier scales collapse radius and damage, and Horizon Edge scales only local shred', () => {
  const run = quietRun();
  run.passives = { collapseAmplifier: 2, horizonEdge: 3 };
  const stats = run.stats();
  assert.equal(stats.shred, 5);
  assert.equal(stats.shredDps, 8);
  const tugged = run.spawn('anchor', run.x + 60, run.y);
  const distant = run.spawn('anchor', run.x + 170, run.y);
  run.updateEnemy(tugged, dt, stats);
  run.updateEnemy(distant, dt, stats);
  near(tugged.hp, 140 - 8 * dt);
  assert.equal(distant.hp, 140);
  run.hostileOrb(run.x + 175, run.y, 0, 0, 1);
  run.beginCollapse();
  near(run.collapse.radius, 180);
  run.updateCollapse(CHAIN.charge, stats);
  near(distant.hp, 140 - 28 * 1.36);
  assert.equal(run.hostile[0].life, 0);
});

test('Event Horizon Harvest credits the lethal source and keeps true devours and other weapon drops intact', () => {
  for (const equipped of [false, true]) {
    const run = quietRun();
    run.addWeapon('pulse');
    run.weapons[0].cooldown = 0;
    run.weapons[0].evolved = equipped;
    assert.equal(run.previewSynergy('horizon').id, 'eventHorizonHarvest');
    if (equipped) pick(run, 'passive', 'horizon');
    assert.equal(run.hasSynergy('eventHorizonHarvest'), equipped);

    const pulseTarget = run.spawn('drifter', run.x + 140, run.y);
    pulseTarget.hp = 10;
    const secondary = run.spawn('anchor', run.x - 140, run.y);
    Disk.step(run, dt, run.stats());
    assert.ok(pulseTarget.dead);
    assert.equal(moteMass(run), equipped ? 6 : 3);
    assert.equal(run.consumed, 0);
    assert.ok(secondary.hp < secondary.maxHp);
    run.hit(secondary, secondary.hp);
    assert.equal(moteMass(run), (equipped ? 6 : 3) + 15);

    run.motes.length = 0;
    const shredTarget = run.spawn('drifter', run.x + 60, run.y);
    const volatile = run.spawn('volatile', run.x + 60, run.y);
    shredTarget.hp = volatile.hp = .01;
    for (const foe of [shredTarget, volatile]) run.updateEnemy(foe, dt, run.stats());
    assert.equal(moteMass(run), equipped ? 22 : 8);
    assert.equal(run.consumed, equipped ? 0 : 6);
    assert.equal(run.chain, equipped ? 0 : 1);
    assert.equal(run.volatileFuses.length, 1);

    run.kill(run.spawn('volatile', run.x, run.y), true);
    assert.equal(run.consumed, equipped ? 24 : 30);
    assert.equal(run.volatileFuses.length, 1);
  }
});

test('new events use each mode’s elapsed clock, give bilingual warnings, and leave boss slots clear', () => {
  const previous = I18n.getLang();
  try {
    for (const lang of ['en', 'zh']) {
      I18n.setLang(lang);
      assert.equal(I18n.enemy('anchor'), lang === 'en' ? 'Anchor' : '锚舰');
      assert.equal(I18n.enemy('volatile'), lang === 'en' ? 'Volatile' : '爆裂体');
      for (const [mode, rain, tide, bosses] of [
        ['survival', 132, 303, [270, 510]], ['rift', 92, 123, [81, 153]], ['endless', 132, 303, [270, 510, 660, 810]]
      ]) {
        const run = quietRun('singularity', mode);
        cross(run, 60);
        assert.equal(run.massRain, null);
        assert.equal(run.gravityTideActive, false);
        for (const mark of [rain, tide, ...bosses].sort((a, b) => a - b)) {
          cross(run, mark);
          if (mark === rain) {
            assert.equal(run.visibleBanner.title, I18n.t('bannerMassRainTitle'));
            near(run.massRain.until - run.time, 15);
          } else if (mark === tide) {
            assert.equal(run.visibleBanner.title, I18n.t('bannerGravityTideTitle'));
            near(run.gravityTideUntil - run.time, 20);
          } else {
            assert.equal(run.massRain, null);
            assert.equal(run.gravityTideActive, false);
            assert.equal(run.visibleBanner.warning, 'boss');
            run.enemies.length = 0;
          }
          assert.ok(run.sounds.includes('warning') || run.sounds.includes('boss'));
          if (mark === tide) {
            cross(run, run.gravityTideUntil);
            assert.equal(run.visibleBanner.title, I18n.t('bannerGravityTideEndTitle'));
          }
          run.sounds.length = 0;
        }
      }
    }
  } finally {
    I18n.setLang(previous);
  }
});

test('Rift keeps the Dwarf arrival above a later pincer and clears it for the correct wave', () => {
  const run = quietRun('singularity', 'rift');
  cross(run, 81);
  cross(run, 153);
  const introduction = run.visibleBanner;
  assert.equal(introduction.title, I18n.t('bossDwarf'));
  run.nextPulse = 523;
  run.sounds.length = 0;
  cross(run, 156.9);
  assert.equal(run.visibleBanner, introduction);
  assert.ok(run.sounds.includes('warning'));
  assert.equal(run.fronts.length, 2);

  const dwarf = run.enemies.find(e => e.type === 'dwarf');
  run.kill(dwarf, false);
  assert.ok(run.enemies.some(e => !e.dead && e.type === 'knight'));
  assert.equal(run.visibleBanner.title, I18n.t('bannerPincerTitle'));
});

test('sector notices retain their remaining display time behind fleet warnings', () => {
  const run = quietRun('singularity', 'endless');
  run.nextPulse = 710;
  run.nextEndlessBoss = 810;
  cross(run, 710);
  const pincer = run.visibleBanner;
  cross(run, 711);
  assert.equal(run.gravityTideActive, true);
  assert.equal(run.visibleBanner, pincer);
  run.announce('routine update');
  run.time = pincer.until;
  assert.equal(run.visibleBanner.title, I18n.t('bannerGravityTideTitle'));
});

test('a two-boss Endless introduction clears only after its second boss and hidden warnings expire on time', () => {
  const run = quietRun('singularity', 'endless');
  const olderBoss = run.spawn('dwarf', run.x + 300, run.y);
  run.nextEndlessBoss = 960;
  cross(run, 960);
  const introduction = run.visibleBanner;
  const wave = run.enemies.filter(enemy => enemy.boss && enemy !== olderBoss);
  assert.equal(wave.length, 2);
  run.warn('sector', '', { sector: true });
  run.warn('fleet');
  run.announce('routine');
  assert.equal(run.visibleBanner, introduction);
  run.kill(wave[0], false);
  assert.equal(run.visibleBanner, introduction);
  run.time = introduction.until - .1;
  assert.equal(run.visibleBanner, introduction);
  run.kill(wave[1], false);
  assert.equal(olderBoss.dead, false);
  assert.equal(run.visibleBanner.title, I18n.t('bannerBossDownTitle'));
  run.time = run.visibleBanner.until;
  assert.equal(run.visibleBanner, null);
});

test('Mass Rain sends ten batches of drifting feed past the core and uses available mote slots', () => {
  const run = quietRun();
  run.checkDraft = () => {};
  run.x = run.bounds().right - 25;
  run.y = run.bounds().top + 25;
  cross(run, 132);
  const rain = run.massRain, rock = run.enemies[0], [mote] = run.motes;
  assert.equal(rock.type, 'asteroid');
  assert.equal(rock.speed, 120);
  assert.equal(moteMass(run), 4);
  assert.ok(run.x - rock.x > 230 && run.x - mote.x > 230);
  assert.ok(rock.y > run.y && mote.y > run.y);
  assert.equal(mote.vx, 120);
  const startX = mote.x;
  run.step(.1);
  near(mote.x - startX, 12);

  while (run.motes.length < 259) run.motes.push({ x: 500, y: 500, vx: 0, vy: 0, age: 0, value: 1 });
  for (let i = 0; i < 149; i++) run.step(.1);
  assert.equal(rain.batch, 10);
  cross(run, rain.until);
  assert.equal(run.massRain, null);
  assert.ok(run.motes.length <= 260);
});

test('Gravity Tide applies during the full twenty seconds of run time and repeats with Mass Rain in Endless', () => {
  const run = quietRun('singularity', 'endless');
  run.mass = 25000;
  run.passives.shield = 2;
  const normal = run.stats();
  assert.equal(normal.pull, 320);
  for (const [boss, rain, tide] of [[660, 675, 711], [810, 825, 861]]) {
    cross(run, boss);
    assert.equal(run.gravityTideActive, false);
    assert.equal(run.massRain, null);
    run.enemies.length = 0;
    cross(run, rain);
    assert.ok(run.massRain);
    const mass = run.mass;
    cross(run, tide);
    assert.equal(run.massRain, null);
    assert.equal(run.stats().pull, 432);
    near(run.stats().evaporation, normal.evaporation * 1.5);
    near(run.mass, mass * Math.exp(-normal.evaporation * 1.5 * .02));

    const started = run.time, ends = run.gravityTideUntil;
    run.phase = 'paused';
    for (let i = 0; i < 210; i++) run.step(.1);
    assert.equal(run.time, started);
    assert.equal(run.gravityTideActive, true);
    run.phase = 'running';
    cross(run, ends);
    assert.equal(run.gravityTideActive, false);
    assert.equal(run.stats().pull, 320);
    near(run.stats().evaporation, normal.evaporation);
  }
});

test('one upgrade previews and announces both newly completed resonances', () => {
  const run = new Run('singularity', {}, () => .5);
  run.addWeapon('shard');
  run.passives.horizon = 1;
  const ids = ['crystalWell', 'eventHorizonHarvest'];
  assert.deepEqual(run.previewSynergies('pulse').map(item => item.id), ids);
  run.phase = 'draft';
  run.choices = [{ kind: 'weapon', id: 'pulse' }];
  assert.equal(run.choose(0), true);
  assert.deepEqual([...run.synergies], ids);
  const names = ids.map(id => I18n.synergy(id).name);
  for (const name of names) assert.ok(run.banner.title.includes(name));
  assert.deepEqual(run.previewSynergies('pulse'), []);
});
