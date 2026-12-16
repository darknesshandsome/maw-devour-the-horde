const test = require('node:test');
const assert = require('node:assert/strict');
const { Run, xpNeeded } = require('../engine.js');
const Catalog = require('../catalog.js');

function flight(core = 'singularity', mode = 'survival') {
  let seed = 73;
  const run = new Run(core, {}, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296, mode);
  run.enemies.length = run.weapons.length = 0;
  run.spawnCredit = -10000;
  return run;
}

function equip(run, id) {
  run.phase = 'draft';
  run.choices = [{ kind: 'mutation', id }];
  assert.ok(run.choose(0));
  assert.ok(run.mutations.has(id));
}

test('three mutation drafts replace normal picks, exclude owned traits and spend a reroll only on fresh options', () => {
  const run = flight();
  run.time = 12;
  run.rerolls = 3;
  assert.equal(Object.keys(Catalog.mutations).length, 6);
  for (const level of [7, 14, 24]) {
    run.level = level - 1;
    run.xp = xpNeeded(run.level) + xpNeeded(level);
    run.checkDraft();
    const before = run.choices.map(c => c.id);
    assert.equal(run.level, level);
    assert.equal(new Set(before).size, 3);
    assert.ok(run.rerollDraft());
    assert.equal(run.choices.filter(c => !before.includes(c.id)).length, 3 - run.mutations.size);
    assert.ok(run.choices.every(c => c.kind === 'mutation' && !run.mutations.has(c.id)));
    const chosen = run.choices[0].id;
    assert.ok(run.choose(0));
    assert.ok(run.mutations.has(chosen));
    assert.equal(run.level, level + 1);
    assert.ok(run.choices.every(c => c.kind !== 'mutation'));
    assert.ok(run.choose(0));
    assert.equal(run.phase, 'running');
    assert.equal(run.xp, 0);
  }
  assert.equal(run.mutations.size, 3);
  assert.equal(run.rerolls, 0);
  assert.equal(flight().mutations.size, 0);
});

test('Take All spends three earned picks on the visible hand and resolves all resonances once', () => {
  const run = flight();
  run.time = 4; run.hp -= 14;
  run.xp = xpNeeded(1) + xpNeeded(2) + xpNeeded(3) + 7;
  run.checkDraft();
  run.choices = [{kind:'weapon',id:'pulse'}, {kind:'passive',id:'horizon'}, {kind:'emergency',id:'repair'}];
  assert.ok(run.canTakeAll());
  assert.ok(run.takeAll());
  assert.equal(run.phase, 'running');
  assert.equal(run.level, 4);
  assert.equal(run.xp, 7);
  assert.equal(run.hp, run.maxHp);
  assert.equal(run.weapons[0].id, 'pulse');
  assert.equal(run.passives.horizon, 1);
  assert.ok(run.hasSynergy('eventHorizonHarvest'));
  assert.equal(run.sounds.filter(s => s==='synergy').length, 1);
  assert.equal(run.rerolls, 2);
  assert.equal(run.takeAll(), false);
});

test('Take All needs three real cards and enough XP, and never consumes a retrofit or mutation round', () => {
  const run = flight();
  run.time = 12; run.xp = xpNeeded(1) + xpNeeded(2) + xpNeeded(3) - .01;
  run.checkDraft();
  const carry = run.xp;
  assert.equal(run.takeAll(), false);
  assert.equal(run.xp, carry);
  run.xp += 1;
  run.choices.pop();
  assert.equal(run.takeAll(), false);
  for (const level of [Catalog.modLevel,...Catalog.mutationLevels]) {
    for (let i = 0; i < 3; i++) {
      run.level = level - i; run.xp = 5000; run.choices = run.makeDraft();
      assert.equal(run.takeAll(), false);
      assert.equal(run.xp, 5000);
    }
    run.level = level - 3;
    run.choices = run.makeDraft();
    run.xp = xpNeeded(level-3) + xpNeeded(level-2) + xpNeeded(level-1);
    if (level===7) {
      // Level four cannot spend the choice reserved for the pilot's retrofit.
      assert.equal(run.takeAll(),false);
      run.level=6; run.xp=xpNeeded(6); run.choices=run.makeDraft();
      assert.ok(run.choose(0));
    } else assert.ok(run.takeAll());
    assert.equal(run.phase, 'draft');
    assert.equal(run.level, level);
    assert.equal(run.xp, 0);
    assert.ok(run.choices.every(c => c.kind === (level===5 ? 'mod' : 'mutation')));
    assert.ok(run.choose(1));
    assert.equal(run.phase, 'running');
    run.phase = 'draft';
  }
});

test('a reroll guarantees the advertised resonance piece and favors a double unlock', () => {
  const run = flight();
  run.addWeapon('spark');
  run.phase = 'draft'; run.random = () => .99;
  run.choices = [{kind:'weapon',id:'lance'}, {kind:'passive',id:'speed'}, {kind:'emergency',id:'snack'}];
  assert.deepEqual(run.rerollTarget(), {kind:'weapon',id:'arc'});
  assert.ok(run.rerollDraft());
  assert.ok(run.choices.some(c => c.id === 'arc'));
  assert.equal(run.rerollTarget(), null);

  run.addWeapon('lance'); run.addWeapon('pulse');
  run.choices = [{kind:'weapon',id:'spark'}, {kind:'passive',id:'speed'}, {kind:'emergency',id:'repair'}];
  const prior = run.choices;
  assert.deepEqual(run.rerollTarget(), {kind:'passive',id:'horizon'});
  assert.ok(run.rerollDraft());
  assert.equal(run.choices[0].kind, 'weapon');
  assert.ok(run.choices.every(c => !prior.some(p => p.id === c.id)));
  assert.ok(run.choose(run.choices.findIndex(c => c.id === 'horizon')));
  assert.ok(run.hasSynergy('scorchHorizon') && run.hasSynergy('eventHorizonHarvest'));
  assert.equal(run.rerolls, 0);
  assert.equal(run.rerollTarget(), null);
});

test('a promised reroll never leaks locked outer weapons, current cards or mutations', () => {
  const run = flight();
  run.passives.grip = 1;
  run.phase = 'draft'; run.level = 6; run.choices = run.makeDraft();
  assert.equal(run.rerollTarget(), null);
  run.time = 360;
  assert.deepEqual(run.rerollTarget(), {kind:'weapon',id:'mine'});
  run.level = 7; run.choices = run.makeDraft();
  assert.equal(run.rerollTarget(), null);
  assert.ok(run.rerollDraft());
  assert.ok(run.choices.every(c => c.kind === 'mutation'));
});

test('Twin Blades sweep both sides, stop small hostile orbs and respect phase and hit cooldowns', () => {
  const run = flight('pulsar'); // Keep the fixtures outside the normal shred radius.
  equip(run, 'blades');
  const left = run.spawn('husk', run.x - 84, run.y);
  const right = run.spawn('husk', run.x + 84, run.y);
  const ghost = run.spawn('wraith', run.x + 84, run.y);
  ghost.seed = 0;
  run.hostileOrb(left.x, left.y, 0, 0, 4);
  run.hostileOrb(run.x, run.y + 84, 0, 0, 4);
  run.step(1 / 60);
  assert.ok(left.hp < left.maxHp && right.hp < right.maxHp);
  assert.equal(ghost.hp, ghost.maxHp);
  assert.equal(run.hostile.length, 1);
  const hp = left.hp;
  run.step(1 / 60);
  assert.equal(left.hp, hp);
});

test('Startrail fires three seeking shards for actual movement, including a jump but not pushing against a wall', () => {
  const run = flight('wormhole');
  equip(run, 'startrail');
  run.x = run.coreRadius;
  for (let i = 0; i < 90; i++) run.step(1 / 60, -1, 0);
  assert.equal(run.shots.length, 0);
  const enemy = run.spawn('husk', run.x + 320, run.y);
  assert.ok(run.triggerActive(1, 0));
  run.step(1 / 60);
  assert.equal(run.shots.length, 3);
  assert.ok(run.shots.every(p => p.target === enemy));
  const moving = flight();
  equip(moving, 'startrail');
  for (let i = 0; i < 54; i++) moving.step(1 / 60, 0, 1);
  assert.equal(moving.shots.length, 3);
});

test('Pulse Echo follows a successful cast on every core, bursts once after the delay and clears nearby bullets', () => {
  for (const core of Object.keys(Catalog.cores)) {
    const run = flight(core);
    equip(run, 'echo');
    assert.ok(run.triggerActive(1, 0), core);
    assert.ok(!run.triggerActive(1, 0));
    const foe = run.spawn('anchor', run.x + 155, run.y);
    run.hostileOrb(run.x + 115, run.y, 0, 0, 7);
    run.hostileOrb(run.x + 235, run.y, 0, 0, 7);
    for (let i = 0; i < 35; i++) run.step(1 / 60);
    assert.equal(foe.hp, foe.maxHp);
    run.step(1 / 60);
    assert.ok(foe.hp < foe.maxHp, core);
    assert.equal(run.hostile.length, 1);
    const hp = foe.hp;
    run.step(1 / 60);
    assert.equal(foe.hp, hp);
  }
});

test('Collapse Dynamo only shortens a running ability cooldown and never overheals', () => {
  for (const core of ['wormhole', 'binary']) {
    const run = flight(core);
    equip(run, 'dynamo');
    run.hp -= 2;
    assert.ok(run.triggerActive(1, 0));
    const before = run.activeRemaining;
    run.beginCollapse();
    assert.equal(run.activeRemaining, before - 2);
    assert.equal(run.hp, run.maxHp);
    run.time += run.activeRemaining - .25;
    run.beginCollapse();
    assert.equal(run.activeRemaining, 0);
    assert.ok(run.triggerActive(1, 0));
  }
});

test('Collapse Dynamo cannot resurrect a core when the last swallow and lethal contact coincide', () => {
  const run = flight();
  equip(run, 'dynamo');
  for (let i=1; i<run.chainGoal; i++) run.chainSwallow();
  run.hp = 1;
  run.spawn('drifter', run.x + 3, run.y);
  run.step(1/60);
  assert.equal(run.collapses, 1);
  assert.equal(run.hp, 0);
  assert.equal(run.phase, 'lost');
});

test('Binary and the Overdrive beacon add their full time to an active relay in either order', () => {
  for (const skillFirst of [true, false]) {
    const run = flight('binary');
    run.time = 30;
    run.overdriveUntil = 35;
    const skill = () => assert.ok(run.triggerActive());
    const beacon = () => {
      run.anomaly = { kind: 'overdrive', x:run.x, y:run.y, until:50 };
      run.updateAnomaly(run.waveTime);
      assert.equal(run.anomaly, null);
    };
    for (const use of skillFirst ? [skill, beacon] : [beacon, skill]) use();
    assert.equal(run.overdriveUntil, 46.6);
    assert.equal(run.stats().rotation, 2.4);
    run.time = 47;
    assert.equal(run.stats().rotation, 1);
    skill();
    assert.equal(run.overdriveUntil, 49.6);
  }
});

test('deep Endless feeds extend overdrive, never stack its multiplier and still compete with repair', () => {
  const run = flight('singularity', 'endless');
  const feed = () => {
    run.phase='draft'; run.choices=[{kind:'emergency',id:'snack'}];
    const before=run.mass;
    assert.ok(run.choose(0));
    assert.equal(run.mass, before + 40);
  };
  run.time = 599.99;
  feed();
  assert.equal(run.overdriveUntil, 0);
  run.time = 600;
  feed();
  assert.equal(run.overdriveUntil, 608);
  run.time += 2;
  feed();
  assert.equal(run.overdriveUntil, 616);
  assert.equal(run.stats().rotation, 2.4);
});

test('maxed deep Endless takes only unavoidable feeds without a modal or losing banked XP or buffered input', () => {
  const run = flight('singularity', 'endless');
  for (const id of Object.keys(Catalog.weapons)) {
    run.addWeapon(id);
    Object.assign(run.weapons.at(-1), { level:Catalog.weapons[id].damage.length-1, evolved:true });
  }
  for (const id of Object.keys(Catalog.passives)) run.passives[id] = 5;
  run.syncSynergies(true);
  run.time = 1000; run.level = 110; run.hp -= 10;
  run.xp = xpNeeded(110) + xpNeeded(111) + xpNeeded(112) + 3;
  run.checkDraft();
  assert.equal(run.phase, 'draft');
  assert.deepEqual(run.choices.map(c => c.id).sort(), ['repair', 'snack']);
  const mass = run.mass;
  assert.ok(run.choose(run.choices.findIndex(c => c.id==='repair')));
  assert.equal(run.phase, 'running');
  assert.equal(run.level, 113);
  assert.equal(run.xp, 3);
  assert.equal(run.mass, mass + 80);
  assert.equal(run.overdriveUntil, 1016);
  assert.equal(run.choices.length, 0);
  run.bufferedActive = {mx:1,my:0};
  run.xp = xpNeeded(run.level); run.checkDraft();
  assert.deepEqual(run.bufferedActive, {mx:1,my:0});
  assert.equal(run.rerolls, 2);
});

test('Polaris targets a nearby elite before a closer drone and waits between shots', () => {
  const run = flight();
  equip(run, 'polaris');
  const drone = run.spawn('drifter', run.x + 100, run.y);
  const elite = run.spawn('husk', run.x + 280, run.y, true);
  run.step(1 / 60);
  assert.ok(elite.hp < elite.maxHp);
  assert.equal(drone.hp, drone.maxHp);
  const hp = elite.hp;
  run.step(.1);
  assert.equal(elite.hp, hp);
});

test('Phase Shell absorbs one real hit without recording damage or losing its charge during invulnerability', () => {
  const run = flight();
  equip(run, 'shell');
  run.invulnerable = .1;
  run.hurt(12);
  assert.equal(run.shielded, true);
  run.invulnerable = 0;
  run.hurt(12);
  assert.equal(run.shielded, false);
  assert.equal(run.metrics.damageTaken, 0);
  assert.equal(run.hp, run.maxHp);
  run.invulnerable = 0;
  run.time = 13.9;
  run.hurt(12);
  assert.equal(run.hp, run.maxHp - 12);
  run.time = 14;
  assert.equal(run.shielded, true);
});

test('the first lethal hit identifies the hazard even when several arrive in a single step', () => {
  const hazards = {
    collision: r => r.spawn('husk', r.x, r.y),
    dash: r => { const e = r.spawn('charger', r.x - 12, r.y); e.dash = .1; },
    meteor: r => r.zones.push({kind:'meteor', x:r.x, y:r.y, radius:37, life:.01}),
    pincer: r => r.fronts.push({x:r.x, y:r.y, a:0, at:0, launched:true, hit:false}),
    nova: r => r.bossWaves.push({x:r.x - 75, y:r.y, radius:75, opening:Math.PI/2, hit:false}),
    volatile: r => r.volatileFuses.push({x:r.x, y:r.y, until:.01}),
    orb: r => r.hostileOrb(r.x, r.y, 0, 10, 10),
    retaliation: r => r.zones.push({kind:'retaliation', x:r.x, y:r.y, angle:0, until:.01, life:.01})
  };
  for (const [source, place] of Object.entries(hazards)) {
    const run = flight();
    run.hp = 1;
    place(run);
    run.step(1/60);
    assert.equal(run.phase, 'lost', source);
    assert.equal(run.defeatCause, source);
  }
  const run = flight();
  equip(run, 'shell');
  run.hp = 1;
  hazards.meteor(run);
  run.step(1/60);
  assert.equal(run.defeatCause, null);
  run.invulnerable = 0;
  hazards.collision(run); hazards.orb(run); hazards.volatile(run);
  run.step(1/60);
  assert.equal(run.defeatCause, 'collision');
});

test('ring shots and reflected shots keep their source after the emitter is gone', () => {
  const run = flight();
  const knight = run.spawn('knight', run.x - 200, run.y);
  knight.shotTimer = 0;
  run.step(1/60);
  assert.equal(run.hostile.length, 12);
  assert.ok(run.hostile.every(p => p.source === 'ring'));
  run.hostile.length = run.enemies.length = 0;
  const mirror = run.spawn('mirror', run.x + 110, run.y);
  run.shots.push({x:mirror.x, y:mirror.y, angle:0, speed:120, life:1, damage:10, pierce:0});
  run.random = () => .1;
  run.step(1/60);
  run.enemies.length = 0;
  run.hp = 1;
  for (let i = 0; i < 60; i++) run.step(1/60);
  assert.equal(run.defeatCause, 'mirror');
});

test('first evolution has a focus slot on even regular levels, without duplicating cards or blocking rerolls', () => {
  const run = flight();
  run.addWeapon('spark'); run.addWeapon('arc');
  run.weapons[1].level = 4;
  run.random = () => 0;
  assert.equal(run.makeDraft(null, 6)[0].id, 'spark');
  assert.equal(run.makeDraft(null, 9)[0].id, 'spark');
  assert.ok(run.makeDraft(null, 14).every(c => c.kind === 'mutation'));
  for (const level of [8,10,12,16]) {
    run.level = level; run.phase = 'draft'; run.rerolls = 1;
    run.choices = run.makeDraft();
    assert.equal(run.choices[0].id, 'arc');
    assert.equal(new Set(run.choices.map(c => c.id)).size, 3);
    assert.ok(run.rerollDraft());
    assert.ok(run.choices.every(c => c.id !== 'arc'));
  }
  run.weapons[1].level = 5;
  run.choices = run.makeDraft();
  assert.ok(run.choose(0));
  assert.equal(run.weapons[1].evolved, true);
  assert.equal(run.makeDraft(null, 18)[0].id, 'spark');
});

function evolve(run, id) {
  run.addWeapon(id);
  run.weapons.at(-1).level = Catalog.weapons[id].damage.length - 1;
  run.phase = 'draft'; run.choices = [{ kind:'weapon', id }];
  assert.ok(run.choose(0));
}

test('all eight cores release one charged Starburst on a successful cast, centered after a blink', () => {
  for (const core of Object.keys(Catalog.cores)) {
    const run = flight(core);
    assert.equal(run.starburst, null);
    evolve(run, 'spark');
    assert.equal(run.starburst, 160);
    const end = run.x + (core === 'wormhole' ? 120 : 0);
    const near = run.spawn('drifter', end + 392, run.y);
    const outside = run.spawn('drifter', end + 430, run.y);
    const ghost = run.spawn('wraith', end + 284, run.y);
    ghost.phased = true;
    run.hostileOrb(end + 398, run.y, 0, 100, 10);
    run.hostileOrb(end + 402, run.y, 0, 100, 10);
    assert.equal(run.triggerActive(1,0), true, core);
    assert.equal(near.dead, true, core);
    assert.ok(!outside.dead && !ghost.dead);
    assert.ok(!run.hostile[0].life && run.hostile[1].life > 0);
    assert.equal(run.starburst, 0);
    const fx = run.effects.find(f => f.kind === 'starburst');
    assert.equal(fx.x, end);
    assert.equal(fx.radius, 400);
    assert.equal(run.sounds.filter(s => s === 'starburst').length, 1);
    assert.equal(run.triggerActive(1,0), false);
    assert.equal(run.starbursts, 1);
  }
});

test('Starburst ignores rocks, caps at 160 ship kills, survives a blocked blink and does not refill itself', () => {
  const run = flight('wormhole');
  evolve(run, 'arc');
  run.x = run.bounds().right - run.coreRadius;
  assert.equal(run.triggerActive(1,0), false);
  assert.equal(run.starburst, 160);
  assert.ok(run.triggerActive(-1,0));
  for (let i = 0; i < 159; i++) {
    const e = run.spawn('drifter', run.x - 220, run.y);
    run.kill(e, i % 2 === 0);
    run.kill(e, false);
  }
  run.kill(run.spawn('asteroid'), false);
  evolve(run, 'spark');
  assert.equal(run.starburst, 159);
  run.kill(run.spawn('husk'), false);
  run.kill(run.spawn('swarmer'), false);
  assert.equal(run.starburst, 160);
  run.enemies.length = 0;
  for (let i = 0; i < 180; i++) run.spawn('swarmer', run.x-240, run.y);
  const boss = run.spawn('knight', run.x-430, run.y);
  run.time = 2.95;
  assert.equal(run.triggerActive(-1,0), false);
  assert.equal(run.starburst, 160);
  run.step(.05);
  assert.equal(run.starbursts, 2);
  assert.equal(run.starburst, 0);
  assert.equal(run.bestVolley, 180);
  assert.equal(boss.hp, boss.maxHp - 105);
});

test('the opening announces both locked lanes before interceptors fire, then sends a flanking pair', () => {
  for (const mode of ['survival', 'endless', 'rift']) {
    const run = flight('pulsar', mode);
    const start = mode === 'rift' ? 7 : 9;
    run.nextFleet = Infinity;
    assert.deepEqual(run.nextEvent(), { id:'pincer', at:start });
    run.time = start - .05;
    run.step(.05);
    assert.equal(run.fronts.length, 2);
    assert.ok(run.fronts.every(f => !f.launched && f.at === start + 1.35));
    assert.equal(run.enemies.length, 0);
    run.time = start + 1.35;
    run.fleets(0, .05);
    assert.equal(run.enemies.filter(e => e.type === 'spitter').length, 2);
    assert.equal(run.hostile.length, 0);

    const chase = flight('pulsar', mode);
    chase.nextFleet = Infinity;
    chase.x = chase.y = 30;
    chase.facingX = chase.facingY = -Math.SQRT1_2;
    chase.time = mode === 'rift' ? 12 : 16;
    chase.director(.05, chase.time - .05);
    chase.director(0, chase.time);
    assert.equal(chase.enemies.length, 2);
    const [a,b] = chase.enemies;
    assert.ok(Math.hypot(a.x-b.x, a.y-b.y) > 120);
    for (const e of chase.enemies) {
      assert.equal(e.type, 'charger');
      assert.ok(Math.hypot(e.x-chase.x, e.y-chase.y) >= 480);
      assert.equal(e.dash, 0);
      const delay=e.abilityTimer;
      chase.updateEnemy(e,.05,chase.stats());
      assert.equal(e.abilityTimer,delay);
      for (let i=0; i<120 && !e.windup; i++) {
        assert.equal(e.dash,0);
        chase.updateEnemy(e,.05,chase.stats());
      }
      assert.ok(Math.hypot(e.x-chase.x,e.y-chase.y)<330);
      assert.equal(e.windup, .65);
    }
  }
});

test('later opening waves cut across a circular route and stagger the second charge', () => {
  for (const mode of ['survival','rift','endless']) {
    const run = flight('pulsar',mode);
    run.random = () => .5;
    run.nextFleet = Infinity;
    run.facingX = 1; run.facingY = 0;
    for (const [time, spread] of [[mode==='rift' ? 7 : 9,1.16], [mode==='rift' ? 20 : 33,.78]]) {
      run.time = time;
      run.openingHunt(time - .05);
      assert.deepEqual(run.fronts.map(f => f.a), [-spread,spread]);
      run.fronts.length = 0;
    }
    const chase = flight('pulsar',mode);
    chase.time = 25;
    chase.openingHunt(chase.time - .05);
    assert.deepEqual(chase.enemies.map(e => e.abilityTimer), [.48,1.38]);
    run.time = mode==='rift' ? 49.5 : 165;
    assert.ok(run.pincer(17));
    assert.deepEqual(run.fronts.map(f => f.a), [-1.16,1.16]);
  }
});

test('a gunner must wind up in range, even after waiting near the edge or losing sight', () => {
  const run = flight(), s = run.stats();
  const e = run.spawn('spitter', run.x + 320, run.y);
  e.speed = 0;
  e.shotTimer = .1;
  for (let i=0; i<12; i++) run.updateEnemy(e,.05,s);
  assert.equal(run.hostile.length, 0);
  for (let pass=0; pass<2; pass++) {
    e.x = run.x + 250;
    for (let i=0; i<8; i++) run.updateEnemy(e,.05,s);
    assert.equal(run.hostile.length, 0);
    assert.ok(Math.cos(e.angle) < -.99);
    if (pass === 0) {
      e.x = run.x + 300;
      run.updateEnemy(e,.05,s);
    }
  }
  run.updateEnemy(e,.06,s);
  assert.equal(run.hostile.length, 1);
  assert.ok(run.hostile[0].vx < 0);
});

test('late reinforcements add a light flank only when the main fleet has space', () => {
  const run = flight();
  run.time = 550;
  run.fleets(9, 1/60);
  const flank = run.enemies.slice(38);
  assert.equal(flank.length, 28);
  assert.ok(flank.every(e => e.type === 'swarmer' && e.mass === 1 && e.damage === 2));
  run.enemies.length = 0;
  for (let i = 0; i < 158; i++) run.spawn('drifter', run.x, run.y+200);
  run.time++;
  run.fleets(9, 1/60);
  assert.equal(run.enemies.length, 160);
  run.time++;
  run.fleets(9, 1/60);
  assert.equal(run.enemies.length, 160);
});

test('healthy upgraded pilots meet small frequent patrols without stacking them or crowding a recovery', () => {
  for (const mode of ['survival','endless']) {
    const run = flight('pulsar', mode);
    run.time = 60; run.level = 7;
    run.fleets(1, 1/60);
    assert.equal(run.enemies.length, 4);
    assert.ok(run.enemies.every(e => e.mass === 1 && e.damage <= 3));
    run.time += .99;
    run.fleets(1, 1/60);
    assert.equal(run.enemies.length, 4);
    run.time = 61;
    run.fleets(1, 1/60);
    assert.equal(run.enemies.length, 8);
    run.time = 62;
    run.fleets(1, 1/60);
    assert.equal(run.enemies.length, 8);
    for (const [level, hp] of [[6,run.maxHp], [7,run.maxHp/2]]) {
      run.enemies.length = 0; run.time += 4;
      run.level = level; run.hp = hp;
      run.fleets(1, 1/60);
      assert.equal(run.nextFleet, run.time + 2.4);
    }
  }
  const rift = flight('pulsar', 'rift');
  rift.time = 50; rift.level = 7;
  rift.fleets(2, 1/60);
  assert.equal(rift.enemies.length, 0);
});

test('Rift bosses show the full warning before an earlier first volley, other routes keep their timing', () => {
  for (const mode of ['rift','survival','endless']) for (const type of ['knight','dwarf']) {
    const run = flight('binary', mode);
    const boss = run.spawn(type, run.x - 310, run.y);
    const dt = 1/60;
    let warnAt, firedAt;
    for (let tick = 1; tick <= 310; tick++) {
      run.time = tick*dt;
      run.bossAction(boss, dt, 1, 0, 310);
      if (boss.ringAim !== null) warnAt ??= run.time;
      if (run.hostile.length || run.bossWaves.length) { firedAt = run.time; break; }
    }
    assert.ok(Math.abs(firedAt - (mode === 'rift' ? 3.6 : 5)) <= dt+1e-9, mode + ' ' + type);
    assert.ok(Math.abs(firedAt - warnAt - 1.2) <= dt+1e-9);
    assert.equal(run.hostile.length, type === 'knight' ? 12 : 0);
    assert.equal(run.bossWaves.length, type === 'dwarf' ? 1 : 0);
  }
});

test('Overrun adds pressure on every route without changing the opening rocks, courier or normal bosses', () => {
  for (const mode of ['survival', 'rift', 'endless']) {
    const normal = new Run('quasar', {}, () => .2, mode);
    const hard = new Run('quasar', {}, () => .2, mode, true);
    assert.equal(normal.overrun, false);
    assert.equal(hard.overrun, true);
    assert.equal(hard.nextElite, 60);
    assert.equal(normal.nextElite, 150);
    for (const type of ['asteroid', 'courier']) {
      assert.equal(normal.spawn(type).maxHp, hard.spawn(type).maxHp);
    }
    assert.ok(hard.spawn('knight').maxHp > normal.spawn('knight').maxHp);
    assert.ok(hard.spawn('husk').maxHp > normal.spawn('husk').maxHp);
    for (const g of [normal, hard]) {
      g.time = mode === 'rift' ? 17.95 : 59.95;
      g.step(.05);
    }
    assert.ok(hard.enemies.some(e => e.elite));
    assert.ok(!normal.enemies.some(e => e.elite));
    assert.ok(hard.spawnCredit > normal.spawnCredit);
  }
});

test('Overrun elite bursts warn for a full second and use the original aim, while devouring defuses them', () => {
  for (const overrun of [false, true]) for (const swallowed of [true, false]) {
    const g = new Run('neutron', {}, () => .3, 'rift', overrun);
    g.weapons.length = g.enemies.length = 0; g.spawnCredit = -1000;
    const e = g.spawn('husk', g.x - 220, g.y, true);
    g.kill(e, swallowed);
    g.kill(e, false);
    assert.equal(g.eliteKills, 1);
    assert.equal(g.reward() - g.massReward(), overrun ? 2 : 0);
    const burst = overrun && !swallowed;
    assert.equal(g.zones.length, burst ? 1 : 0);
    g.y += 210;
    for (let i = 0; i < 59; i++) g.step(1/60);
    assert.equal(g.hostile.length, 0);
    g.step(1/60);
    assert.equal(g.zones.length, 0);
    assert.equal(g.hostile.length, burst ? 8 : 0);
    if (burst) assert.ok(g.hostile.some(p => p.vx > 0 && Math.abs(p.vy) < 1e-9));
  }
});

test('the pincer sight follows core size, lane edges and beam travel, and ignores a spent lane', () => {
  const run = flight();
  const f = { x:run.x+220, y:run.y, at:2, a:0, hit:false };
  assert.equal(run.inPincer, false);
  run.fronts.push(f);
  assert.equal(run.inPincer, true);
  f.y = run.y + 13 + run.coreRadius;
  assert.equal(run.inPincer, true);
  f.y += .01;
  assert.equal(run.inPincer, false);
  run.mass *= 2;
  assert.equal(run.inPincer, true);
  run.time = 2.6;
  assert.equal(run.inPincer, false);
  run.x -= 100;
  assert.equal(run.inPincer, true);
  f.hit = true;
  assert.equal(run.inPincer, false);
  f.hit = false;
  run.x = f.x - 700;
  assert.equal(run.inPincer, false);
  f.at = run.time;
  f.launched = true;
  run.y = f.y;
  run.x = f.x + run.coreRadius + 4;
  assert.equal(run.inPincer, false);
  run.fleets(0, .05);
  assert.equal(run.hp, run.maxHp);
});

test('a clean dodge of both pincer lanes gives one overdrive bonus, including on top of an active buff', () => {
  for (const side of ['both', 'one', 'neither']) {
    const run = flight();
    run.nextFleet = Infinity;
    assert.ok(run.pincer(3));
    const pair = run.fronts.slice(), a = pair[0].a;
    if (side === 'both') run.x -= 150;
    if (side === 'one') { run.x -= Math.cos(a)*125; run.y -= Math.sin(a)*125; }
    run.invulnerable = 5;
    run.overdriveUntil = 6;
    for (let tick = 1; tick <= 200; tick++) {
      run.time = tick/60;
      run.fleets(0, 1/60);
      if (run.fronts.length) assert.equal(run.overdriveUntil, 6);
    }
    assert.equal(pair.filter(f => !f.hit).length, side === 'both' ? 2 : side === 'one' ? 1 : 0);
    assert.equal(run.hp, run.maxHp);
    assert.equal(run.overdriveUntil, side === 'both' ? 8 : 6);
    assert.equal(run.sounds.filter(s => s === 'evade').length, side === 'both' ? 1 : 0);
    assert.equal(run.effects.filter(f => f.kind === 'evade').length, side === 'both' ? 1 : 0);
  }
});

test('a gate relay needs all three gates in order and grants exactly one reroll plus five seconds of overdrive', () => {
  for (const [mode, start] of [['survival', 22], ['rift', 15], ['endless', 22]]) {
    const run = flight('binary', mode);
    run.addWeapon('spark');
    run.time = start - .05;
    run.step(.05);
    const relay = run.relay;
    assert.equal(relay.points.length, 3);
    assert.equal(relay.until, start + 12);
    const rerolls = run.rerolls;
    const touch = point => {
      run.x = point.x; run.y = point.y;
      run.step(.05);
    };
    touch(relay.points[1]);
    assert.equal(relay.index, 0);
    touch(relay.points[0]);
    touch(relay.points[0]);
    assert.equal(relay.index, 1);
    touch(relay.points[1]);
    assert.equal(run.rerolls, rerolls);
    run.weapons[0].cooldown = 1;
    touch(relay.points[2]);
    assert.equal(run.relay, null);
    assert.equal(run.relays, 1);
    assert.equal(run.rerolls, rerolls + 1);
    assert.equal(run.overdriveUntil, run.time + 5);
    assert.ok(run.weapons[0].cooldown <= .14);
    touch(relay.points[2]);
    assert.equal(run.rerolls, rerolls + 1);
    assert.equal(flight().relays, 0);
  }
});

test('relay timers pause for drafts, expire without penalty and never replace a live bounty', () => {
  const run = flight();
  run.time = 21.95;
  run.step(.05);
  const first = run.relay.points[0];
  run.x = first.x; run.y = first.y;
  run.xp = xpNeeded(1);
  run.checkDraft();
  run.step(.1);
  assert.equal(run.relay.index, 0);
  assert.equal(run.time, 22);
  run.choose(0);
  run.time = run.relay.until - .05;
  run.step(.05);
  assert.equal(run.relay, null);
  assert.equal(run.relays, 0);
  assert.equal(run.rerolls, 2);
  assert.equal(run.overdriveUntil, 0);
  const busy = flight('binary', 'rift');
  busy.breach = { x: 180, y: 190, bounty: 14, until: 147, target: null };
  busy.time = 139.95;
  busy.step(.05);
  assert.equal(busy.relay, null);
  assert.equal(busy.breach.bounty, 14);
});

test('hour-long Endless schedules leave every gate relay free of bounty and anomaly prompts', () => {
  const run = flight('quasar', 'endless');
  run.spawnCredit = 0;
  let relays = 0;
  for (let t=1; t<=3600; t++) {
    run.time = t;
    run.director(0, t-1);
    if (run.relay) {
      assert.ok(!run.breach && !run.anomaly, 'overlapping objectives at ' + t);
      if (run.relay.until === t+12) relays++;
    }
    run.enemies.length = run.zones.length = run.fronts.length = run.effects.length = 0;
  }
  assert.equal(relays, 5 + 28);
});

test('late Endless relays stay inside the shrinking arena, with separated gates from all four corners', () => {
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const run = flight('quasar', 'endless');
    run.time = 685.95;
    run.nextEndlessBreach = 840; // The 630s bounty has already elapsed.
    run.nextEndlessBoss = 810;
    run.mass = 40000;
    const b = run.bounds();
    run.x = sx < 0 ? b.left + run.coreRadius : b.right - run.coreRadius;
    run.y = sy < 0 ? b.top + run.coreRadius : b.bottom - run.coreRadius;
    run.facingX = sx; run.facingY = sy;
    run.step(.05);
    const path = [{x: run.x, y: run.y}, ...run.relay.points];
    for (const [i, p] of path.entries()) {
      if (!i) continue;
      assert.ok(p.x >= b.left + 65 && p.x <= b.right - 65);
      assert.ok(p.y >= b.top + 65 && p.y <= b.bottom - 65);
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(p.x-path[j].x, p.y-path[j].y) > 110);
    }
  }
});
