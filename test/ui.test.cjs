const test = require('node:test');
const assert = require('node:assert/strict');
const MAW = require('../engine.js');
const UI = require('../ui.js');

function quietRun(mode = 'survival') {
  const run = new MAW.Run('singularity', {}, () => .5, mode);
  run.enemies.length = 0;
  run.spawnCredit = -10000;
  return run;
}

test('settings default to adaptive effects, visible damage numbers and full stock volume', () => {
  const defaults = { quality: 'auto', damageNumbers: true, musicVolume: 100, sfxVolume: 100 };
  for (const saved of [undefined, null, [], 'corrupt', { quality: 'constructor', damageNumbers: 0, musicVolume: '50', sfxVolume: Infinity }]) {
    assert.deepEqual(UI.mergeSettings(saved), defaults);
  }
  const prior = { quality: 'high', damageNumbers: false, musicVolume: 0, sfxVolume: 44.6 };
  assert.deepEqual(UI.mergeSettings(prior, { quality: 'medium' }), { ...prior, quality: 'medium', sfxVolume: 45 });
  assert.deepEqual(UI.mergeSettings(prior, { musicVolume: 160, sfxVolume: -1 }), {
    quality: 'high', damageNumbers: false, musicVolume: 100, sfxVolume: 0
  });
  assert.equal(prior.sfxVolume, 44.6);
});

test('onboarding waits for each mechanic in sequence through an early draft and skill cooldown', () => {
  const state = { phase: 'running', devoured: false, chain: false, leveled: false, activeReady: true };
  let saved = UI.mergeOnboarding({ started: 'true', seen: 'move' });
  assert.deepEqual(saved, { started: false, seen: [] });
  const next = () => UI.nextOnboardingHint(saved.seen, state);
  const seen = id => { saved = UI.mergeOnboarding(saved, { seen: [id] }); };
  assert.equal(next(), 'move');
  seen('move');
  assert.equal(next(), null);

  Object.assign(state, { phase: 'draft', devoured: true, chain: true, leveled: true });
  assert.equal(next(), null);
  state.phase = 'running';
  assert.equal(next(), 'devour');
  seen('devour');
  state.chain = false;
  assert.equal(next(), null);
  state.chain = true;
  assert.equal(next(), 'chain');
  seen('chain');

  assert.equal(next(), 'draft');
  state.phase = 'draft';
  assert.equal(next(), 'draft');
  seen('draft');
  assert.equal(next(), null);
  state.phase = 'paused';
  assert.equal(next(), null);
  Object.assign(state, { phase: 'running', activeReady: false });
  assert.equal(next(), null);
  state.activeReady = true;
  assert.equal(next(), 'active');
  seen('active');
  assert.equal(next(), null);
  assert.deepEqual(UI.mergeOnboarding(JSON.parse(JSON.stringify(saved)), { seen: ['move', 'unknown'] }), {
    started: true, seen: ['move', 'devour', 'chain', 'draft', 'active']
  });
  assert.deepEqual(UI.mergeOnboarding(null, { started: true }), { started: true, seen: [] });
});

test('results tally credited devours, accepted damage and peak chain alongside legacy records and rewards', () => {
  const run = quietRun('rift');
  run.time = 61.75;
  run.passives.efficiency = 1;
  run.siphonUntil = 62;
  let rawDevoured = 0;
  for (const id of ['asteroid', 'swarmer', 'volatile', 'husk', 'asteroid', 'asteroid']) {
    const target = run.spawn(id, run.x + 30, run.y);
    rawDevoured += target.mass + (id === 'volatile' ? MAW.VOLATILE.devourBonus : 0);
    if (id === 'husk') run.hit(target, target.hp, 'shred');
    else run.kill(target, true);
    run.kill(target, true);
  }
  assert.equal(run.chain, 0);
  assert.equal(run.collapses, 1);
  for (const id of ['asteroid', 'drifter', 'knight']) run.kill(run.spawn(id, run.x + 250, run.y), false);
  run.motes.push({ x: run.x, y: run.y, value: 100, age: 0 });
  run.pickups(0, run.stats());
  assert.equal(run.consumed, rawDevoured + 100);

  run.hurt(10);
  run.hurt(20);
  run.hp = 15; run.invulnerable = 0;
  run.hurt(50);
  run.phase = 'lost'; run.level = 2;
  run.weapons[0].level = 5; run.weapons[0].evolved = true;
  run.synergies.add('eventHorizonHarvest');
  const record = { bestTime: 120, bestKills: 2, bestLevel: 8 };
  const result = UI.summarizeRun(run, record);
  assert.equal(result.phase, 'lost');
  assert.equal(result.modeId, 'rift');
  assert.equal(result.time, 61);
  assert.equal(result.level, 2);
  assert.ok(Math.abs(result.massDevoured - rawDevoured * 1.1 * 1.4) < 1e-9);
  assert.equal(result.enemiesDevoured, 3);
  assert.equal(result.enemiesDestroyed, 2);
  assert.equal(result.kills, 9);
  assert.equal(result.collapses, 1);
  assert.equal(result.longestChain, 6);
  assert.equal(result.damageTaken, 25);
  assert.deepEqual(result.previous, record);
  assert.deepEqual(result.best, { ...record, bestKills: 9 });
  assert.deepEqual(result.rewards, { mass: 1, time: 2, bosses: 5, bounty: 0, total: run.reward() });

  run.weapons[0].level = 1;
  run.passives.efficiency = 2;
  run.synergies.clear();
  assert.deepEqual(result.build, {
    coreId: 'singularity', weapons: [{ id: 'spark', level: 5, evolved: true }],
    passives: { efficiency: 1 }, synergies: ['eventHorizonHarvest']
  });
});

test('the longest chain counts a shorter Frenzy collapse and ignores swallows during collapse cooldown', () => {
  const run = quietRun();
  run.frenzyUntil = 2;
  for (let i = 0; i < 5; i++) run.kill(run.spawn('asteroid', run.x + i, run.y), true);
  assert.equal(run.collapses, 1);
  assert.equal(run.metrics.longestChain, 3);
  assert.equal(run.metrics.enemiesDevoured, 0);
});

test('the next event uses compressed Rift boss times, elapsed sector events and Endless repeats', () => {
  for (const [mode, elapsed, event] of [
    ['survival', 0, { id: 'swarm', at: 45 }],
    ['survival', 260, { id: 'knight', at: 270 }],
    ['survival', 511, { id: 'shrink', at: 540 }],
    ['rift', 0, { id: 'swarm', at: 13.5 }],
    ['rift', 80, { id: 'knight', at: 81 }],
    ['rift', 81, { id: 'massRain', at: 92 }],
    ['rift', 108, { id: 'gravityTide', at: 123 }],
    ['rift', 150, { id: 'dwarf', at: 153 }],
    ['rift', 163, { id: 'finish', at: 180 }],
    ['rift', 180, null],
    ['endless', 650, { id: 'abyssBoss', at: 660 }]
  ]) {
    const run = quietRun(mode);
    run.time = elapsed;
    assert.deepEqual(run.nextEvent(), event, mode + ' at ' + elapsed);
  }
  const run = quietRun('endless');
  run.time = 659.99; run.step(.02);
  assert.deepEqual(run.nextEvent(), { id: 'massRain', at: 675 });
  run.time = 675;
  assert.deepEqual(run.nextEvent(), { id: 'gravityTide', at: 711 });
  run.time = 711;
  assert.deepEqual(run.nextEvent(), { id: 'abyssBoss', at: 810 });
  run.time = 809.99; run.step(.02);
  assert.deepEqual(run.nextEvent(), { id: 'massRain', at: 825 });
});
