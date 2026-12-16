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
  const defaults = { quality: 'auto', webgl: true, damageNumbers: true, musicVolume: 100, sfxVolume: 100 };
  assert.equal(UI.mergeSettings({ webgl: 'no' }).webgl, true);
  for (const saved of [undefined, null, [], 'corrupt', { quality: 'constructor', damageNumbers: 0, musicVolume: '50', sfxVolume: Infinity }]) {
    assert.deepEqual(UI.mergeSettings(saved), defaults);
  }
  const prior = { quality: 'high', webgl: false, damageNumbers: false, musicVolume: 0, sfxVolume: 44.6 };
  assert.deepEqual(UI.mergeSettings(prior, { quality: 'medium' }), { ...prior, quality: 'medium', sfxVolume: 45 });
  assert.deepEqual(UI.mergeSettings(prior, { musicVolume: 160, sfxVolume: -1 }), {
    quality: 'high', webgl: false, damageNumbers: false, musicVolume: 100, sfxVolume: 0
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
  run.pathPoints.storm = 4;
  run.passives.efficiency = 2;
  run.synergies.clear();
  assert.deepEqual(result.build, {
    pathPoints: { storm: 0, tide: 0, drift: 0 }, awakened: null,
    guardPath: null, attuned: null, training: 0,
    secondPath:null, finisher:null, finishes:0, finishCharge:0, imprint:null,
    coreId: 'singularity', mod:null, weapons: [{ id: 'spark', level: 5, evolved: true }],
    passives: { efficiency: 1 }, synergies: ['eventHorizonHarvest'], mutations: []
  });
});

test('the results keep the selected seal and finisher progress even if the original run changes', () => {
  const run = new MAW.Run('singularity', { imprint: { id:'pulsar', rank:2 } }, () => .44);
  for (const [level,id] of [[7,'echo'],[14,'blades'],[24,'shell']]) {
    run.level=level;
    run.applyCard({ kind:'mutation', id });
  }
  run.trackTravel(0,162);
  const { build }=UI.summarizeRun(run,{bestTime:0,bestKills:0,bestLevel:0});
  run.imprint.rank=3;
  run.mutations.clear();
  run.finishCharge=0;
  assert.deepEqual(build.imprint,{id:'pulsar',rank:2});
  assert.deepEqual([build.attuned,build.secondPath,build.finisher],['storm','tide','drift']);
  assert.deepEqual(build.mutations,['echo','blades','shell']);
  assert.equal(build.finishCharge,162);
});

test('the longest chain counts a shorter Frenzy collapse and ignores swallows during collapse cooldown', () => {
  const run = quietRun();
  run.frenzyUntil = 2;
  for (let i = 0; i < 5; i++) run.kill(run.spawn('asteroid', run.x + i, run.y), true);
  assert.equal(run.collapses, 1);
  assert.equal(run.metrics.longestChain, 3);
  assert.equal(run.metrics.enemiesDevoured, 0);
});

test('collecting all fractional salvage at a Dark Matter threshold earns the full reward', () => {
  const run = quietRun('endless');
  const record = { bestTime: 0, bestKills: 0, bestLevel: 0 };
  for (let i = 0; i < 2; i++) {
    const dwarf = run.spawn('dwarf', run.x, run.y);
    run.hit(dwarf, dwarf.hp);
    assert.equal(run.motes.length, 14);
    if (i === 1) {
      const last = run.motes.pop();
      run.pickups(1 / 60, run.stats());
      assert.deepEqual(UI.summarizeRun(run, record).rewards, { mass: 9, time: 0, bosses: 10, bounty: 0, total: 19 });
      run.motes.push(last);
    }
    run.pickups(1 / 60, run.stats());
  }
  assert.equal(run.motes.length, 0);
  assert.deepEqual(UI.summarizeRun(run, record).rewards, { mass: 10, time: 0, bosses: 10, bounty: 0, total: 20 });
  assert.equal(run.reward(), 20);

  const late = quietRun('endless');
  late.level = 57;
  late.kill(late.spawn('drifter', late.x, late.y), true);
  const knight = late.spawn('knight', late.x, late.y);
  late.hit(knight, knight.hp);
  late.pickups(1 / 60, late.stats());
  // Six swallowed mass and fourteen shares of 3,694 from the Knight.
  assert.deepEqual(UI.summarizeRun(late, record).rewards, { mass: 37, time: 0, bosses: 5, bounty: 0, total: 42 });
});

test('rewards use raw mass and preserve whole thresholds at very large totals', () => {
  const record = { bestTime: 0, bestKills: 0, bestLevel: 0 };
  const massReward = run => UI.summarizeRun(run, record).rewards.mass;
  const boosted = quietRun();
  boosted.passives.efficiency = 5;
  boosted.siphonUntil = 9;
  for (let i = 0; i < 8; i++) boosted.kill(boosted.spawn('asteroid', boosted.x, boosted.y), true);
  boosted.drop(boosted.x, boosted.y, 4);
  assert.ok(boosted.metrics.massDevoured > 100);
  assert.equal(massReward(boosted), 0);
  boosted.pickups(1 / 60, boosted.stats());
  assert.equal(boosted.consumed, 100);
  assert.equal(massReward(boosted), 1);
  assert.equal(boosted.reward(), 1);

  for (const values of [[1e16 - 2, 1], [1, 1e16 - 2], [1e16 - 2]]) {
    const run = quietRun();
    for (const value of values) run.feed(value);
    assert.equal(massReward(run), 1e14 - 1);
    assert.equal(run.reward(), 1e14 - 1);
  }
  const exact = quietRun();
  exact.feed(1e18);
  assert.equal(massReward(exact), 1e16);
  assert.equal(exact.reward(), 1e16);
});

test('splitting and merging large drops preserves the full raw mass only when collected', () => {
  const run = quietRun();
  run.drop(run.x, run.y, 1e16);
  const last = run.motes.pop();
  run.pickups(1 / 60, run.stats());
  assert.equal(run.massReward(), Number(10n ** 16n * 13n / 1400n));
  run.motes.push(last);
  run.pickups(1 / 60, run.stats());
  assert.equal(run.massReward(), 1e14);

  const full = quietRun();
  for (let i = 0; i < 260; i++) full.drop(full.x, full.y, i < 240 ? 2 : 1);
  full.drop(full.x, full.y, 1e16);
  assert.equal(full.motes.length, 260);
  full.pickups(1 / 60, full.stats());
  assert.equal(full.massReward(), 1e14 + 5);
});

test('Endless results and Archive rewards agree on a fixed-step minute boundary', () => {
  const run = quietRun('endless');
  run.director = () => {};
  for (let i = 0; i < 60 * 49; i++) run.step(1 / 49);
  const result = UI.summarizeRun(run, { bestTime: 0, bestKills: 0, bestLevel: 0 });
  assert.equal(result.time, 60);
  assert.deepEqual(result.rewards, { mass: 0, time: 2, bosses: 0, bounty: 0, total: 2 });
  assert.equal(run.reward(), 2);
});

test('the next event uses compressed Rift boss times, elapsed sector events and Endless repeats', () => {
  for (const [mode, elapsed, event] of [
    ['survival', 0, { id: 'pincer', at: 9 }],
    ['survival', 9, { id: 'pincer', at: 33 }],
    ['survival', 33, { id: 'swarm', at: 45 }],
    ['survival', 260, { id: 'knight', at: 270 }],
    ['survival', 511, { id: 'shrink', at: 540 }],
    ['rift', 0, { id: 'pincer', at: 7 }],
    ['rift', 7, { id: 'swarm', at: 13.5 }],
    ['rift', 13.5, { id: 'pincer', at: 20 }],
    ['rift', 32, { id: 'secondSwarm', at: 34.5 }],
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
