const test = require('node:test');
const assert = require('node:assert/strict');
const { Run, WIDTH, HEIGHT, CHAIN } = require('../engine.js');
const catalog = require('../catalog.js');
const disk = require('../disk.js');

function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function quietRun(core = 'singularity', upgrades = {}, mode = 'survival') {
  const g = new Run(core, upgrades, makeRng(239), mode);
  g.enemies = [];
  g.weapons = [];
  g.spawnCredit = -10000;
  return g;
}

const step = (g, frames, mx = 0, my = 0) => {
  for (let i = 0; i < frames; i++) g.step(1 / 60, mx, my);
};

function assertFiniteRun(g, label = '') {
  for (const k of ['x', 'y', 'hp', 'maxHp', 'mass', 'xp', 'time', 'consumed']) {
    assert.ok(Number.isFinite(g[k]), `${label} run.${k} is not finite: ${g[k]}`);
  }
  for (const e of g.enemies) {
    assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.hp), `${label} enemy NaN`);
  }
  for (const p of g.shots) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.angle), `${label} shot NaN`);
  }
  for (const h of g.hostile) {
    assert.ok(Number.isFinite(h.x) && Number.isFinite(h.y), `${label} hostile NaN`);
  }
  for (const m of g.motes) {
    assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.value), `${label} mote NaN`);
  }
  for (const f of g.effects) {
    assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.age), `${label} effect NaN`);
  }
}

test('all 8 core actives enforce cooldowns, pause guards, and unique mechanics without NaN', () => {
  for (const coreId of Object.keys(catalog.cores)) {
    const g = quietRun(coreId);
    g.phase = 'paused';
    assert.equal(g.triggerActive(), false, `${coreId} must not fire while paused`);
    g.phase = 'running';
    assert.equal(g.triggerActive(), true, `${coreId} should fire when ready`);
    assert.equal(g.triggerActive(), false, `${coreId} must respect cooldown immediately after firing`);
    assert.ok(g.activeStatus().remaining > 0, `${coreId} activeStatus should report positive cooldown`);
    assertFiniteRun(g, coreId);
  }
});

test('singularity active pulls rocks in, protects player from pulled foes, flashes surviving heavies, and snapshots splitters', () => {
  const g = quietRun('singularity');
  const rock = g.spawn('asteroid', g.x + 110, g.y);
  const drifter = g.spawn('drifter', g.x + 85, g.y);
  const husk = g.spawn('husk', g.x + 95, g.y);
  const splitter = g.spawn('splitter', g.x + 75, g.y + 30);
  splitter.hp = 10; // dies immediately to tidal hit and spawns 3 swarmers

  assert.equal(g.triggerActive(), true);
  // Splitter's 3 freshly spawned swarmers must NOT be hit/killed on the same wave
  const swarmers = g.enemies.filter(e => e.type === 'swarmer' && !e.dead);
  assert.equal(swarmers.length, 3, 'splitter children should survive activation frame');
  // Drifter (22 HP) should be cleanly swallowed
  assert.equal(drifter.dead, true);
  // Surviving husk should be outside contact radius and visibly flashed
  assert.equal(husk.dead, false);
  assert.ok(husk.flash > 0, 'surviving heavy enemy should get hit-flash');
  assert.ok(Math.hypot(husk.x - g.x, husk.y - g.y) >= g.stats().core + husk.r + 18);
  // Harmless asteroid should pull right into core
  assert.ok(Math.hypot(rock.x - g.x, rock.y - g.y) < 5);
  // Contact with a ship we pulled cannot hurt us for the duration of the boost.
  step(g, 40);
  assert.equal(g.hp,g.maxHp);
  assert.ok(g.activeBuff().some(b => b.id === 'shredBoost'));
  step(g, 31);
  assert.equal(g.hp,g.maxHp);
  assert.ok(g.invulnerable<=0);
  g.hurt(8,0,0,null,'orb');
  assert.equal(g.hp,g.maxHp-8,'unrelated hazards are still live');
});

test('pulsar active fires full twin beams even with (0,0) input, deduplicates side targets, and grants speed boost', () => {
  const g = quietRun('pulsar');
  const baseSpeed = g.stats().speed;
  const front = g.spawn('husk', g.x + 180, g.y);
  const back = g.spawn('husk', g.x - 180, g.y);
  const side = g.spawn('husk', g.x, g.y + 8); // straddles along === 0
  front.hp = back.hp = side.hp = 500;

  assert.equal(g.triggerActive(0, 0), true);
  const lances = g.effects.filter(f => f.kind === 'lance');
  assert.equal(lances.length, 2);
  for (const b of lances) {
    assert.ok(Math.hypot(b.x2 - b.x, b.y2 - b.y) > 300, 'twin beams must not be zero-length');
  }
  assert.ok(front.hp < 500 && back.hp < 500, 'both forward and reverse beams must hit');
  assert.equal(front.hp, side.hp, 'enemy on along===0 must not be double-damaged by twin beams');
  assert.ok(g.stats().speed > baseSpeed * 1.35, 'pulsar active must boost speed');
  assert.ok(g.activeBuff().some(b => b.id === 'speedBoost'));
});

test('quasar active safely handles low mass, clears hostile bullets, and hits nearby foes', () => {
  const g = quietRun('quasar');
  g.mass = 30;
  g.hostileOrb(g.x + 100, g.y, 0, 0, 10);
  g.hostileOrb(g.x + 320, g.y, 0, 0, 10);
  const foe = g.spawn('husk', g.x + 150, g.y);
  assert.equal(g.triggerActive(), true);
  assert.equal(g.mass, 30, 'low-mass quasar should not lose mass below 50');
  assert.equal(g.hostile[0].life, 0, 'nearby hostile orb must be cleared');
  assert.ok(g.hostile[1].life > 0, 'far hostile orb stays alive');
  assert.ok(foe.hp < foe.maxHp);

  const g2 = quietRun('quasar');
  assert.equal(g2.mass, 150);
  g2.triggerActive();
  assert.equal(g2.mass, 136, 'normal quasar blast costs 14 mass');
});

test('magnetar active chains lightning and gives pure magnet vacuum without undocumented +40% mass bonus', () => {
  const g = quietRun('magnetar');
  for (let i = 0; i < 6; i++) g.spawn('husk', g.x + 60 + i * 35, g.y);
  const baseMag = g.stats().magnet;
  assert.equal(g.triggerActive(), true);
  assert.ok(g.effects.filter(f => f.kind === 'bolt').length >= 6);
  assert.ok(g.stats().magnet > baseMag * 4, 'magnet radius must scale up');
  assert.ok(g.activeBuff().some(b => b.id === 'magnetBoost'));
  assert.ok(!g.activeBuff().some(b => b.id === 'siphon'), 'magnetar must not hijack anomaly siphon pill');

  const massBefore = g.mass;
  g.feed(10);
  assert.equal(g.mass - massBefore, 10, 'magnetar active should not add undocumented +40% siphon mass');
});

test('binary active matches 2.4x rotation text and snaps slow weapon cooldowns immediately', () => {
  const g = quietRun('binary');
  g.addWeapon('comet');
  g.weapons[0].cooldown = 1.9;
  const baseRot = g.stats().rotation;
  assert.equal(g.triggerActive(), true);
  assert.ok(Math.abs(g.stats().rotation / baseRot - 2.4) < 1e-9, 'overdrive must match advertised 2.4x');
  assert.ok(g.weapons[0].cooldown <= 0.14, 'slow weapon cooldown should immediately compress on overdrive');
});

test('whitehole active heals, clears bullets, clamps knocked foes inside arena corners, and detaches leeches', () => {
  const g = quietRun('whitehole');
  g.hp = 60;
  const b = g.bounds();
  g.x = b.left + 25;
  g.y = b.top + 25;
  const foe = g.spawn('drifter', g.x - 10, g.y - 10);
  const leech = g.spawn('leech', g.x + 25, g.y);
  leech.attached = true;
  g.hostileOrb(g.x + 80, g.y, 0, 0, 10);

  assert.equal(g.triggerActive(), true);
  assert.equal(g.hp, 68);
  assert.ok(g.invulnerable >= 0.7);
  assert.equal(g.hostile[0].life, 0);
  assert.equal(leech.attached, false, 'whitehole push must detach clinging leeches');
  assert.ok(foe.x >= b.left + foe.r && foe.x <= b.right - foe.r, 'knocked enemy X must stay inside arena');
  assert.ok(foe.y >= b.top + foe.r && foe.y <= b.bottom - foe.r, 'knocked enemy Y must stay inside arena');
});

test('neutron active scales damage with maxHp upgrades and slows enemies', () => {
  const base = quietRun('neutron', { hull: 0 });
  const tank = quietRun('neutron', { hull: 5 });
  const e1 = base.spawn('knight', base.x + 80, base.y);
  const e2 = tank.spawn('knight', tank.x + 80, tank.y);
  base.triggerActive();
  tank.triggerActive();
  const dmg1 = e1.maxHp - e1.hp;
  const dmg2 = e2.maxHp - e2.hp;
  assert.ok(dmg2 > dmg1 + 25, `hull upgrade should boost neutron active damage (${dmg1} vs ${dmg2})`);
  assert.ok(e1.slow >= 2 && e2.slow >= 2);
});

test('all 6 star-orbit synergies preview, activate, and execute combat mechanics', () => {
  for (const [sid, def] of Object.entries(catalog.synergies)) {
    const [a, b] = def.req;
    const g = quietRun('singularity');
    g.time = 400; // unlock outer ring too
    if (catalog.weapons[a]) g.addWeapon(a);
    else g.passives[a] = 1;
    assert.equal(g.hasSynergy(sid), false);
    assert.equal(g.previewSynergy(b)?.id, sid, `${sid} should preview when offering ${b}`);

    g.phase = 'draft';
    g.choices = [{ kind: catalog.weapons[b] ? 'weapon' : 'passive', id: b }];
    assert.equal(g.choose(0), true);
    assert.equal(g.hasSynergy(sid), true, `${sid} should activate on choose`);
    assert.ok(g.sounds.includes('synergy'), `${sid} should emit synergy SFX`);
    assert.equal(g.previewSynergy(b), null, 'already active synergy should not preview again');
  }

  // 1. ionStorm: spark hit chains lightning bolt
  {
    const g = quietRun('singularity');
    g.random = () => 0.1; // < 0.35 guaranteed proc
    g.addWeapon('spark'); g.addWeapon('arc'); g.syncSynergies(true);
    const e1 = g.spawn('husk', g.x + 60, g.y);
    const e2 = g.spawn('husk', g.x + 120, g.y);
    g.shots.push({ x: e1.x, y: e1.y, angle: 0, speed: 0, life: 1, damage: 20, pierce: 0, kind: 'spark', color: '#ffc570' });
    disk.step(g, 1 / 60, g.stats());
    assert.ok(e2.hp < e2.maxHp, 'ionStorm must chain lightning damage to neighbor');
    assert.ok(g.effects.some(f => f.kind === 'bolt'));
  }

  // 2. crystalWell: pulse fires 6 homing crystal shards
  {
    const g = quietRun('singularity');
    g.addWeapon('shard'); g.addWeapon('pulse'); g.syncSynergies(true);
    g.weapons.find(w => w.id === 'pulse').cooldown = 0;
    g.weapons.find(w => w.id === 'shard').cooldown = 99;
    g.spawn('husk', g.x + 120, g.y);
    disk.step(g, 1 / 60, g.stats());
    assert.equal(g.shots.filter(p => p.kind === 'shard').length, 6);
  }

  // 3. scorchHorizon: lance extends to 420 and leaves burn zone at LV.1
  {
    const g = quietRun('singularity');
    g.addWeapon('lance'); g.passives.horizon = 1; g.syncSynergies(true);
    g.weapons[0].cooldown = 0;
    disk.step(g, 1 / 60, g.stats());
    const burn = g.zones.find(z => z.kind === 'burn');
    assert.ok(burn, 'scorchHorizon must leave burn zone even when not evolved');
    assert.equal(burn.length, 420);
  }

  // 4. superCollapse: collapse launches 12 nova bolts and inherits evolved splash
  {
    const g = quietRun('singularity');
    g.addWeapon('nova'); g.weapons[0].evolved = true; g.passives.efficiency = 1; g.syncSynergies(true);
    g.collapse = { x: g.x, y: g.y, radius: 180, age: CHAIN.charge, fired: false };
    g.updateCollapse(1 / 60, g.stats());
    const novas = g.shots.filter(p => p.kind === 'nova');
    assert.equal(novas.length, 12);
    assert.ok(novas.every(p => p.splash === true), 'superCollapse should inherit evolved nova splash');
  }

  // 5. gravityMine: larger radius 95 and pulls non-boss enemies toward mine
  {
    const g = quietRun('singularity');
    g.time = 400; g.addWeapon('mine'); g.passives.grip = 1; g.syncSynergies(true);
    g.weapons[0].cooldown = 0;
    disk.step(g, 1 / 60, g.stats());
    const mine = g.zones.find(z => z.kind === 'mine');
    assert.equal(mine.radius, 95);
    assert.equal(mine.pull, true);
    mine.arm = 0;
    const foe = g.spawn('husk', mine.x + 90, mine.y);
    const startX = foe.x;
    disk.step(g, 0.2, g.stats());
    assert.ok(foe.x < startX - 5, 'gravityMine must pull nearby enemy inward');
  }

  // 6. meteorMatrix: shorter cooldown and drops mass motes on impact
  {
    const g = quietRun('singularity');
    g.time = 400; g.addWeapon('comet'); g.passives.rotation = 1; g.syncSynergies(true);
    g.weapons[0].cooldown = 0;
    g.spawn('husk', g.x + 150, g.y);
    disk.step(g, 1 / 60, g.stats());
    const comet = g.zones.find(z => z.kind === 'comet');
    assert.ok(comet && comet.matrix === true);
    const expectedCd = 0.78 / (catalog.weapons.comet.rate[0] * g.stats().rotation);
    assert.ok(Math.abs(g.weapons[0].cooldown - expectedCd) < 0.02);
    comet.life = 0.01;
    disk.step(g, 0.05, g.stats());
    assert.ok(g.motes.reduce((s, m) => s + m.value, 0) >= 10, 'meteorMatrix comet must drop 10 mass in motes');
  }
});

test('draft rerolls scale with archive upgrade, reward boss kills, avoid repeats, and lock when pool is maxed', () => {
  const g = quietRun('singularity', { reroll: 3 });
  assert.equal(g.rerolls, 5);

  // Boss kill awards +1 reroll
  const knight = g.spawn('knight', g.x + 120, g.y);
  g.kill(knight, false);
  assert.equal(g.rerolls, 6);

  // Draft reroll decrements count and avoids prior cards
  g.time = 10; g.phase = 'draft'; g.choices = g.makeDraft();
  const before = new Set(g.choices.map(c => c.kind + ':' + c.id));
  assert.equal(g.canReroll(), true);
  assert.equal(g.rerollDraft(), true);
  assert.equal(g.rerolls, 5);
  assert.ok(g.sounds.includes('reroll'));
  const overlap = g.choices.filter(c => before.has(c.kind + ':' + c.id));
  assert.equal(overlap.length, 0, 'reroll should avoid previous cards when pool has enough fresh options');

  // Maxed-out Endless build: all 9 weapons evolved & all 8 passives LV.5
  const maxed = quietRun('singularity', { reroll: 2 }, 'endless');
  maxed.time = 500;
  for (const id of Object.keys(catalog.weapons)) {
    maxed.addWeapon(id);
    maxed.weapons[maxed.weapons.length - 1].evolved = true;
  }
  for (const id of Object.keys(catalog.passives)) maxed.passives[id] = 5;
  maxed.hp -= 30;
  maxed.phase = 'draft';
  maxed.choices = maxed.makeDraft();
  assert.equal(maxed.choices.length, 2, 'only 2 emergency cards remain when fully maxed');
  assert.equal(maxed.canReroll(), false, 'canReroll must be false when no alternate cards exist');
  const rerollsBefore = maxed.rerolls;
  assert.equal(maxed.rerollDraft(), false);
  assert.equal(maxed.rerolls, rerollsBefore, 'must not burn reroll charges when maxed');
});

test('anomalies grant overdrive, siphon, and frenzy without 4/3 chain overflow', () => {
  // Frenzy when chain === 4 and collapse ready -> immediate collapse!
  const g = quietRun('singularity');
  g.time = 20; g.chain = 4; g.chainUntil = 23; g.collapseReady = 0;
  g.anomaly = { x: g.x, y: g.y, kind: 'frenzy', until: 40 };
  g.updateAnomaly(100);
  assert.equal(g.anomaly, null);
  assert.equal(g.chainGoal, 3);
  assert.equal(g.collapses, 1, 'picking up frenzy at chain>=3 while ready should trigger Collapse immediately');
  assert.equal(g.chain, 0);

  // Frenzy when chain === 4 and collapse on cooldown -> caps chain at 2 (never 4/3)
  const g2 = quietRun('singularity');
  g2.time = 20; g2.chain = 4; g2.chainUntil = 23; g2.collapseReady = 22.5;
  g2.anomaly = { x: g2.x, y: g2.y, kind: 'frenzy', until: 40 };
  g2.updateAnomaly(100);
  assert.equal(g2.chainGoal, 3);
  assert.equal(g2.chain, 2, 'chain must cap at 2 during frenzy when collapse is on cooldown');

  // Siphon adds exact +40% swallowed mass
  const g3 = quietRun('singularity');
  g3.time = 20; g3.anomaly = { x: g3.x, y: g3.y, kind: 'siphon', until: 40 };
  g3.updateAnomaly(100);
  const m0 = g3.mass;
  g3.feed(10);
  assert.ok(Math.abs((g3.mass - m0) - 14) < 1e-9, 'siphon must add +40% mass');
});

test('endless abyss runs 20 full minutes (1200s / 72000 frames) with scaling, recurring bosses/bounties/meteors/anomalies, mote cap, and zero NaN', () => {
  const g = new Run('binary', { mass: 2, hull: 2, horizon: 2, reroll: 2 }, makeRng(42), 'endless');
  // Equip a rich build with synergies to exercise every subsystem under extreme load
  for (const id of ['arc', 'pulse', 'lance', 'nova']) g.addWeapon(id);
  g.passives = { horizon: 3, efficiency: 3, rotation: 3, grip: 2 };
  g.syncSynergies(true);
  g.checkDraft = () => {}; // isolate 20-min director & combat simulation

  let dwarfBannerAt510 = null;
  let endlessBossWaves = 0;
  let endlessBounties = 0;
  let meteorsAfter600 = 0;
  let anomaliesSeen = 0;
  let maxMotes = 0;
  let lastAnomalyObj = null;
  let lastBreachObj = null;
  let baseDrifterHp = catalog.enemies.drifter[0];
  let lateDrifterHp = 0;

  for (let frame = 0; frame < 72000; frame++) {
    g.hp = g.maxHp;
    const mx = Math.cos(frame / 110), my = Math.sin(frame / 95);
    if (frame % 480 === 240) g.triggerActive(mx, my);
    // Unlock outer ring weapons right after minute 6
    if (frame === 361 * 60) {
      for (const id of ['comet','mine']) if (!g.hasOwned(id)) g.addWeapon(id);
      g.syncSynergies(true);
    }
    const prevZones = g.zones.length;
    g.step(1 / 60, mx, my);
    while (g.phase==='course') {
      const offer=g.voyage.offer;
      assert.ok(g.chooseCourse(offer.kind==='deal' ? 2 : 0));
    }

    if (g.anomaly && g.anomaly !== lastAnomalyObj) { lastAnomalyObj = g.anomaly; anomaliesSeen++; }
    if (g.breach && g.breach !== lastBreachObj) {
      lastBreachObj = g.breach;
      if (g.time > 600) endlessBounties++;
    }
    if (g.time >= 510 && g.time < 511 && g.banner?.boss === 'dwarf' && !dwarfBannerAt510) {
      dwarfBannerAt510 = g.banner.sub;
    }
    if (g.time > 600 && g.banner?.title === '深渊首领潮' && g.banner.until - g.time > 4.98) {
      endlessBossWaves++;
    }
    if (g.time > 605 && g.zones.length > prevZones && g.zones.some(z => z.kind === 'meteor')) {
      meteorsAfter600++;
    }
    if (g.time > 900 && !lateDrifterHp) {
      const d = g.enemies.find(e => e.type === 'drifter' && !e.elite);
      if (d) lateDrifterHp = d.maxHp;
    }
    if (g.motes.length > maxMotes) maxMotes = g.motes.length;
    if (frame % 6000 === 0) assertFiniteRun(g, `t=${g.time.toFixed(1)}`);
  }

  assert.equal(g.phase, 'running', 'endless mode must never auto-win at 600s or 1200s');
  assert.ok(g.time >= 1199.9, `expected 1200s simulated, got ${g.time}`);
  assert.equal(dwarfBannerAt510, '引力异常 · 深渊先驱', 'endless 08:30 dwarf should not say 最终首领');
  assert.ok(endlessBossWaves >= 4, `expected >=4 endless boss waves in 20 min, got ${endlessBossWaves}`);
  assert.ok(endlessBounties >= 2, `expected >=2 recurring endless bounties past 10:00, got ${endlessBounties}`);
  assert.ok(meteorsAfter600 > 0, 'endless should keep triggering meteor showers past 10:00');
  assert.ok(anomaliesSeen >= 9, `expected >=9 anomalies over 20 min, got ${anomaliesSeen}`);
  assert.ok(lateDrifterHp > baseDrifterHp * 1.8, `expected endless HP scaling past 15:00 (${lateDrifterHp} vs ${baseDrifterHp})`);
  assert.ok(maxMotes <= 260, `motes cap should prevent unbounded growth, max was ${maxMotes}`);
  assert.ok(g.kills > 1000, `expected intense combat kills over 20 min, got ${g.kills}`);
  assertFiniteRun(g, 'endless-final');
});

test('fuzz matrix: all 8 cores x 3 modes survive realistic drafts, rerolls, synergies, anomalies, and active spam with zero errors/NaN', () => {
  const coreIds = Object.keys(catalog.cores);
  const modeIds = Object.keys(catalog.modes);
  let totalRerollsUsed = 0;
  let totalSynergies = 0;
  let totalActives = 0;

  for (let ci = 0; ci < coreIds.length; ci++) {
    for (let mi = 0; mi < modeIds.length; mi++) {
      const coreId = coreIds[ci], modeId = modeIds[mi];
      const rng = makeRng(9001 + ci * 31 + mi * 7);
      const g = new Run(coreId, { mass: ci % 3, hull: mi % 3, horizon: 1, reroll: 2 }, rng, modeId);
      const maxFrames = modeId === 'rift' ? 180 * 60 : 420 * 60;

      for (let f = 0; f < maxFrames && g.phase !== 'won' && g.phase !== 'lost'; f++) {
        if (g.phase === 'draft') {
          if (g.canReroll() && rng() < 0.35) {
            assert.equal(g.rerollDraft(), true);
            totalRerollsUsed++;
          }
          // Prefer a card that activates a synergy if present
          let pickIdx = g.choices.findIndex(c => c.kind !== 'emergency' && g.previewSynergy(c.id));
          if (pickIdx < 0) pickIdx = Math.floor(rng() * g.choices.length);
          assert.equal(g.choose(pickIdx), true);
          continue;
        }
        // Steer toward anomaly or orbit smoothly
        let mx = Math.cos(f / 70 + ci), my = Math.sin(f / 63 + mi);
        if (g.anomaly) {
          mx = g.anomaly.x - g.x;
          my = g.anomaly.y - g.y;
        }
        if (f % 180 === 90 && g.triggerActive(mx, my)) totalActives++;
        g.step(1 / 60, mx, my);
        while (g.phase==='course') assert.ok(g.chooseCourse(rng()<.2 ? 2 : 0));
        if (f % 3600 === 0) assertFiniteRun(g, `${coreId}/${modeId}@${f}`);
      }

      assertFiniteRun(g, `${coreId}/${modeId}-end`);
      assert.ok(Number.isFinite(g.reward()) && g.reward() >= 0);
      assert.ok(['running', 'draft', 'won', 'lost'].includes(g.phase));
      totalSynergies += g.synergies.size;
    }
  }

  assert.ok(totalActives >= 24, `expected active skills fired across matrix, got ${totalActives}`);
  assert.ok(totalRerollsUsed >= 10, `expected rerolls exercised across matrix, got ${totalRerollsUsed}`);
  assert.ok(totalSynergies >= 5, `expected synergies unlocked naturally across matrix, got ${totalSynergies}`);
});

test('i18n provides complete ZH/EN coverage across all catalog entities and engine banners', () => {
  const I18n = require('../i18n.js');
  try {
    for (const lang of ['zh', 'en']) {
      I18n.setLang(lang);
      assert.equal(I18n.getLang(), lang);
      for (const id of Object.keys(catalog.modes)) {
        const m = I18n.mode(id);
        assert.ok(m?.name && m?.sub, `${lang} mode ${id}`);
      }
      for (const id of Object.keys(catalog.cores)) {
        const c = I18n.core(id);
        assert.ok(c?.name && c?.role && c?.detail && c?.activeName && c?.activeDesc, `${lang} core ${id}`);
      }
      for (const id of Object.keys(catalog.weapons)) {
        const w = I18n.weapon(id);
        assert.ok(w?.name && w?.evo && w?.description && w?.evolved, `${lang} weapon ${id}`);
      }
      for (const id of Object.keys(catalog.passives)) {
        const p = I18n.passive(id);
        assert.ok(p?.name && p?.description, `${lang} passive ${id}`);
      }
      for (const id of Object.keys(catalog.synergies)) {
        const s = I18n.synergy(id);
        assert.ok(s?.name && s?.description, `${lang} synergy ${id}`);
      }
      for (const id of Object.keys(catalog.emergency)) {
        const em = I18n.emergency(id);
        assert.ok(em?.name && em?.description, `${lang} emergency ${id}`);
      }
      for (const id of Object.keys(catalog.archive)) {
        const ar = I18n.archive(id);
        assert.ok(ar?.name && ar?.description && ar.bonus(2), `${lang} archive ${id}`);
      }
      assert.equal(I18n.t('guideCards').length, 4);
    }

    // Verify engine banners, active skill names, and buffs switch cleanly to English
    I18n.setLang('en');
    const g = quietRun('binary');
    assert.equal(g.activeStatus().name, 'Tidal Overdrive');
    g.triggerActive();
    assert.equal(g.activeBuff()[0].name, 'OVERDRIVE');
    g.time = 359.99; g.step(0.02);
    assert.equal(g.banner.title, 'OUTER RING ONLINE');

    // Live banner re-translation when switching language mid-run (e.g. Resonance)
    g.addWeapon('lance');
    g.phase = 'draft';
    g.choices = [{ kind: 'passive', id: 'horizon' }];
    g.choose(0);
    assert.equal(g.banner.title, 'RESONANCE · Scorch Horizon');
    I18n.setLang('zh');
    assert.equal(g.banner.title, '星轨共鸣 · 焦土视界');
    assert.match(g.banner.sub, /光子长矛/);
  } finally {
    I18n.setLang('zh');
  }
});

test('the player renderer sends nonnegative chain arc radii to Canvas at minimum mass', () => {
  const { readFileSync } = require('node:fs');
  const { runInNewContext } = require('node:vm');
  const sceneSource = readFileSync(require.resolve('../scene.js'), 'utf8');
  const Scene = runInNewContext(sceneSource + '\nSpace.Scene', { Catalog: catalog });
  const scene = Object.create(Scene.prototype);
  scene.resetJuice();
  scene.portraits = {};
  const ctx = new Proxy({
    arc(_x, _y, radius) { assert.ok(Number.isFinite(radius) && radius >= 0); },
    createRadialGradient() { return { addColorStop() {} }; }
  }, {
    get: (target, key) => target[key] ?? (() => {})
  });
  const g = quietRun('pulsar');
  g.mass = 0.001;
  scene.player(ctx, g, g.stats());
});

test('active skill multikills record bestVolley and spawn volley fx', () => {
  const g = quietRun('quasar');
  for (let i = 0; i < 8; i++) g.spawn('swarmer', g.x + 80 + i * 5, g.y);
  assert.equal(g.triggerActive(), true);
  assert.equal(g.kills, 8);
  assert.equal(g.bestVolley, 8);
  assert.equal(g.effects.filter(f => f.kind === 'volley').length, 1);
});

test('splitter children survive collapse detonation and neutron retaliation, and courier triggers neutron recoil', () => {
  // Collapse detonation must snapshot enemy list so freshly spawned splitter swarmers survive
  const g = quietRun('singularity');
  const sp = g.spawn('splitter', g.x + 50, g.y);
  sp.hp = 10;
  g.collapse = { x: g.x, y: g.y, radius: 180, age: CHAIN.charge, fired: false };
  g.updateCollapse(1 / 60, g.stats());
  assert.equal(sp.dead, true);
  assert.equal(g.enemies.filter(e => e.type === 'swarmer' && !e.dead).length, 3);

  // Neutron retaliation snapshots splitter children and damages colliding bounty courier
  const n = quietRun('neutron');
  const sp2 = n.spawn('splitter', n.x + 40, n.y);
  sp2.hp = 10;
  const courier = n.spawn('courier', n.x + 30, n.y);
  const courierHp = courier.hp;
  n.hurt(10, 0, 0, courier);
  assert.equal(sp2.dead, true);
  assert.equal(n.enemies.filter(e => e.type === 'swarmer' && !e.dead).length, 3);
  assert.equal(courier.hp, courierHp - 16);
});

test('target-seeking weapons only increment w.fired when a target is actually engaged', () => {
  for (const id of ['arc', 'tether', 'comet']) {
    const g = quietRun('singularity');
    g.time = 400;
    g.addWeapon(id);
    const w = g.weapons[0];
    w.cooldown = 0;
    disk.step(g, 1 / 60, g.stats());
    assert.equal(w.fired || 0, 0, `${id} must not mark fired with no targets in range`);
    g.spawn('husk', g.x + 90, g.y);
    w.cooldown = 0;
    disk.step(g, 1 / 60, g.stats());
    assert.equal(w.fired, 1, `${id} must increment fired when engaging a target`);
  }
});
