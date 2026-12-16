const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const MAW = require('../engine.js');
const Catalog = require('../catalog.js');
const I18n = require('../i18n.js');
const UI = require('../ui.js');

const { Run, WIDTH, HEIGHT } = MAW;
const Scene = runInNewContext(readFileSync(require.resolve('../scene.js'), 'utf8') + '\nSpace.Scene', { MAW, Catalog, I18n });
const wide = process.env.MAW_QA_MATRIX === 'wide';
const archive = { mass: 5, hull: 5, horizon: 5, reroll: 3 };
const durations = { survival: 600, rift: 180, endless: 1200 };
const xpFactors = { survival: 1, rift: 2, endless: 1.35 };
// Twice the least common multiple of 1–14, for half-mass drops split into up to 14 motes.
const massUnits = 720720;
const xpCost = level => 10 + 5 * level + level ** 2;
const draftTime = level => [0, 3, 4.7, 6.4, 8.1, 9.8][level] ?? 11.5;
const headings = Array.from({ length: 12 }, (_, i) => [Math.cos(Math.PI * i / 6), Math.sin(Math.PI * i / 6)]);
const preferences = {
  pulse: 30, arc: 27, nova: 25, shard: 21, lance: 20, spark: 19, comet: 25, tether: 19, mine: 19,
  sickle: 22, corona: 24, needle: 23, rime: 23, aegis: 24, prism: 22, sentry: 22, seed: 24, wake: 21,
  regen: 29, horizon: 25, horizonEdge: 20, speed: 23, rotation: 23, magnet: 20, grip: 15, efficiency: 19,
  shield: 21, chainKeeper: 14, collapseAmplifier: 17
};

function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function steer(run) {
  const { x, y, hp, maxHp, time, enemies, motes, breach, anomaly, coreRadius } = run;
  let goal = null, bestFood = (run.mass > 600 ? 180 : 310) ** 2;
  for (const rock of enemies) {
    if (rock.type !== 'asteroid' || rock.dead) continue;
    const distance = (rock.x - x) ** 2 + (rock.y - y) ** 2;
    if (distance < bestFood) { goal = rock; bestFood = distance; }
  }
  for (const mote of motes) {
    const distance = ((mote.x - x) ** 2 + (mote.y - y) ** 2) * (mote.value < 1 ? 1.5 : .65);
    if (distance < bestFood) { goal = mote; bestFood = distance; }
  }
  if (anomaly && hp > maxHp * .32) goal = anomaly;
  if (breach && hp > maxHp * .45) goal = breach.target ?? breach;
  const gx = goal ? goal.x - x : 0, gy = goal ? goal.y - y : 0;
  const distance = Math.max(8, Math.hypot(gx, gy)), bounds = run.bounds();
  const hazards = [];
  for (const e of enemies) {
    if (!e.damage || e.dead || e.phased) continue;
    const dx = e.x - x, dy = e.y - y;
    if (dx * dx + dy * dy > 235 ** 2) continue;
    const speed = e.slow > 0 ? e.speed * .6 : e.speed;
    const approach = 1 - Math.min(.95, speed * .42 / Math.max(1, Math.hypot(dx, dy)));
    const danger = e.boss ? 200 : e.damage <= 3 ? 12 : e.damage * (1.3 - hp / maxHp);
    hazards.push([x + dx * approach, y + dy * approach, danger, coreRadius + e.r + (e.boss ? 56 : 20)]);
  }
  for (const p of run.hostile) {
    if (p.life >= .3 && (p.x - x) ** 2 + (p.y - y) ** 2 <= 170 ** 2) {
      // A pink hunter bolt can cost almost a fifth of the hull. Prioritize it over a pickup.
      hazards.push([p.x + p.vx * .38, p.y + p.vy * .38, p.source === 'fan' ? 40 : 16, coreRadius + 14]);
    }
  }
  for (const f of run.volatileFuses) if (f.until - time < .5) hazards.push([f.x, f.y, 40, 87]);
  const pace = run.stats().speed * .48;
  const driftX = Math.cos(time * .105), driftY = Math.sin(time * .113);
  let best = -Infinity, aim;
  for (const direction of headings) {
    const [dx, dy] = direction;
    const nx = x + dx * pace, ny = y + dy * pace;
    const wall = Math.min(nx - bounds.left, bounds.right - nx, ny - bounds.top, bounds.bottom - ny);
    let value = (dx * gx + dy * gy) / distance * 26 + (dx * driftX + dy * driftY) * (goal ? 5 : 21);
    value -= Math.max(0, coreRadius + 60 - wall) * .8;
    for (const [hx, hy, danger, radius] of hazards) {
      const d2 = (nx - hx) ** 2 + (ny - hy) ** 2, reach2 = (radius + 50) ** 2;
      if (d2 < reach2) value -= (1 - d2 / reach2) * danger;
    }
    // Steer clear of the red lanes while the salvo is still ahead of us.
    for (const f of run.fronts) {
      if (f.hit) continue;
      const co = Math.cos(f.a), si = Math.sin(f.a);
      const along = (f.x - nx) * co + (f.y - ny) * si;
      const side = Math.abs((f.y - ny) * co - (f.x - nx) * si);
      if (along >= Math.max(0, (time - f.at) * MAW.FLEET.speed) - coreRadius &&
          along <= MAW.FLEET.reach + coreRadius && side < MAW.FLEET.width + coreRadius + 10) value -= 40;
    }
    if (value > best) { best = value; aim = direction; }
  }
  return aim;
}

function preferredCard(run, random) {
  let best = -Infinity, choice = 0;
  for (const [index, card] of run.choices.entries()) {
    let score = (preferences[card.id] ?? 0) + random() * 9;
    if (card.kind === 'weapon') {
      const weapon = run.weapons.find(w => w.id === card.id);
      score += weapon ? (weapon.level >= 3 ? 8 : 2) : 7;
    }
    if (card.id === 'regen' && run.hp < run.maxHp * .7) score += 17;
    if (card.id === 'repair') score = run.hp < run.maxHp - 28 ? 70 : 8;
    if (card.id === 'snack') score = run.mass < 60 ? 42 : 10;
    if (run.previewSynergy(card.id)) score += 6;
    if (score > best) { best = score; choice = index; }
  }
  return choice;
}

const cardKey = ({ kind, id }) => kind + '/' + id;

function checkDraft(run) {
  const valid = new Set();
  if (run.level===5) {
    const keys=new Set(run.choices.map(cardKey));
    assert.deepEqual([...keys],Catalog.cores[run.coreId].mods.map(id=>'mod/'+id));
    return {keys,size:3};
  }
  if ([7, 14, 24].includes(run.level)) {
    const available = Object.keys(Catalog.mutations).filter(id => !run.mutations.has(id));
    const keys = new Set(run.choices.map(cardKey));
    assert.equal(run.choices.length, 3);
    assert.equal(keys.size, 3);
    for (const card of run.choices) assert.ok(card.kind === 'mutation' && available.includes(card.id));
    return { keys, size: available.length };
  }
  const unlocked = run.time >= (run.modeId === 'rift' ? 108 : 360);
  const blueprint = MAW.voyages.book.recipes[run.voyage.recipe]?.pair ?? [];
  for (const [id, def] of Object.entries(Catalog.weapons)) {
    const existing = run.weapons.find(w => w.id === id);
    const used=run.weapons.filter(w=>!!Catalog.weapons[w.id].outer===!!def.outer).length;
    if (!existing && used>=(def.outer?3:6)) continue;
    const earlyOuter={storm:'sentry',tide:'seed',drift:'wake'}[run.attuned];
    if ((!def.outer || unlocked || existing || blueprint.includes(id) || id===earlyOuter) && !existing?.evolved) valid.add('weapon/' + id);
  }
  for (const id of Object.keys(Catalog.passives)) {
    if ((run.passives[id] ?? 0) < 5) valid.add('passive/' + id);
  }
  for (const id of Object.keys(Catalog.emergency)) {
    if (id !== 'repair' || Math.ceil(run.hp) < run.maxHp) valid.add('emergency/' + id);
  }
  const keys = new Set(run.choices.map(cardKey));
  assert.equal(keys.size, run.choices.length, 'duplicate cards');
  assert.equal(keys.size, Math.min(3, valid.size), 'draft size');
  for (const key of keys) assert.ok(valid.has(key), 'invalid card ' + key);
  return { keys, size: valid.size };
}

function checkedPick(run, index, facts = { autoFeeds: 0 }) {
  const feeds = facts.autoFeeds;
  const card = run.choices[index], hp = run.hp, mass = run.mass, time = run.time;
  const path = Catalog.pathOf[card.id], points = { ...run.pathPoints };
  if (path) points[path] = Math.min(8, points[path] + 1);
  const match = path && Catalog.paths[path].traits.some(id => run.mutations.has(id) || card.id === id);
  const guard = run.guardPath || (match && points[path] >= 5 ? path : null);
  const awakened = run.awakened || (match && points[path] === 8 ? path : null);
  const heal = guard !== run.guardPath ? Math.round(.18 * run.maxHp) : card.id === 'repair' ? 30 : 0;
  let expected;
  if (card.kind === 'weapon') {
    const w = run.weapons.find(w => w.id === card.id), cap = Catalog.weapons[card.id].damage.length - 1;
    expected = { level: Math.min(cap, (w?.level ?? 0) + 1), evolved: w?.level === cap };
  } else if (card.kind === 'passive') expected = (run.passives[card.id] ?? 0) + 1;
  assert.ok(run.choose(index));
  assert.equal(run.time, time, 'a pick did not step combat');
  if (card.kind === 'weapon') {
    const { level, evolved } = run.weapons.find(w => w.id === card.id);
    assert.deepEqual({ level, evolved }, expected);
  } else if (card.kind === 'passive') assert.equal(run.passives[card.id], expected);
  else if (card.kind === 'mutation') assert.ok(run.mutations.has(card.id));
  else if (card.kind === 'mod') assert.equal(run.mod,card.id);
  assert.equal(run.mass, mass + 40 * (facts.autoFeeds - feeds + (card.id === 'snack' ? 1 : 0)));
  assert.deepEqual(run.pathPoints, points);
  assert.equal(run.guardPath, guard);
  assert.equal(run.awakened, awakened);
  assert.equal(run.hp, Math.min(run.maxHp, hp + heal));
}

function observe(run) {
  const facts = {
    rawUnits: 0, xpSpent: 0, food: 0, rocks: 0, devoured: 0, destroyed: 0, bosses: 0, bounty: 0,
    damage: 0, collapses: 0, chain: 0, volley: 0, casts: 0, drafts: 0, autoFeeds: 0, rerolls: 0,
    rain: [], tide: [], arrivals: [], fronts: [], pulses: [], fleetWarnings: [], reinforcements: 0
  };
  const activeFronts = new Map();
  let acceptingBreach = false;
  run.feed = (value, residue = 0) => {
    facts.rawUnits += Math.round(value * massUnits + residue * massUnits);
    return Run.prototype.feed.call(run, value, residue);
  };
  run.kill = (e, swallowed, delay, fullMotes, angle) => {
    if (!e.dead) {
      if (e.type === 'asteroid') facts.rocks++;
      else if (swallowed && !e.boss) facts.devoured++;
      else facts.destroyed++;
      if (e.boss) facts.bosses++;
      if (e === run.breach?.target) facts.bounty += run.breach.bounty;
      if (swallowed && !e.boss) {
        const raw = e.mass + (e.type === 'volatile' ? 8 : 0);
        const siphon = run.time < run.siphonUntil ? 1.4 : 1;
        facts.food += raw * (1 + .1 * (run.passives.efficiency ?? 0)) * siphon;
        if (run.collapseReady - run.time <= run.collapseReady * Number.EPSILON) {
          const live = run.chainUntil - run.time > run.chainUntil * Number.EPSILON;
          facts.chain = Math.max(facts.chain, live ? run.chain + 1 : 1);
        }
      }
    }
    Run.prototype.kill.call(run, e, swallowed, delay, fullMotes, angle);
  };
  run.hurt = (damage, ...args) => {
    const massBefore = run.mass;
    let spent = 0;
    if (damage > 0 && run.hp > 0 && run.invulnerable <= 0 && !run.shielded && !run.voyage.gridWard) {
      const samples = args[2] && run.voyage.form === 'shell' ? run.voyage.genes.shell : 0;
      const reduced = samples >= 45 ? .45 : samples >= 15 ? .6 : samples >= 3 ? .75 : 1;
      let loss = reduced === 1 ? damage : Math.max(1, Math.round(damage * reduced));
      if (args[2] && run.perks.buffer) loss *= .85;
      if (run.coreId === 'quasar' && massBefore >= 150 && ['orb', 'fan', 'mirror'].includes(args[3])) {
        spent = 8;
        loss /= 2;
      }
      facts.damage += Math.min(loss, run.hp);
    }
    Run.prototype.hurt.call(run, damage, ...args);
    if (run.coreId === 'quasar') near(run.mass, massBefore - spent, 'projectile guard cost');
  };
  run.beginCollapse = () => {
    assert.ok(run.collapseReady - run.time <= run.collapseReady * Number.EPSILON);
    assert.ok(run.chain >= run.chainGoal && run.chainUntil - run.time > run.chainUntil * Number.EPSILON);
    facts.collapses++;
    Run.prototype.beginCollapse.call(run);
  };
  run.checkDraft = () => {
    let { level, xp } = run;
    const mass = run.mass, until = run.overdriveUntil;
    // Predict automatic upgrades from the remaining pool, independently of the engine's choices.
    const automatic = xp >= xpCost(level) && run.modeId === 'endless' && run.time >= 600 &&
      Math.ceil(run.hp) === run.maxHp && Object.keys(Catalog.passives).every(id => run.passives[id] === 5) &&
      run.weapons.length===9 && run.weapons.every(w=>w.evolved);
    let feeds = 0;
    if (run.time >= draftTime(level)) while (xp >= xpCost(level)) {
      facts.xpSpent += xpCost(level);
      xp -= xpCost(level++);
      if (!automatic) break;
      feeds++;
    }
    Run.prototype.checkDraft.call(run);
    assert.equal(run.level, level);
    assert.equal(run.xp, xp);
    if (feeds) {
      facts.autoFeeds += feeds;
      assert.equal(run.phase, 'running');
      assert.equal(run.mass, mass + 40 * feeds);
      assert.equal(run.overdriveUntil, Math.max(until, run.time) + 8 * feeds);
    }
  };
  run.spawn = (type, x, y, elite) => {
    const enemy = Run.prototype.spawn.call(run, type, x, y, elite);
    if (enemy?.boss) facts.arrivals.push({ type, time: run.time, hp: enemy.maxHp });
    return enemy;
  };
  run.spawnMassRain = rain => {
    if (rain.batch === 0) facts.rain.push({ time: run.time, until: rain.until, drops: [] });
    facts.rain.at(-1).drops.push(run.time);
    const rocks = run.enemies.length, motes = run.motes.length;
    Run.prototype.spawnMassRain.call(run, rain);
    assert.equal(run.enemies.length - rocks, rocks < 400 ? 1 : 0);
    assert.equal(run.motes.length - motes, Math.min(2, 260 - motes));
  };
  run.updateBreach = () => {
    acceptingBreach = true;
    Run.prototype.updateBreach.call(run);
    acceptingBreach = false;
  };
  run.pincer = count => {
    const occupied = run.fronts.length;
    const started = Run.prototype.pincer.call(run, count);
    assert.equal(started, occupied === 0);
    if (!acceptingBreach) facts.pulses.push(run.time);
    if (started) {
      assert.equal(run.fronts.length, 2);
      for (const front of run.fronts) {
        const timing = { warned: run.time, at: front.at };
        activeFronts.set(front, timing);
        facts.fronts.push(timing);
      }
    }
    return started;
  };
  run.launchFleet = (front, count, assault, light) => {
    if (assault) {
      const timing = activeFronts.get(front);
      assert.equal(timing.launch, undefined, 'pincer launched a front twice');
      timing.launch = run.time;
    } else if (run.waveTime >= 180) facts.reinforcements++;
    Run.prototype.launchFleet.call(run, front, count, assault, light);
  };
  run.warn = (title, sub, options) => {
    if (!options?.boss && !options?.sector) facts.fleetWarnings.push([title(), run.time]);
    Run.prototype.warn.call(run, title, sub, options);
  };
  return { facts, activeFronts };
}

function assertFields(object, keys, label) {
  for (const key of keys) {
    if (!Number.isFinite(object[key])) assert.fail(label + '.' + key + ' was ' + object[key]);
  }
}

function near(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-10,
    label + ' expected ' + expected + ', got ' + actual);
}

function checkTideStats(run, stats, mass, active) {
  const pull = Math.min(320, 90 * (mass / 100) ** .33 * run.core.pull *
    (1 + .12 * (run.passives.horizon ?? 0)) * (1 + .08 * (run.upgrades.horizon ?? 0)));
  const evaporation = Math.min(.02, .008 + .000004 * mass) * run.core.evaporation *
    (1 - .12 * (run.passives.shield ?? 0));
  assert.equal(stats.pull, active ? pull * 1.35 : pull, 'pull at tide boundary');
  assert.equal(stats.evaporation, active ? evaporation * 1.5 : evaporation, 'evaporation at tide boundary');
}

function checkpoint(run, scene, facts) {
  const { hp, maxHp, mass, xp, level, time } = run;
  assertFields(run, ['x', 'y', 'facingX', 'facingY', 'angle', 'outerAngle', 'mass', 'hp', 'maxHp', 'xp', 'level', 'time', 'consumed'], 'core');
  assert.ok(run.x >= 0 && run.x <= WIDTH && run.y >= 0 && run.y <= HEIGHT, 'core stays in the arena');
  assert.ok(mass >= .001 && hp >= 0 && hp <= maxHp && maxHp > 0 && xp >= 0);
  if (time >= draftTime(level) && run.phase === 'running') assert.ok(xp < xpCost(level), 'eligible XP must reach a draft');
  assert.equal(level, 1 + facts.drafts + facts.autoFeeds);
  assert.equal(run.mutations.size, [7, 14, 24].filter(mark => level >= mark).length);
  near(run.consumed, facts.rawUnits / massUnits, 'raw mass collected');
  near(xp + facts.xpSpent, facts.rawUnits / massUnits * xpFactors[run.modeId], 'XP earned and spent');
  const stats = run.stats();
  assertFields(stats, ['speed', 'core', 'pull', 'evaporation'], 'flight stats');
  checkTideStats(run, stats, mass, run.gravityTideActive);

  for (const e of run.enemies) assertFields(e, ['x', 'y', 'speed', 'angle', 'hp', 'maxHp'], e.type);
  for (const p of run.shots) {
    assertFields(p, ['x', 'y', 'speed', 'angle', 'life', 'damage'], p.kind);
    // Collapse emits after projectile movement. Until its first move, speed and angle hold its velocity.
    if (p.vx !== undefined || p.vy !== undefined) assertFields(p, ['vx', 'vy'], p.kind);
  }
  for (const p of run.hostile) assertFields(p, ['x', 'y', 'vx', 'vy', 'life', 'damage'], 'hostile orb');
  for (const m of run.motes) assertFields(m, ['x', 'y', 'vx', 'vy', 'age', 'value'], 'mote');
  for (const array of [run.effects, run.zones, run.bossWaves, run.volatileFuses, run.fronts]) {
    for (const effect of array) {
      assertFields(effect, ['x', 'y'], effect.kind ?? 'hazard');
      for (const coordinate of ['x2', 'y2', 'dx', 'dy']) {
        if (coordinate in effect) assertFields(effect, [coordinate], effect.kind);
      }
    }
  }
  for (const wave of run.bossWaves) {
    assertFields(wave, ['radius', 'opening'], 'nova wave');
    assert.ok(wave.radius < 365, 'expired nova wave');
  }
  for (let i = 0; i < scene.particles.count; i++) {
    assertFields(scene.particles.items[i], ['x', 'y', 'vx', 'vy', 'age', 'life'], 'particle');
  }
  for (let i = 0; i < scene.flares.count; i++) assertFields(scene.flares.items[i], ['x', 'y', 'age', 'life'], 'flare');
  if (run.visibleBanner) assert.ok(run.visibleBanner.until > time, 'expired warning displayed');
  const bosses = run.enemies.filter(e => e.boss && !e.dead);
  assert.equal(bosses.length, facts.arrivals.length - facts.bosses);
  if (run.bossWarning?.until > time) assert.ok(bosses.some(e => e.id >= run.bossWarning.firstBoss));
  assert.ok(run.chain >= 0 && run.chain < run.chainGoal);
  assert.ok(run.rerolls >= 0 && Number.isInteger(run.rerolls));
  assert.equal(run.starburst !== null, run.weapons.some(w => w.evolved));
  if (run.starburst !== null) assert.ok(Number.isInteger(run.starburst) && run.starburst >= 0 && run.starburst <= MAW.STARBURST.charge);
  assert.ok(Number.isInteger(run.starbursts) && run.starbursts >= 0 && run.starbursts <= facts.casts);
  const slots = run.weapons.map(w => Number(!!Catalog.weapons[w.id].outer) + '/' + w.slot);
  assert.equal(new Set(slots).size, slots.length);
  for (const w of run.weapons) {
    const cap = Catalog.weapons[w.id].damage.length - 1;
    assert.ok(Number.isInteger(w.level) && w.level >= 1 && w.level <= cap && (!w.evolved || w.level === cap));
    assert.ok(w.slot>=0 && w.slot<(Catalog.weapons[w.id].outer?3:6),w.id);
  }
  for (const [id, rank] of Object.entries(run.passives)) {
    assert.ok(Object.hasOwn(Catalog.passives, id) && Number.isInteger(rank) && rank >= 1 && rank <= 5);
  }

  const kills = facts.rocks + facts.devoured + facts.destroyed;
  const previous = { bestTime: Math.floor(time) + 1, bestKills: Math.max(0, kills - 1), bestLevel: level };
  const result = UI.summarizeRun(run, previous);
  assert.equal(result.time, Math.floor(time));
  assert.equal(result.phase, run.phase);
  assert.equal(result.level, level);
  assert.equal(result.starbursts, run.starbursts);
  assert.deepEqual(result.previous, previous);
  assert.deepEqual(result.best, { ...previous, bestKills: kills });
  assert.deepEqual([result.kills, result.enemiesDevoured, result.enemiesDestroyed, result.bossKills],
    [kills, facts.devoured, facts.destroyed, facts.bosses]);
  assert.deepEqual([result.collapses, result.longestChain, result.bestVolley], [facts.collapses, facts.chain, facts.volley]);
  near(result.massDevoured, facts.food, 'mass credited from devours');
  near(result.damageTaken, facts.damage, 'accepted hull damage');
  const rewards = { mass: Math.floor(facts.rawUnits / (100 * massUnits)), time: 2 * Math.floor(time / 60),
    bosses: facts.bosses * 5, bounty: facts.bounty };
  assert.deepEqual(result.rewards, { ...rewards, total: Object.values(rewards).reduce((sum, n) => sum + n, 0) });
}

function checkSchedules(run, facts, dt) {
  const rift = run.modeId === 'rift', endless = run.modeId === 'endless';
  function onStep(actual, due, label) {
    assert.ok(actual >= due - 1e-8 && actual <= due + dt + 1e-8, label + ' expected ' + due + ', got ' + actual);
  }

  const rain = rift ? [92] : [132];
  const tide = rift ? [123] : [303];
  const bosses = rift ? [[81, 'knight'], [153, 'dwarf']] : [[270, 'knight'], [510, 'dwarf']];
  if (endless) {
    rain.push(675, 825, 975, 1125);
    tide.push(711, 861, 1011, 1161);
    bosses.push([660, 'knight'], [810, 'dwarf'], [960, 'knight'], [960, 'knight'], [1110, 'dwarf'], [1110, 'knight']);
  }
  assert.equal(facts.rain.length, rain.length);
  for (const [index, event] of facts.rain.entries()) {
    onStep(event.time, rain[index], 'Mass Rain start');
    assert.equal(event.until - event.time, 15);
    onStep(event.end, event.until, 'Mass Rain expiry');
    assert.equal(event.drops.length, 10);
    event.drops.forEach((time, batch) => onStep(time, event.time + batch * 1.5, 'Mass Rain drop'));
  }
  assert.deepEqual(facts.tide.map(t => t.active), tide.flatMap(() => [true, false]));
  for (const [index, mark] of tide.entries()) {
    const start = facts.tide[2 * index], end = facts.tide[2 * index + 1];
    onStep(start.time, mark, 'Gravity Tide start');
    assert.equal(start.until - start.time, 20);
    onStep(end.time, start.until, 'Gravity Tide expiry');
  }
  assert.equal(facts.arrivals.length, bosses.length);
  facts.arrivals.forEach(({ type, time, hp }, index) => {
    const [mark, boss] = bosses[index];
    assert.equal(type, boss);
    onStep(time, mark, 'boss arrival');
    const scaled = endless ? 1 + Math.max(0, (time - 600) / 180) * .65 : 1;
    near(hp, (type === 'knight' ? 900 : 3000) * (rift ? .55 : 1) * scaled, 'boss health');
  });

  for (const [key, marks] of [
    ['bannerSwarmTitle', rift ? [13.5, 34.5] : [45, 115]],
    ['bannerFleetTitle', [rift ? 54 : 180]],
    ['bannerShrinkTitle', [rift ? 162 : 540]]
  ]) {
    const actual = facts.fleetWarnings.filter(([title]) => title === I18n.t(key));
    assert.equal(actual.length, marks.length, key);
    actual.forEach(([, time], index) => onStep(time, marks[index], key));
  }
  const pulses = [165, 207, 249, 291, 333, 365, 397, 429, 461, 493];
  for (let t = pulses.at(-1) + (rift ? 30 : 21); t <= (endless ? 1200 : 600); t += rift ? 30 : 21) pulses.push(t);
  const opening = rift ? [7, 20, 32, 42] : [9, 33, 57, 82, 109, 134];
  const schedule = opening.concat(pulses.map(t => t * (rift ? .3 : 1)));
  assert.equal(facts.pulses.length, schedule.length);
  facts.pulses.forEach((time, index) => onStep(time, schedule[index], 'scheduled pincer'));
  assert.ok(facts.reinforcements > 0, 'post-opening fleet reinforcements');
  assert.ok(facts.fronts.length >= facts.pulses.length);
  for (const front of facts.fronts) {
    near(front.at - front.warned, 1.35, 'pincer warning lead');
    if (front.at <= run.time) onStep(front.launch, front.at, 'pincer launch');
    const expiry = front.at + 615 / 445;
    if (expiry <= run.time) onStep(front.end, expiry, 'pincer expiry');
  }
  assert.equal(run.massRain, null);
  assert.equal(run.gravityTideActive, false);
  assert.equal(run.outerUnlocked, true);
  assert.ok(run.bounds().left > 0);
}

function snapshot(run, scene) {
  return createHash('sha256').update(JSON.stringify([
    run.time, run.phase, run.x, run.y, run.mass, run.hp, run.xp, run.level, run.consumed, run.kills, run.metrics,
    run.weapons, run.passives, [...run.synergies], run.rerolls, run.choices, run.chain, run.collapse, run.breach,
    run.pathPoints, run.guardPath, run.awakened, run.pathDistance, run.stormAt, run.tideAt,
    [...run.mutations], run.trailDistance, run.echoAt, run.polarisAt, run.shellAt, run.relay, run.relays, run.starburst, run.starbursts,
    run.mod, run.modCharge, run.modReady, run.catchAt, run.invulnerable, run.voyage.pinned,
    run.massRain, run.gravityTideUntil, run.nextEndlessBoss, run.nextEvent(), run.enemies, run.shots,
    run.hostile, run.motes, run.effects, run.zones, run.volatileFuses, run.bossWaves, run.fronts,
    scene.particles.items.slice(0, scene.particles.count)
  ])).digest('hex');
}

function fly({ mode, core, seed, dt = .05, prepared = false, replay = false }) {
  const run = new Run(core, archive, seeded(seed), mode);
  assert.equal(run.time, 0);
  assert.deepEqual([run.massRain, run.gravityTideActive, run.breach, run.anomaly, run.visibleBanner],
    [null, false, null, null, null]);
  assert.deepEqual([run.fronts, run.bossWaves, run.volatileFuses], [[], [], []]);
  assert.deepEqual(run.nextEvent(), { id: 'pincer', at: mode === 'rift' ? 7 : 9 });
  run.time = mode === 'rift' ? 7 : 33;
  assert.deepEqual(run.nextEvent(), { id: 'swarm', at: mode === 'rift' ? 13.5 : 45 });
  run.time = 0;
  const scene = Object.create(Scene.prototype);
  scene.resetJuice();
  scene.setPresentation('high', true);
  if (prepared) {
    // Provision a partial build before launch to reach late waves with each scripted core.
    run.passives.regen = 5;
    run.passives.speed = 2;
    if (!run.hasOwned('pulse')) run.addWeapon('pulse');
    run.weapons.find(w => w.id === 'pulse').level = 3;
  }
  const { facts, activeFronts } = observe(run);
  const random = seeded(seed ^ 0xa591), snapshots = [], picked = new Set();
  const peaks = { enemies: 0, shots: 0, hostile: 0, motes: 0, particles: 0, flares: 0, effects: 0, zones: 0 };
  const target = durations[mode], frames = Math.round(target / dt);
  const unlock = mode === 'rift' ? 108 : 360;
  // Reassess the route more frequently on Rift's compressed wave clock.
  const steeringCadence = Math.round((mode === 'rift' ? .2 : .25) / dt);
  const skillCadence = Math.round(.5 / dt), samplingCadence = Math.round(15 / dt);
  let aim = headings[0], minHull = run.hp;
  checkpoint(run, scene, facts);
  for (let frame = 0; frame < frames; frame++) {
    if (run.phase !== 'running') break;
    if (frame % steeringCadence === 0) aim = steer(run);
    const ready = run.activeRemaining, activeDeadline = run.activeReady;
    let kills = run.kills;
    // At full hull White Hole can still fire Starburst or clear incoming projectiles.
    if (frame % skillCadence === 0 && (core !== 'whitehole' || run.starburstReady || run.hp < run.maxHp - 7 ||
        run.hostile.some(p => (p.x-run.x)**2+(p.y-run.y)**2<100**2))) {
      run.triggerActive(...aim);
      facts.volley = Math.max(facts.volley, run.kills - kills);
    }
    kills = run.kills;
    const mass = run.mass, rain = run.massRain, tide = run.gravityTideActive;
    run.step(dt, ...aim);
    // These runs audit the original encounter clocks and mass ledger. Take
    // the safe passage. Sector and contract flights have their own tests.
    if (run.phase==='course') assert.ok(run.chooseCourse(2));
    assert.equal(run.outerUnlocked, run.time >= unlock);
    facts.volley = Math.max(facts.volley, run.kills - kills);
    if (run.activeReady > activeDeadline) facts.casts++;
    else assert.ok(run.activeRemaining <= ready + 1e-9, 'cooldown grew without a cast');
    if (rain && !run.massRain) facts.rain.at(-1).end = run.time;
    if (tide !== run.gravityTideActive) {
      facts.tide.push({ active: run.gravityTideActive, time: run.time, until: run.gravityTideUntil });
      checkTideStats(run, run.stepStats, mass, run.gravityTideActive);
    }
    for (const [front, timing] of activeFronts) {
      if (!run.fronts.includes(front)) { timing.end = run.time; activeFronts.delete(front); }
    }
    scene.sync(run, dt);
    assert.ok(run.sounds.length <= 24);
    run.sounds.length = 0;
    minHull = Math.min(minHull, run.hp);
    peaks.enemies = Math.max(peaks.enemies, run.enemies.length);
    peaks.shots = Math.max(peaks.shots, run.shots.length);
    peaks.hostile = Math.max(peaks.hostile, run.hostile.length);
    peaks.motes = Math.max(peaks.motes, run.motes.length);
    peaks.particles = Math.max(peaks.particles, scene.particles.count);
    peaks.flares = Math.max(peaks.flares, scene.flares.count);
    peaks.effects = Math.max(peaks.effects, run.effects.length);
    peaks.zones = Math.max(peaks.zones, run.zones.length);

    while (run.phase === 'draft') {
      const { keys, size } = checkDraft(run);
      facts.drafts++;
      const rerolls = run.rerolls;
      assert.equal(run.canReroll(), rerolls > 0 && size > keys.size);
      if (run.canReroll() && (facts.drafts % 4 === 0 || random() < .15)) {
        assert.ok(run.rerollDraft());
        assert.equal(run.rerolls, rerolls - 1);
        const fresh = [...checkDraft(run).keys].filter(key => !keys.has(key));
        assert.equal(fresh.length, Math.min(run.choices.length, size - keys.size));
        facts.rerolls++;
      }
      const index = preferredCard(run, random);
      picked.add(cardKey(run.choices[index]));
      checkedPick(run, index, facts);
    }
    if ((frame + 1) % samplingCadence === 0) {
      checkpoint(run, scene, facts);
      if (replay) snapshots.push(snapshot(run, scene));
    }
  }
  checkpoint(run, scene, facts);
  const summary = { mode, core, seed, dt, prepared, time: run.time, phase: run.phase,
    level: run.level, kills: run.kills, bosses: facts.bosses, bounty: facts.bounty, casts: facts.casts,
    rerolls: facts.rerolls, autoFeeds: facts.autoFeeds, collapses: facts.collapses, starbursts: run.starbursts, minHull, peaks };
  assert.equal(run.time, target, JSON.stringify(summary));
  assert.equal(run.phase, mode === 'endless' ? 'running' : 'won');
  assert.ok(facts.drafts > 10 && facts.casts > 5 && facts.rerolls > 0 && run.kills > 100, 'pilot exercised combat and drafts');
  assert.ok(peaks.particles > 0 && peaks.flares > 0, 'feedback was exercised');
  const limits = { enemies: mode === 'endless' ? 409 : 403, shots: 256, hostile: 220, motes: 260,
    particles: 224, flares: 28, effects: 180, zones: 48 };
  for (const [kind, peak] of Object.entries(peaks)) assert.ok(peak <= limits[kind], kind + ' peak ' + peak);
  checkSchedules(run, facts, dt);
  return { summary, snapshots, picked: [...picked].sort() };
}

const representative = {
  survival: { core: 'singularity', seed: 42 },
  rift: { core: 'wormhole', seed: 9001, dt: 1 / 60 },
  endless: { core: 'binary', seed: 42, dt: .1, prepared: true }
};

for (const mode of Object.keys(durations)) {
  if (!wide && mode === 'rift') continue;
  test('scripted ' + mode + ' flights reach the full clock with bounded combat and scheduled events', async t => {
    t.mock.method(Math, 'random', () => assert.fail('seeded gameplay called Math.random'));
    const scenarios = wide
      ? Object.keys(Catalog.cores).flatMap(core => [42, 9001].map(seed => ({ core, seed, prepared: true })))
      : [representative[mode]];
    const picked = new Set();
    for (const scenario of scenarios) {
      await t.test(scenario.core + ' seed ' + scenario.seed, flight => {
        const result = fly({ mode, ...scenario });
        for (const card of result.picked) picked.add(card);
        flight.diagnostic(JSON.stringify(result.summary));
      });
    }
    if (wide) {
      t.diagnostic('Distinct cards picked in ' + mode + ' = ' + picked.size);
      for (const id of Object.keys(Catalog.weapons)) assert.ok(picked.has('weapon/'+id), mode+' did not exercise '+id);
    }
  });
}

test('a full Rift flight can take both routes, sign contracts, claim both relics and clear the final surge', () => {
  const r = new Run('singularity', {}, seeded(42), 'rift');
  const voyage = r.voyage, pick = seeded(557), chart = voyage.opening.slice();
  const seen = [], waves = new Set();
  let aim = [1, 0], killsAt30 = 0, killsAt150 = 0;
  for (let i = 0; i < 3600 && r.phase === 'running'; i++) {
    if (i % 4 === 0) aim = steer(r);
    if (i % 10 === 0) r.triggerActive(...aim);
    r.step(.05, ...aim);
    r.impacts.clear();
    r.sounds.length = 0;
    if (i === 599) killsAt30 = r.kills;
    if (i === 2999) killsAt150 = r.kills;
    for (const e of r.enemies) if (e.guardian) waves.add(e.id);
    while (r.phase === 'course' || r.phase === 'draft') {
      if (r.phase === 'draft') {
        checkDraft(r);
        checkedPick(r, preferredCard(r, pick));
        continue;
      }
      const { kind, options } = voyage.offer;
      const time = r.time;
      seen.push(kind);
      if (kind === 'route' && voyage.stage === 1) assert.deepEqual(options, chart);
      const deal = options.findIndex(id => id === 'tithe' || id === 'copies');
      assert.ok(r.chooseCourse(kind === 'deal' ? (deal < 0 ? 2 : deal) : 0));
      assert.equal(r.time, time);
    }
  }
  assert.equal(r.phase, 'won');
  assert.equal(r.time, 180);
  assert.equal(new Set(voyage.trail).size, 2);
  for (const kind of ['route', 'deal', 'relic']) assert.equal(seen.filter(x => x === kind).length, 2);
  assert.equal(waves.size, 2);
  assert.equal(voyage.slain, 2);
  assert.equal(voyage.relics.size, 2);
  assert.ok(voyage.contracts.size > 0);
  assert.equal(voyage.fusions.length, 2);
  assert.ok(voyage.unlocks(r).includes('ace'));
  assert.ok(killsAt30 > 0 && killsAt150 > killsAt30 && r.kills - killsAt150 > killsAt30);
});

test('the pilot turns away from a hunter bolt even when it crosses the route to food', () => {
  const run = new Run('whitehole', {}, () => .5, 'rift');
  run.enemies.length = run.weapons.length = 0;
  run.spawnCredit = -10000;
  run.nextFleet = Infinity;
  run.spawn('asteroid', run.x + 200, run.y);
  run.hostileOrb(run.x + 140, run.y, Math.PI, 175, Math.round(run.maxHp * MAW.SPITTER.fanDamage), 'fan');
  const heading = steer(run);
  for (let i = 0; i < 33; i++) run.step(1/60, ...heading);
  assert.equal(run.hp, run.maxHp);
});

test('the pilot can abandon a nearby asteroid to clear both incoming pincer lanes', () => {
  const run = new Run('wormhole', {}, () => .5, 'rift');
  run.enemies.length = 0;
  run.nextFleet = Infinity;
  run.spawnCredit = -10000;
  run.facingX = Math.cos(1.16); run.facingY = Math.sin(1.16);
  run.pincer(1);
  run.spawn('asteroid', run.x + 220, run.y);
  assert.equal(run.inPincer, true);
  const heading = steer(run);
  for (let i = 0; i < 30; i++) run.step(1/60, ...heading);
  assert.equal(run.inPincer, false);
  for (let i = 0; i < 150; i++) run.step(1/60);
  assert.equal(run.hp, run.maxHp);
  assert.ok(run.overdriveUntil > run.time);
});

test('a full seeded Rift flight reproduces every checkpoint in a fresh run in the same process', t => {
  t.mock.method(Math, 'random', () => assert.fail('seeded gameplay called Math.random'));
  const setup = { mode: 'rift', ...representative.rift, replay: true };
  const first = fly(setup), second = fly(setup);
  assert.deepEqual(second, first);
  t.diagnostic(JSON.stringify(first.summary));
});

test('every last regular or emergency draft choice can lead to a playable maxed build', () => {
  for (const first of ['regen', 'repair', 'snack']) {
    const run = new Run('singularity', archive, seeded(42), 'endless');
    run.time = 361;
    run.level = 102;
    run.hp -= 47;
    for (const [id, def] of Object.entries(Catalog.weapons)) {
      if (!run.hasOwned(id) && !run.addWeapon(id)) continue;
      Object.assign(run.weapons.find(w => w.id === id), { level: def.damage.length - 1, evolved: true });
    }
    for (const id of Object.keys(Catalog.passives)) run.passives[id] = id === 'regen' ? 4 : 5;
    run.syncSynergies(true);
    run.xp = [102, 103, 104, 105].reduce((total, level) => total + xpCost(level), 0) - 1;
    run.drop(run.x, run.y, 2);
    run.step(1 / 60);
    assert.equal(run.phase, 'draft');
    assert.deepEqual(checkDraft(run).keys, new Set(['passive/regen', 'emergency/repair', 'emergency/snack']));
    checkedPick(run, run.choices.findIndex(card => card.id === first));
    if (first !== 'regen') checkedPick(run, run.choices.findIndex(card => card.id === 'regen'));

    for (const id of (first === 'regen' ? ['snack', 'repair', 'snack'] : ['snack', 'repair'])) {
      assert.equal(run.phase, 'draft');
      assert.deepEqual(checkDraft(run).keys, new Set(['emergency/snack', 'emergency/repair']));
      const rerolls = run.rerolls;
      assert.equal(run.rerollDraft(), false);
      assert.equal(run.rerolls, rerolls);
      checkedPick(run, run.choices.findIndex(card => card.id === id));
    }
    assert.equal(run.phase, 'running');
    assert.equal(run.level, 106);
    near(run.xp, 1.7, 'XP carried through chained maxed drafts');
    const start = run.time, kills = run.kills;
    for (let i = 0; i < 600; i++) run.step(1 / 60, ...headings[Math.floor(i / 60)]);
    near(run.time, start + 10, 'maxed build keeps stepping');
    assert.ok(run.kills > kills);
  }
});

test('each catalog card can be chosen from a normal engine draft', () => {
  for (const [kind, cards] of [['weapon', Catalog.weapons], ['passive', Catalog.passives], ['emergency', Catalog.emergency]]) {
    for (const id of Object.keys(cards)) {
      const run = new Run('singularity', {}, seeded(42));
      run.time = 360;
      if (id === 'repair') run.hp -= 30;
      run.xp = xpCost(1);
      run.checkDraft();
      let index = run.choices.findIndex(card => card.kind === kind && card.id === id);
      for (let draw = 0; index < 0 && draw < 200; draw++) {
        run.choices = run.makeDraft();
        index = run.choices.findIndex(card => card.kind === kind && card.id === id);
      }
      assert.ok(index >= 0, kind + '/' + id + ' was offered');
      checkDraft(run);
      checkedPick(run, index);
      assert.equal(run.phase, 'running');
    }
  }
});

test('evaporation and an attached leech stop at the mass floor through a Gravity Tide', () => {
  const run = new Run('quasar', {}, seeded(42));
  run.director = () => {};
  run.enemies.length = run.weapons.length = 0;
  run.mass = .00100001;
  run.time = 302.95;
  run.step(.05);
  assert.equal(run.gravityTideActive, true);
  assert.equal(run.mass, .001);
  const leech = run.spawn('leech', run.x + 11, run.y);
  for (let frame = 0; frame < 400; frame++) {
    run.step(.05);
    assert.equal(run.mass, .001);
  }
  assert.equal(leech.attached, true);
  assert.equal(run.gravityTideActive, false);
  assert.equal(run.phase, 'running');
});
