const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');

const root = join(__dirname, '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script defer src="\.\/([^?]+)/g)].map(([, file]) => [file, readFileSync(join(root, file), 'utf8')]);
const saveKey = 'maw.singularity.v1', settingsKey = 'maw.settings.v1', onboardingKey = 'maw.onboarding.v1';
const stored = (key, value) => new Map([[key, JSON.stringify(value)]]);
const datasetKey = name => name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const lockQueues = new WeakMap();
const finishSaves = () => new Promise(setImmediate);

function eventTarget(target) {
  target.listeners = new Map();
  target.addEventListener = (type, handler, options = {}) => {
    if (!target.listeners.has(type)) target.listeners.set(type, []);
    target.listeners.get(type).push({ handler, ...options });
  };
  return target;
}

function emit(target, type, props = {}) {
  const event = { target, button: 0, detail: 1, defaultPrevented: false, ...props,
    preventDefault() { this.defaultPrevented = true; } };
  const path = [];
  for (let node = target; node; node = node.parent) path.push(node);
  function deliver(nodes, capture) {
    for (const node of nodes) {
      const listeners = node.listeners.get(type) ?? [];
      for (const entry of [...listeners]) {
        if (Boolean(entry.capture) !== capture) continue;
        if (entry.once) listeners.splice(listeners.indexOf(entry), 1);
        entry.handler(event);
      }
    }
  }
  deliver([...path].reverse(), true);
  deliver(path, false);
  return event;
}

function matchesSimple(node, selector) {
  const negated = selector.match(/:not\(([^)]+)\)/);
  if (negated && matchesSimple(node, negated[1])) return false;
  selector = selector.replace(/:not\([^)]+\)/, '');
  if (selector.includes(':focus-visible') && !node.focusVisible) return false;
  const tag = selector.match(/^[a-z-]+/)?.[0], id = selector.match(/#([\w-]+)/)?.[1];
  if ((tag && node.tag !== tag) || (id && node.id !== id)) return false;
  for (const [, name] of selector.matchAll(/\.([\w-]+)/g)) {
    if (!node.className.split(' ').includes(name)) return false;
  }
  for (const [, name, value] of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
    const actual = node.getAttribute(name);
    if (actual === null || (value !== undefined && actual !== value)) return false;
  }
  return true;
}

function matches(node, selector) {
  return selector.split(',').some(part => {
    const pieces = part.trim().split(/\s+/);
    if (!matchesSimple(node, pieces.pop())) return false;
    for (const piece of pieces.reverse()) {
      do { node = node.parent; } while (node instanceof Element && !matchesSimple(node, piece));
      if (!(node instanceof Element)) return false;
    }
    return true;
  });
}

const voidTags = new Set(['meta', 'link', 'input', 'br', 'hr', 'img']);
class Element {
  constructor(tag, document) {
    eventTarget(this);
    this.tag = tag;
    this.document = document;
    this.attributes = new Map();
    this.dataset = {};
    this.children = [];
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.captures = new Set();
    this.open = false;
    this.scrollTop = 0;
    this.text = '';
    this.classList = { toggle: (name, on) => {
      const classes = new Set(this.className.split(/\s+/).filter(Boolean));
      if (on ?? !classes.has(name)) classes.add(name);
      else classes.delete(name);
      this.className = [...classes].join(' ');
    } };
  }
  get id() { return this.getAttribute('id') || ''; }
  get className() { return this.getAttribute('class') || ''; }
  set className(value) { this.setAttribute('class', value); }
  get valueAsNumber() { return Number(this.value); }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
  set textContent(value) { this.children = []; this.text = String(value); }
  get innerHTML() { return this.markup ?? ''; }
  set innerHTML(markup) {
    this.textContent = '';
    this.markup = markup;
    const stack = [this];
    for (const [source, closing, tag, attrs] of markup.matchAll(/<(\/?)([\w-]+)([^<>]*)>|[^<]+/g)) {
      const parent = stack.at(-1);
      if (!tag) { if (!source.startsWith('!doctype')) parent.text += source; continue; }
      if (closing) { if (stack.length > 1) stack.pop(); continue; }
      const child = new Element(tag, this.document);
      for (const [, name, double, single, bare] of attrs.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)) {
        child.setAttribute(name, double ?? single ?? bare ?? '');
      }
      parent.append(child);
      if (!voidTags.has(tag) && !source.endsWith('/>')) stack.push(child);
    }
  }
  setAttribute(name, value) {
    value = String(value);
    this.attributes.set(name, value);
    if (name.startsWith('data-')) this.dataset[datasetKey(name)] = value;
    if (name === 'type' || name === 'value') this[name] = value;
    if (name === 'hidden' || name === 'disabled') this[name] = true;
  }
  getAttribute(name) { return (name.startsWith('data-') ? this.dataset[datasetKey(name)] : this.attributes.get(name)) ?? null; }
  append(child) { child.parent = this; this.children.push(child); }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [...(matches(child, selector) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let node = this; node instanceof Element; node = node.parent) if (matches(node, selector)) return node;
    return null;
  }
  click() { if (!this.disabled) return emit(this, 'click'); }
  focus() { this.document.activeElement = this; }
  blur() { if (this.document.activeElement === this) this.document.activeElement = this.document.body; }
  select() { this.selected = true; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  getBoundingClientRect() { return { left: 20, top: 30, right: 300, bottom: 350 }; }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) { this.captures.delete(id); }
  getContext(type) {
    if (type === 'webgl2') return null;
    return this.context ??= new Proxy({
      globalAlpha: 1, globalCompositeOperation: 'source-over',
      arc(x, y, radius) { assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(radius) && radius >= 0); },
      ellipse(x, y, rx, ry) { assert.ok([x, y, rx, ry].every(Number.isFinite) && rx >= 0 && ry >= 0); },
      createRadialGradient() { return { addColorStop() {} }; },
      createLinearGradient() { return { addColorStop() {} }; }
    }, { get: (context, key) => context[key] ?? (() => {}) });
  }
}

function makeApp(shared = new Map(), { coarse = false, reduced = false, clipboard, random, indexedDB } = {}) {
  const window = eventTarget({ innerWidth: 1024, innerHeight: 768, setInterval: () => 1 });
  const document = new Element('document');
  document.document = document;
  document.innerHTML = html;
  document.parent = window;
  document.documentElement = document.querySelector('html');
  document.body = document.querySelector('body');
  document.createElement = tag => new Element(tag, document);
  document.getElementById = id => document.querySelector('#' + id);
  const motion = eventTarget({ matches: reduced }), frames = new Map();
  let resolution, storageWrites = 0;
  let nextFrame = 1, failWrites = false;
  const localStorage = {
    getItem: key => shared.get(key) ?? null,
    setItem(key, value) {
      storageWrites++;
      if (failWrites) throw new Error('storage write failed');
      shared.set(key, value);
    }
  };
  const lockQueue = lockQueues.get(shared) ?? new Map();
  lockQueues.set(shared, lockQueue);
  const locks = {
    request(name, work) {
      const request = (lockQueue.get(name) ?? Promise.resolve()).then(work);
      lockQueue.set(name, request.catch(() => {}));
      return request;
    }
  };
  const context = createContext({
    window, document, localStorage, indexedDB, navigator: { clipboard, locks }, devicePixelRatio: 2,
    testRunRandom: random, WebGL2RenderingContext: class {},
    Image: class {
      width = 1024;
      height = 768;
      naturalWidth = 1024;
      set src(value) { this.url = value; this.onload(); }
      get src() { return this.url; }
    },
    matchMedia(query) {
      if (query.includes('pointer')) return { matches: coarse };
      if (query.includes('resolution')) return resolution = eventTarget({ matches: true });
      return motion;
    },
    getComputedStyle: () => ({ gridTemplateColumns: '40px 40px 40px 40px' }),
    performance: { now: () => 0 },
    requestAnimationFrame: callback => { const id = nextFrame++; frames.set(id, callback); return id; },
    cancelAnimationFrame: id => frames.delete(id)
  });
  for (const [file, source] of scripts) {
    runInContext(source, context, { filename: file });
    if (file === 'engine.js') runInContext(`MAW.Run = class extends MAW.Run {
      constructor(core, upgrades, random, mode, overrun) {
        super(core, upgrades, testRunRandom ?? random, mode, overrun);
        globalThis.currentRun = this;
      }
    }`, context);
    if (file === 'music.js') runInContext('AudioKit.Engine = class extends AudioKit.Engine { constructor() { super(); globalThis.audio = this; } }', context);
    if (file === 'scene.js') runInContext('Space.Scene = class extends Space.Scene { constructor(...args) { super(...args); globalThis.scene = this; } }', context);
  }
  const $ = selector => document.querySelector(selector);
  const tap = selector => {
    const node = $(selector);
    assert.ok(node, selector);
    return node.click();
  };
  const frame = stamp => {
    for (const [id, callback] of [...frames]) {
      if (frames.delete(id)) callback(stamp);
    }
  };
  return {
    $, tap, frame, window, document, audio: context.audio, frames,
    get run() { return context.currentRun; }, get scene() { return context.scene; },
    get storageWrites() { return storageWrites; },
    save: key => JSON.parse(shared.get(key) ?? 'null'),
    failWrites: value => { failWrites = value; },
    receiveStorage: key => emit(window, 'storage', { key, storageArea: localStorage }),
    setMotion: matches => { motion.matches = matches; emit(motion, 'change', { matches }); },
    setPixelRatio(value) {
      context.devicePixelRatio = value;
      if (resolution) emit(resolution, 'change', { matches: false });
    },
    key: (code, target = document.body) => emit(target, 'keydown', { code }),
    action: id => tap('[data-action="' + id + '"]'),
    typeVolume(key, value, commit = true) {
      const slider = $('#' + key);
      slider.value = String(value);
      emit(slider, 'input');
      if (commit) emit(slider, 'change');
    }
  };
}

function quiet(run) {
  run.enemies.length = 0;
  run.weapons.length = 0;
  run.spawnCredit = -10000;
  run.nextPulse = run.nextElite = run.nextAnomaly = run.nextFleet = Infinity;
}

function seededFlight(shared) {
  let seed = 42, stamp = 0;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const app = makeApp(shared, { reduced: true, random });
  function fly(seconds) {
    const start = app.run.time, finish = start + seconds;
    const directions = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    for (let i = 0; i < 15 * seconds + 15 && app.run.time < finish; i++) {
      if (app.run.phase === 'draft') {
        app.key('Digit1', app.$('#dialog'));
        continue;
      }
      assert.equal(app.run.phase, 'running');
      const direction = directions[Math.floor((app.run.time - start) / 2.2) % directions.length];
      for (const code of directions) if (code !== direction) emit(app.window, 'keyup', { code });
      app.key(direction);
      if (i % 10 === 2) app.key('Space');
      app.frame(stamp += 100);
    }
    while (app.run.phase === 'draft') app.key('Digit1', app.$('#dialog'));
    assert.ok(app.run.time >= finish, 'the browser frame loop advanced the live run');
  }
  return { app, fly, nextFrame: () => app.frame(stamp += 100) };
}

function earnedMatter(run) {
  return Math.floor(run.consumed / 100) + 2 * Math.floor(run.time / 60) + 5 * run.bossKills + run.bountyDM;
}

test('legacy and malformed payloads launch safely and legacy records suppress first-flight hints', () => {
  const legacy = stored(saveKey, { dm: 19, bestTime: 77, bestKills: 0, bestLevel: 3, core: 'pulsar',
    lang: 'en', musicMuted: true, upgrades: { mass: 1 } });
  legacy.set(settingsKey, '{ ');
  legacy.set(onboardingKey, '{"started":"yes","seen":"move"}');
  const returning = makeApp(legacy);
  assert.match(returning.$('[data-mode="survival"]').textContent, /01:17/);
  assert.equal(returning.$('#guide-dot').hidden, true);
  returning.tap('#start');
  assert.equal(returning.run.coreId, 'pulsar');
  assert.equal(returning.run.mass, 105);
  assert.equal(returning.audio.musicMuted, true);
  assert.equal(returning.$('#onboarding-toast').hidden, true);
  assert.equal(returning.scene.damageNumbers, true);

  for (const raw of ['{!', '[]', '{"core":{"toString":null},"mode":true,"upgrades":{"mass":"99","hull":1e999},"dm":-10,"riftRecord":0}']) {
    const shared = new Map([[saveKey, raw], [settingsKey, '[]'], [onboardingKey, 'null']]);
    const fresh = makeApp(shared);
    fresh.tap('#start');
    assert.equal(fresh.run.coreId, 'singularity');
    assert.equal(fresh.run.modeId, 'survival');
    assert.equal(fresh.run.mass, 100);
    assert.equal(fresh.run.maxHp, 100);
    assert.equal(fresh.$('#onboarding-toast').hidden, false);
    assert.deepEqual(fresh.save(onboardingKey), { started: true, seen: ['move'] });
  }
});

test('a live flight round-trips settings and hints, then restarts cleanly during Mass Rain', async () => {
  const shared = new Map([
    [saveKey, '{"lang":"en","core":"constructor","mode":[],"bestLevel":"9","dm":-4,"upgrades":{"hull":"5","mass":1e300}}'],
    [settingsKey, '{"musicVolume":'],
    [onboardingKey, '{"started":"yes","seen":"move"}']
  ]);
  const { app, fly } = seededFlight(shared);
  app.tap('#start');
  const first = app.run, scene = app.scene;
  assert.equal(first.coreId, 'singularity');
  assert.equal(first.modeId, 'survival');
  assert.equal(first.mass, 225);
  assert.equal(first.maxHp, 100);
  assert.equal(app.audio.musicVolume, 1);
  app.tap('#onboarding-dismiss');
  fly(8);
  assert.ok(first.kills > 0);
  assert.deepEqual(app.save(onboardingKey).seen.slice(0, 2), ['move', 'devour']);
  app.tap('#pause');
  const frozen = [first.time, first.mass, first.xp, first.kills];
  app.action('settings');
  const quality = app.$('#quality');
  quality.value = 'medium';
  emit(quality, 'change');
  app.typeVolume('musicVolume', 37);
  app.typeVolume('sfxVolume', 19);
  app.action('damage-numbers');
  app.action('shake');
  await finishSaves();

  const { app: reloaded, fly: flyReloaded } = seededFlight(shared);
  reloaded.tap('#start');
  assert.equal(reloaded.$('#onboarding-toast').hidden, true);
  assert.equal(reloaded.scene.damageNumbers, false);
  assert.equal(reloaded.audio.musicVolume, .37);
  assert.equal(reloaded.audio.sfxVolume, .19);
  assert.deepEqual(reloaded.save(settingsKey), { quality: 'medium', webgl: true, damageNumbers: false, musicVolume: 37, sfxVolume: 19 });
  assert.equal(reloaded.save(saveKey).shake, true);
  assert.deepEqual(reloaded.save(onboardingKey), app.save(onboardingKey));
  flyReloaded(2);

  app.receiveStorage(settingsKey);
  app.receiveStorage(onboardingKey);
  assert.deepEqual([first.time, first.mass, first.xp, first.kills], frozen);
  app.action('back-pause');
  app.action('resume');
  fly(2);
  first.time = 131.95;
  fly(.2);
  assert.ok(first.massRain && first.massRain.batch > 0);

  const earned = earnedMatter(first);
  const best = { bestTime: Math.floor(first.time), bestKills: first.kills, bestLevel: first.level };
  const records = () => {
    const { bestTime, bestKills, bestLevel } = app.save(saveKey);
    return { bestTime, bestKills, bestLevel };
  };
  app.tap('#pause');
  app.action('restart');
  await finishSaves();
  const second = app.run;
  assert.equal(first.phase, 'retired');
  assert.notEqual(first, second);
  assert.equal(app.scene, scene);
  assert.equal(scene.particles.count, 0);
  assert.equal(scene.flares.count, 0);
  assert.equal(second.time, 0);
  assert.deepEqual([second.massRain, second.gravityTideActive, second.visibleBanner], [null, false, null]);
  assert.equal(app.$('#onboarding-toast').hidden, true);
  assert.equal(app.save(saveKey).dm, earned);
  assert.deepEqual(records(), best);

  fly(2);
  app.tap('#pause');
  app.action('quit');
  await finishSaves();
  assert.deepEqual(records(), best);
  assert.equal(app.save(saveKey).dm, earned + earnedMatter(second));
});

test('a legacy save records a simulated Rift defeat and only improves the beaten record', async () => {
  const shared = stored(saveKey, {
    lang: 'en', core: 'whitehole', mode: 'rift', upgrades: { mass: 1 }, dm: 19,
    bestTime: 77, bestKills: 99, bestLevel: 8, riftRecord: { bestTime: 75, bestKills: 0, bestLevel: 20 }
  });
  shared.set(settingsKey, '{"damageNumbers":"no","sfxVolume":-5,"quality":"invalid"}');
  shared.set(onboardingKey, 'null');
  const { app, fly, nextFrame } = seededFlight(shared);
  app.tap('#start');
  const run = app.run;
  assert.equal(run.mass, 125);
  assert.equal(app.$('#onboarding-toast').hidden, true);
  assert.equal(app.scene.damageNumbers, true);
  assert.equal(app.audio.sfxVolume, 0);
  fly(8);
  assert.ok(run.kills > 0 && run.level < 20);
  run.invulnerable = 0;
  run.hostileOrb(run.x, run.y, 0, 0, run.maxHp + 1);
  nextFrame();
  assert.equal(run.phase, 'lost');
  assert.equal(run.hp, 0);
  await finishSaves();
  assert.equal(app.$('#dialog').dataset.kind, 'result');
  assert.equal(app.save(saveKey).dm, 19 + earnedMatter(run));
  const { bestTime, bestKills, bestLevel, riftRecord, endlessRecord } = app.save(saveKey);
  assert.deepEqual({ bestTime, bestKills, bestLevel }, { bestTime: 77, bestKills: 99, bestLevel: 8 });
  assert.deepEqual(riftRecord, { bestTime: 75, bestKills: run.kills, bestLevel: 20 });
  assert.deepEqual(endlessRecord, { bestTime: 0, bestKills: 0, bestLevel: 0 });
});

test('repeated settlement banks one reward and the rounded elapsed time', async () => {
  const app = makeApp(stored(saveKey, { lang: 'en', mode: 'endless', bestTime: 75, dm: 19 }));
  app.tap('#start');
  const run = app.run;
  quiet(run);
  run.director = () => {};
  for (let i = 0; i < 60 * 49; i++) run.step(1 / 49);
  assert.equal(Math.floor(run.time), 59);

  app.tap('#pause');
  app.action('quit');
  assert.equal(run.phase, 'retired');
  // Closing the dialog asks for settlement again while the first save is pending.
  const dialog = app.$('#dialog');
  dialog.close();
  emit(dialog, 'close');
  emit(dialog, 'close');
  await finishSaves();

  const { dm, bestTime, endlessRecord } = app.save(saveKey);
  assert.equal(dm, 21);
  assert.equal(bestTime, 75);
  assert.deepEqual(endlessRecord, { bestTime: 60, bestKills: 0, bestLevel: 1 });
  assert.equal(dialog.dataset.kind, 'result');
  assert.equal(app.$('#dialog tbody tr').children[1].textContent.trim(), '01:00 New best');
});

test('failed settlement offers a save retry that cannot double credit rewards', async () => {
  const app = makeApp(stored(saveKey, { dm: 20, bestTime: 9, lang: 'en' }));
  app.tap('#start');
  app.run.time = 65;
  app.run.feed(200);
  app.failWrites(true);
  app.tap('#pause'); app.action('quit');
  await finishSaves();
  const warning = app.$('#save-warning');
  assert.equal(warning.hidden, false);
  assert.equal(app.save(saveKey).dm, 20);
  app.tap('#save-retry');
  await finishSaves();
  assert.equal(warning.hidden, false);
  app.failWrites(false);
  app.tap('#save-retry');
  await finishSaves();
  assert.equal(warning.hidden, true);
  assert.equal(app.save(saveKey).dm, 24);
  app.key('KeyM');
  await finishSaves();
  assert.equal(app.save(saveKey).dm, 24);
});

test('level seven in any flight opens one free path even with zero DM and no repeat claim after a reload', async () => {
  for (const lang of ['zh', 'en']) {
    const shared = stored(saveKey, { lang, mode: 'rift', bestLevel: 6 });
    const app = makeApp(shared);
    app.tap('#archive-open');
    assert.match(app.$('[data-train="tide"]').textContent, /LV\.7/);
    assert.equal(app.$('[data-train="tide"]').disabled, true);
    app.action('close');
    app.tap('#overrun'); app.tap('#start');
    quiet(app.run);
    app.run.time = 10; app.run.level = 6; app.run.xp = require('../engine.js').xpNeeded(6);
    app.frame(0); app.frame(25);
    app.key('Digit1');
    app.key('KeyP'); app.action('quit');
    await finishSaves();
    const free = lang === 'en' ? /free path/i : /免费专长/;
    assert.match(app.$('[data-action="archive"]').textContent, free);
    app.action('archive');
    assert.ok(!app.$('[data-train="tide"]').disabled);
    assert.match(app.$('[data-train="tide"]').textContent, lang === 'en' ? /Claim/ : /领取/);
    app.tap('[data-train="tide"]');
    await finishSaves();
    assert.equal(app.save(saveKey).dm, 0);
    assert.deepEqual(app.save(saveKey).training, { storm: 0, tide: 1, drift: 0 });
    const next = makeApp(shared);
    next.tap('#archive-open');
    assert.match(next.$('[data-train="drift"]').textContent, /40 DM/);
    assert.equal(next.$('[data-train="drift"]').disabled, true);
    assert.match(next.$('[data-train="tide"]').textContent, /LV\.14/);
  }
});

test('replaying an offline claim never purchases a second path after another tab used the free choice', async () => {
  const shared = stored(saveKey, { dm: 210, endlessRecord: { bestLevel: 7 }, lang: 'en' });
  const offline = makeApp(shared), live = makeApp(shared);
  assert.match(live.$('#archive-badge').textContent, /free path/i);
  for (const app of [offline, live]) app.tap('#archive-open');
  offline.failWrites(true);
  offline.tap('[data-train="tide"]');
  await finishSaves();
  live.tap('[data-train="drift"]');
  await finishSaves();
  offline.failWrites(false);
  offline.tap('#save-retry');
  await finishSaves();
  assert.deepEqual(live.save(saveKey).training, { storm: 0, tide: 0, drift: 1 });
  assert.equal(offline.save(saveKey).dm, 210);
  assert.match(offline.$('[data-train="tide"]').textContent, /40 DM/);
});

test('only the first mutation chooses this run’s path, using the training ranks at launch', async () => {
  const shared = stored(saveKey, { dm: 1000, bestLevel: 14, lang: 'en', upgrades: { mass: 2 } });
  const shop = makeApp(shared), other = makeApp(shared);
  other.tap('#start');
  shop.tap('#archive-open');
  assert.ok(!shop.$('[data-equip]'));
  shop.tap('[data-train="storm"]');
  await finishSaves();
  shop.tap('[data-train="storm"]');
  await finishSaves();
  assert.equal(shop.$('[data-train="storm"]').disabled, true);
  other.receiveStorage(saveKey);
  const fresh = makeApp(shared);
  fresh.tap('#start');
  for (const app of [other, fresh]) {
    const run = app.run;
    assert.equal(run.attuned, null);
    assert.equal(run.pathPoints.storm, 0);
    assert.equal(run.upgrades.mass, 2);
    quiet(run);
    run.level = 6; run.time = 10; run.xp = 76;
    app.frame(0); app.frame(30);
    app.key('Digit1');
    assert.equal(run.attuned, 'storm');
    assert.equal(run.pathPoints.storm, app === fresh ? 2 : 1);
  }
  shop.tap('[data-train="tide"]');
  await finishSaves();
  const saved = shop.save(saveKey);
  assert.equal(saved.attuned, undefined);
  assert.equal(saved.dm, 780);
  assert.deepEqual(saved.training, { storm: 2, tide: 1, drift: 0 });
  fresh.key('KeyP'); fresh.action('quit');
  await finishSaves();
  fresh.action('retry');
  assert.equal(fresh.run.attuned, null);
  assert.equal(fresh.run.pathPoints.storm, 0);
  assert.equal(fresh.run.trainingRanks.tide, 1);
});

test('a newer legacy save in IndexedDB keeps its balance and records when training a path', async () => {
  let latest = { revision: 7, dm: 190, upgrades: { mass: 2 }, riftRecord: { bestLevel: 14 } };
  const indexedDB = { open() {
    const request = { result: { transaction() {
      const read = { result: latest }, tx = { objectStore: () => ({
        get: () => read, put: next => { latest = next; }
      }) };
      queueMicrotask(() => { read.onsuccess(); tx.oncomplete(); });
      return tx;
    } } };
    queueMicrotask(() => request.onsuccess());
    return request;
  } };
  const app = makeApp(stored(saveKey, { revision: 6, dm: 100, bestLevel: 7 }), { indexedDB });
  app.tap('#archive-open');
  app.tap('[data-train="storm"]');
  await finishSaves();
  assert.equal(app.save(saveKey).dm, 190);
  assert.equal(latest.revision, 8);
  assert.equal(latest.upgrades.mass, 2);
  assert.equal(latest.riftRecord.bestLevel, 14);
  assert.deepEqual(app.save(saveKey).training, { storm: 1, tide: 0, drift: 0 });
  app.tap('[data-train="storm"]');
  await finishSaves();
  assert.equal(latest.training.storm, 2);
  assert.equal(latest.attuned, undefined);
  assert.equal(app.save(saveKey).dm, 10);
});

test('corrupt or unowned training data cannot activate an invalid path', () => {
  for(const [training,attuned,rank] of [[{},'storm',0],[{drift:80},'drift',3],[{storm:-1},'storm',0],
    [{tide:'3'},'tide',0],[{storm:3},'toString',0]]) {
    const app=makeApp(stored(saveKey,{training,attuned}));
    app.tap('#start');
    assert.equal(app.run.attuned,null);
    assert.equal(app.run.training,0);
    assert.equal(Object.hasOwn(app.run.trainingRanks,attuned) ? app.run.trainingRanks[attuned] : 0,rank);
  }
});

test('archive purchases refresh across tabs without jumping to the top or changing an active flight', async () => {
  const shared = stored(saveKey, { dm: 100, lang: 'en' });
  const shop = makeApp(shared), other = makeApp(shared), pilot = makeApp(shared);
  pilot.tap('#start');
  shop.tap('#archive-open');
  const dialog = shop.$('#dialog');
  dialog.scrollTop = 180;
  shop.$('[data-buy="hull"]').focus();
  other.tap('#archive-open');
  other.tap('[data-buy="horizon"]');
  await finishSaves();
  const writes = shop.storageWrites;
  shop.receiveStorage(saveKey);
  pilot.receiveStorage(saveKey);
  assert.equal(shop.$('[data-buy="horizon"]').dataset.rank, '1');
  assert.match(shop.$('.archive-body').textContent, /85 DM/);
  assert.match(shop.$('#archive-badge').textContent, /85/);
  assert.equal(shop.storageWrites, writes);
  assert.equal(pilot.run.upgrades.horizon, 0);
  assert.equal(dialog.scrollTop, 180);
  assert.ok(shop.document.activeElement === shop.$('[data-buy="hull"]'));
  shop.tap('[data-buy="hull"]');
  // Native buttons lose keyboard focus as soon as they are disabled.
  if (shop.document.activeElement.disabled) shop.document.activeElement.blur();
  await finishSaves();
  assert.equal(dialog.scrollTop, 180);
  assert.equal(shop.$('[data-buy="hull"]').dataset.rank, '1');
  assert.ok(shop.document.activeElement === shop.$('[data-buy="hull"]'));
  shop.tap('[data-buy="hull"]');
  shop.$('[data-buy="horizon"]').focus();
  await finishSaves();
  assert.ok(shop.document.activeElement === shop.$('[data-buy="horizon"]'));
});

test('failed saves rebase rewards, records and purchases over newer data from another tab', async () => {
  const shared = stored(saveKey, { dm: 100, bestTime: 5, bestLevel: 1, lang: 'en' });
  const first = makeApp(shared), second = makeApp(shared);
  first.failWrites(true);
  first.tap('#archive-open');
  first.tap('[data-buy="horizon"]');
  await finishSaves();
  assert.equal(first.$('[data-buy="horizon"]').dataset.rank, '1');
  first.action('close');
  first.tap('#start');
  assert.equal(first.run.upgrades.horizon, 1);
  first.run.time = 65;
  first.run.feed(200);
  first.run.level = 4;
  first.tap('#pause');
  first.action('quit');
  first.key('KeyM');
  await finishSaves();

  second.tap('#archive-open');
  second.tap('[data-buy="horizon"]');
  second.tap('[data-buy="hull"]');
  await finishSaves();
  second.action('close');
  second.tap('#start');
  second.run.time = 130;
  second.run.feed(500);
  second.run.kill(second.run.enemies[0], false);
  second.tap('#pause');
  second.action('quit');
  await finishSaves();
  second.action('menu');
  second.tap('#lang-switch [data-lang="zh"]');
  await finishSaves();
  const newer = second.save(saveKey);

  first.failWrites(false);
  first.action('menu');
  first.tap('#settings-open');
  first.action('shake');
  await finishSaves();
  const merged = first.save(saveKey);
  assert.equal(merged.dm, newer.dm + 4);
  assert.deepEqual(merged.upgrades, newer.upgrades);
  assert.deepEqual([merged.bestTime, merged.bestKills, merged.bestLevel], [130, 1, 4]);
  assert.equal(merged.lang, 'zh');
  assert.equal(merged.muted, true);
  assert.equal(merged.musicMuted, true);
  first.action('shake');
  await finishSaves();
  assert.equal(first.save(saveKey).dm, merged.dm);
});

test('a successful settings edit retries failed progress and onboarding over the latest known saves', async () => {
  const shared = stored(saveKey, { dm: 100, lang: 'en' });
  const first = makeApp(shared), second = makeApp(shared);
  first.failWrites(true);
  first.tap('#settings-open');
  first.typeVolume('sfxVolume', 34);
  first.action('close');
  first.tap('#archive-open');
  first.tap('[data-buy="mass"]');
  await finishSaves();
  first.action('close');
  first.tap('#start');
  assert.match(first.$('#onboarding-text').textContent, /steer/i);
  first.run.time = 65;
  first.run.feed(200);
  first.tap('#pause');
  first.action('quit');
  await finishSaves();
  first.action('menu');
  assert.equal(first.save(saveKey).dm, 100);
  assert.equal(first.save(onboardingKey), null);

  second.tap('#archive-open');
  second.tap('[data-buy="hull"]');
  await finishSaves();
  second.action('close');
  second.tap('#settings-open');
  second.typeVolume('musicVolume', 27);
  first.tap('#archive-open');
  assert.match(first.$('.ledger-col.gold').textContent, /79 DM/);
  first.action('close');
  shared.set(saveKey, '{ invalid');
  shared.set(onboardingKey, '{"started":"yes","seen":53}');
  first.receiveStorage(settingsKey);
  first.receiveStorage(onboardingKey);

  first.failWrites(false);
  first.tap('#settings-open');
  first.action('damage-numbers');
  await finishSaves();
  const merged = first.save(saveKey);
  assert.equal(merged.dm, 79);
  assert.equal(merged.bestTime, 65);
  assert.deepEqual(merged.upgrades, { mass: 1, hull: 1, horizon: 0, reroll: 0 });
  assert.deepEqual(first.save(onboardingKey), { started: true, seen: ['move'] });
  assert.deepEqual(first.save(settingsKey), { quality: 'auto', webgl: true, damageNumbers: false, musicVolume: 27, sfxVolume: 34 });
  first.typeVolume('sfxVolume', 40);
  await finishSaves();
  assert.deepEqual(first.save(saveKey), merged);
});

test('a failed purchase rejected on rebase cannot spend a later reward', async () => {
  const shared = stored(saveKey, { dm: 20, lang: 'en' });
  const first = makeApp(shared), second = makeApp(shared);
  first.failWrites(true);
  first.tap('#archive-open');
  first.tap('[data-buy="horizon"]');
  await finishSaves();
  assert.equal(first.$('[data-buy="horizon"]').dataset.rank, '1');
  first.action('close');

  second.tap('#archive-open');
  second.tap('[data-buy="hull"]');
  await finishSaves();
  second.action('close');
  first.tap('#archive-open');
  assert.equal(first.$('[data-buy="horizon"]').dataset.rank, '0');
  first.action('close');
  second.tap('#start');
  second.run.feed(2000);
  second.tap('#pause');
  second.action('quit');
  await finishSaves();
  assert.equal(second.save(saveKey).dm, 25);

  first.failWrites(false);
  first.tap('#settings-open');
  first.action('shake');
  await finishSaves();
  assert.equal(first.save(saveKey).dm, 25);
  assert.equal(first.save(saveKey).upgrades.horizon, 0);
});

test('open Settings follows other tabs and keeps an in-progress volume edit intact', () => {
  const shared = stored(saveKey, { lang: 'en', musicMuted: true });
  const first = makeApp(shared), second = makeApp(shared);
  first.tap('#settings-open');
  second.tap('#settings-open');
  first.typeVolume('musicVolume', 34, false);
  assert.equal(first.audio.musicVolume, .34);
  assert.equal(first.audio.musicMuted, true);
  second.typeVolume('sfxVolume', 23);
  const quality = second.$('#quality');
  quality.value = 'medium';
  emit(quality, 'change');
  second.action('damage-numbers');
  const writes = first.storageWrites;
  first.receiveStorage(settingsKey);
  first.receiveStorage(settingsKey);
  assert.equal(first.storageWrites, writes);
  assert.equal(first.$('#quality').value, 'medium');
  assert.equal(first.$('#sfxVolume').valueAsNumber, 23);
  assert.equal(first.$('#musicVolume').valueAsNumber, 34);
  assert.equal(first.audio.sfxVolume, .23);
  assert.equal(first.$('[data-action="damage-numbers"]').getAttribute('aria-pressed'), 'false');
  emit(first.$('#musicVolume'), 'change');
  assert.deepEqual(first.save(settingsKey), { quality: 'medium', webgl: true, damageNumbers: false, musicVolume: 34, sfxVolume: 23 });
  first.typeVolume('musicVolume', 90, false);
  first.action('close');
  assert.equal(first.audio.musicVolume, .34);

  const reloaded = makeApp(shared);
  reloaded.tap('#start');
  assert.equal(reloaded.scene.budget.detail.particles, 112);
  assert.equal(reloaded.scene.damageNumbers, false);
  assert.equal(reloaded.audio.musicVolume, .34);
  assert.equal(reloaded.audio.musicMuted, true);
  reloaded.tap('#pause');
  reloaded.action('settings');
  reloaded.action('music');
  assert.equal(reloaded.audio.musicMuted, false);
  assert.equal(reloaded.audio.musicVolume, .34);
  reloaded.setMotion(true);
  assert.equal(reloaded.scene.budget.detail.particles, 20);
  reloaded.setMotion(false);
  assert.equal(reloaded.scene.budget.detail.particles, 112);
});

test('presentation changes redraw the paused field and clearing Settings restores defaults', () => {
  const shared = stored(saveKey, { lang: 'en', bestTime: 10 });
  shared.set(settingsKey, JSON.stringify({ quality: 'medium', damageNumbers: true, sfxVolume: 40 }));
  const app = makeApp(shared);
  app.tap('#start');
  quiet(app.run);
  const labels = [];
  app.scene.c.fillText = value => labels.push(value);
  app.run.hurt(7);
  app.frame(0);
  assert.ok(labels.length);
  app.tap('#pause');
  app.action('settings');
  const time = app.run.time;
  let redraws = 0;
  const draw = app.scene.draw.bind(app.scene);
  app.scene.draw = (...args) => {
    redraws++;
    labels.length = 0;
    draw(...args);
  };

  app.action('damage-numbers');
  assert.equal(redraws, 1);
  assert.deepEqual(labels, []);
  app.setMotion(true);
  assert.equal(redraws, 2);
  assert.equal(app.scene.budget.detail.particles, 20);
  app.typeVolume('musicVolume', 72, false);
  shared.clear();
  const writes = app.storageWrites;
  app.receiveStorage(null);
  assert.equal(app.storageWrites, writes);
  assert.equal(redraws, 3);
  assert.ok(labels.length);
  assert.equal(app.$('#quality').value, 'auto');
  assert.equal(app.$('#sfxVolume').valueAsNumber, 100);
  assert.equal(app.$('#musicVolume').valueAsNumber, 72);
  assert.equal(app.run.time, time);
});

test('an unset shake preference tracks system motion without being saved by unrelated actions', async () => {
  const shared = new Map();
  const app = makeApp(shared, { reduced: true });
  assert.equal(app.frames.size, 0);
  app.tap('#lang-switch [data-lang="en"]');
  await finishSaves();
  assert.equal(Object.hasOwn(app.save(saveKey), 'shake'), false);
  app.tap('#settings-open');
  const shake = () => app.$('[data-action="shake"]').getAttribute('aria-pressed');
  assert.equal(shake(), 'false');
  app.setMotion(false);
  assert.equal(shake(), 'true');
  assert.equal(app.frames.size, 1);
  app.setMotion(true);
  assert.equal(app.frames.size, 0);
  app.action('shake');
  await finishSaves();
  assert.equal(app.save(saveKey).shake, true);
  const reloaded = makeApp(shared, { reduced: true });
  reloaded.tap('#settings-open');
  assert.equal(reloaded.$('[data-action="shake"]').getAttribute('aria-pressed'), 'true');
});

test('a pointer toggle leaves Enter free to launch while keyboard focus stays on Overrun', () => {
  const app = makeApp();
  const toggle = app.$('#overrun');
  toggle.focus();
  emit(toggle, 'click', { detail: 0 });
  assert.equal(app.document.activeElement, toggle);
  assert.equal(app.key('Enter', toggle).defaultPrevented, false);
  emit(toggle, 'click', { detail: 0 });
  app.tap('#overrun');
  assert.ok(app.document.activeElement === app.document.body);
  assert.ok(app.key('Enter', app.document.activeElement).defaultPrevented);
  assert.equal(app.run.overrun, true);
});

test('Overrun is opt-in, separates each route record, shares DM and survives retries without changing the default', async () => {
  const shared = stored(saveKey, { lang: 'en', dm: 26, bestTime: 79, bestKills: 452, bestLevel: 9 });
  const app = makeApp(shared);
  const toggle = app.$('#overrun');
  assert.equal(toggle.getAttribute('aria-pressed'), 'false');
  app.tap('#overrun');
  assert.equal(toggle.getAttribute('aria-pressed'), 'true');
  for (const mode of ['survival', 'rift', 'endless']) {
    app.tap('[data-mode="' + mode + '"]');
    app.tap('#start');
    const run = app.run;
    assert.equal(run.overrun, true);
    run.time = 65;
    run.kill(run.spawn('husk', run.x + 230, run.y, true), false);
    app.key('KeyP');
    assert.match(app.$('#dialog-content').textContent, /Overrun/i);
    app.action('quit');
    await finishSaves();
    assert.match(app.$('.reward-breakdown').textContent, /Overrun \+2/i);
    assert.equal(app.save(saveKey).overrunRecords[mode].bestTime, 65);
    assert.equal(app.save(saveKey).bestTime, 79);
    assert.equal(app.save(saveKey).bestKills, 452);
    assert.equal(app.save(saveKey).riftRecord.bestTime, 0);
    app.action('menu');
    assert.match(app.$('[data-mode="' + mode + '"]').textContent, /01:05/);
  }
  assert.equal(app.save(saveKey).dm, 38);
  const fresh = makeApp(shared);
  assert.equal(fresh.$('#overrun').getAttribute('aria-pressed'), 'false');
  fresh.tap('[data-mode="survival"]');
  assert.match(fresh.$('[data-mode="survival"]').textContent, /01:19/);
  fresh.tap('#overrun');
  assert.match(fresh.$('[data-mode="survival"]').textContent, /01:05/);
  fresh.tap('#start');
  fresh.tap('#pause');
  fresh.action('quit');
  await finishSaves();
  fresh.action('retry');
  assert.equal(fresh.run.overrun, true);
});

test('mutation cards, rerolls and results stay bilingual and never carry over into the next flight', async () => {
  for (const lang of ['zh', 'en']) {
    const clipboard = [];
    const app = makeApp(stored(saveKey, { lang }), { random: () => .1, clipboard: { writeText: s => clipboard.push(s) } });
    app.tap('#start');
    const run = app.run;
    quiet(run);
    run.level = 6; run.time = 12; run.xp = 76;
    app.frame(0); app.frame(40);
    assert.match(app.$('#dialog-title').textContent, lang === 'zh' ? /本局路线/ : /Choose your path/i);
    assert.equal(app.document.querySelectorAll('.is-mutation').length, 3);
    assert.match(app.$('[data-pick="1"]').textContent, lang === 'zh' ? /双星刃/ : /Twin Blades/);
    app.key('KeyR');
    assert.equal(run.rerolls, 1);
    const name = lang === 'zh' ? '坍缩回流' : 'Collapse Dynamo';
    assert.ok(app.$('[data-pick="1"]').textContent.includes(name));
    app.key('Numpad2');
    assert.equal(run.attuned, 'tide');
    assert.ok(run.mutations.has('dynamo'));
    assert.equal(app.$('#dialog').open, false);
    app.key('KeyP');
    assert.ok(app.$('.build-overview').textContent.includes(name));
    app.action('quit');
    await finishSaves();
    assert.ok(app.$('.build-overview').textContent.includes(name));
    app.action('copy');
    await Promise.resolve();
    assert.ok(clipboard[0].includes(name));
    app.action('retry');
    assert.equal(app.run.mutations.size, 0);
  }
});

test('gate relay HUD follows the current target, grants one reroll and records the run on retirement', async () => {
  const app = makeApp(stored(saveKey, { lang: 'en' }), { coarse: true, reduced: true });
  app.tap('#start');
  const run = app.run;
  quiet(run);
  run.time = 21.95;
  app.frame(0); app.frame(100);
  for (let i = 0; i < 3; i++) {
    const point = run.relay.points[i];
    assert.ok(app.$('#guide').textContent.includes((i+1) + '/3'));
    run.x = point.x; run.y = point.y;
    app.frame(200 + 100*i);
  }
  assert.equal(run.rerolls, 3);
  assert.equal(run.relays, 1);
  assert.equal(app.$('#guide').textContent, '');
  assert.match(app.$('#buff-strip').textContent, /OVERDRIVE/);
  app.key('KeyP'); app.action('quit');
  await finishSaves();
  assert.match(app.$('.results-grid').textContent, /Gate relays1/i);
});

test('first flight follows live controls and chain rules, and records each hint once', () => {
  const shared = stored(saveKey, { lang: 'en' });
  const app = makeApp(shared, { coarse: true });
  const note = () => app.$('#onboarding-text').textContent;
  const seen = () => app.save(onboardingKey).seen;
  app.tap('#start');
  assert.match(note(), /^Drag to steer/);
  quiet(app.run);
  app.frame(0);
  app.tap('#onboarding-dismiss');
  app.run.time = .7;
  app.run.kill(app.run.spawn('asteroid', app.run.x, app.run.y), true);
  app.frame(30);
  assert.match(note(), /Devouring builds mass/);
  assert.deepEqual(seen(), ['move', 'devour']);
  app.tap('#onboarding-dismiss');
  app.run.time = 1.5;
  app.run.frenzyUntil = 3;
  app.run.passives.chainKeeper = 2;
  app.frame(60);
  assert.match(note(), /Chain 3 swallows.*3\.9s/);
  app.tap('#onboarding-dismiss');

  app.run.time = 3.2;
  app.run.rerolls = 0;
  app.run.xp = 16;
  app.frame(90);
  assert.equal(app.run.phase, 'draft');
  assert.equal(app.$('#onboarding-toast').hidden, true);
  assert.match(app.$('.draft-onboarding').textContent, /Tap Reroll when available/);
  assert.equal(app.$('[data-action="reroll"]').disabled, true);
  assert.equal(app.$('[data-action="reroll"] kbd'), null);
  assert.deepEqual(seen(), ['move', 'devour', 'chain', 'draft']);
  app.run.activeReady = 5;
  app.key('Digit1', app.$('#dialog'));
  app.frame(120);
  app.run.time = 4.8;
  app.frame(150);
  assert.equal(app.$('#onboarding-toast').hidden, true);
  app.run.time = 5;
  app.frame(180);
  assert.match(note(), /Press Space to use Tidal Surge/);
  app.tap('#onboarding-dismiss');
  app.run.time += 10;
  app.frame(210);
  assert.equal(app.$('#onboarding-toast').hidden, true);
  assert.deepEqual(seen(), ['move', 'devour', 'chain', 'draft', 'active']);

  const reloaded = makeApp(shared, { coarse: true });
  reloaded.tap('#start');
  assert.equal(reloaded.$('#onboarding-toast').hidden, true);
});

test('fullscreen follows browser state, handles denied entry and leaves saves untouched', async () => {
  const app = makeApp(stored(saveKey, { lang: 'en' }));
  app.tap('#settings-open');
  const button = () => app.$('[data-action="fullscreen"]');
  assert.equal(button(), null);
  app.action('close');
  const doc = app.document;
  doc.fullscreenEnabled = true;
  doc.documentElement.requestFullscreen = async () => { doc.fullscreenElement = doc.documentElement; emit(doc, 'fullscreenchange'); };
  doc.exitFullscreen = async () => { doc.fullscreenElement = null; emit(doc, 'fullscreenchange'); };
  app.tap('#settings-open');
  const writes = app.storageWrites;
  assert.equal(button().getAttribute('aria-pressed'), 'false');
  app.action('fullscreen');
  assert.equal(button().getAttribute('aria-pressed'), 'true');
  app.key('KeyF');
  assert.equal(button().getAttribute('aria-pressed'), 'false');
  emit(app.$('#dialog'), 'keydown', { key: 'f', code: 'Unidentified' });
  assert.equal(button().getAttribute('aria-pressed'), 'true');
  emit(app.$('#dialog'), 'keydown', { key: 'F' });
  assert.equal(button().getAttribute('aria-pressed'), 'false');
  doc.documentElement.requestFullscreen = async () => { throw Error('denied'); };
  app.action('fullscreen');
  await Promise.resolve();
  assert.equal(button().getAttribute('aria-pressed'), 'false');
  assert.equal(app.storageWrites, writes);
});

test('late Endless presents the bonus and resumes immediately if a repair leaves only food', () => {
  for (const lang of ['zh', 'en']) {
    const app = makeApp(stored(saveKey, { lang, mode: 'endless' }));
    app.tap('#start');
    const run = app.run;
    quiet(run);
    run.time = 601; run.hp -= 10;
    run.makeDraft = () => run.hp === run.maxHp ? [{kind:'emergency',id:'snack'}]
      : [{kind:'emergency',id:'repair'}, {kind:'emergency',id:'snack'}];
    run.xp = 16 + 24;
    app.frame(0); app.frame(55);
    assert.match(app.$('[data-pick="1"]').textContent, lang === 'zh' ? /8 秒/ : /8s/);
    app.key('Digit1');
    assert.equal(run.phase, 'running');
    assert.equal(run.level, 3);
    assert.equal(app.$('#dialog').open, false);
    assert.equal(run.overdriveUntil, run.time+8);
  }
});

test('the bilingual skill tree previews paid picks and keeps the awakened path through pause and results', async () => {
  for (const lang of ['zh','en']) {
    const app=makeApp(stored(saveKey,{lang,bestLevel:3}));
    app.tap('#start');
    const run=app.run;
    quiet(run);
    run.pathPoints.storm=7; run.pathPoints.tide=4; run.mutations.add('echo');
    run.time=24; run.level=12; run.xp=require('../engine.js').xpNeeded(12);
    run.makeDraft=()=>[{kind:'weapon',id:'spark'},{kind:'weapon',id:'pulse'},{kind:'emergency',id:'snack'}];
    app.frame(0); app.frame(24);
    const awake=lang==='en'?/Chain tempest/:/无尽雷链/;
    assert.match(app.$('[data-pick="0"] .card-path').textContent,awake);
    assert.match(app.$('[data-pick="1"] .card-path').textContent,lang==='en'?/Undertow/:/涤荡/);
    assert.ok(!app.$('[data-pick="2"] .card-path'));
    assert.equal(app.$('#tree-list').hidden,true);
    app.action('tree');
    assert.equal(app.$('#tree-list').hidden,false);
    assert.equal(app.$('[data-action="tree"]').getAttribute('aria-expanded'),'true');
    assert.equal(app.$('#tree-list').querySelectorAll('.tree-node').length,9);
    assert.equal(app.$('#tree-list').querySelectorAll('.tree-node.on').length,3);
    assert.equal(run.phase,'draft');
    app.key('Digit1');
    assert.equal(run.phase,'running');
    assert.equal(run.awakened,'storm');
    app.key('KeyP');
    for (const kind of ['pause','result']) {
      assert.equal(app.$('#dialog').dataset.kind,kind);
      assert.match(app.$('.tree-toggle').textContent,lang==='en'?/Storm awakened/:/雷暴觉醒/);
      app.action('tree');
      assert.equal(app.$('#tree-list').querySelectorAll('.tree-node.on').length,4);
      assert.match(app.$('#tree-list').textContent,lang==='en'?/Awakening locked/:/觉醒已锁/);
      app.action('tree');
      assert.equal(app.$('#tree-list').hidden,true);
      if(kind==='pause') { app.action('quit'); await finishSaves(); }
    }
  }
});

test('choosing a matching mutation at eight points lights up the last node and rerolls keep the preview current', () => {
  const app=makeApp(stored(saveKey,{lang:'en',bestLevel:4}));
  app.tap('#start');
  const run=app.run;
  quiet(run);
  run.time=125; run.level=13; run.xp=require('../engine.js').xpNeeded(13);
  run.pathPoints.tide=8;
  app.frame(0); app.frame(24);
  for (const reroll of [false,true]) {
    if (reroll) app.key('KeyR');
    assert.match(app.$('#tree-list').textContent,/Needs mutation/);
    assert.match(app.$('.draft-grid').textContent,/Devouring tide/);
    assert.match(app.$('[data-branch="tide"][data-tier="2"]').className,/\bready\b/);
    assert.equal(app.$('.draft-grid').querySelectorAll('.card-path').length,3);
    app.action('tree');
  }
  const i=run.choices.findIndex(c=>['blades','dynamo'].includes(c.id));
  app.tap('[data-pick="'+i+'"]');
  assert.equal(run.awakened,'tide');
});

test('inspecting the constellation shows exact requirements and owned parts without spending a pick', async () => {
  for (const lang of ['zh','en']) {
    const app=makeApp(stored(saveKey,{lang,bestLevel:12}));
    app.tap('#start');
    const run=app.run;
    quiet(run); run.addWeapon('pulse');
    run.pathPoints.tide=4; run.time=20; run.level=6; run.xp=76;
    app.frame(0); app.frame(30);
    const hand=run.choices.slice(), rerolls=run.rerolls;
    const examine=() => {
      app.action('tree');
      const button=app.$('[data-branch="tide"][data-tier="2"]');
      assert.ok(button);
      button.click();
      assert.equal(button.getAttribute('aria-pressed'),'true');
      assert.equal(app.$('#tree-list').querySelectorAll('.tree-node[aria-pressed="true"]').length,1);
      const detail=app.$('#tree-detail');
      assert.match(detail.textContent, lang==='en'?/Devouring tide/:/吞星巨浪/);
      assert.match(detail.textContent, /245/);
      assert.match(detail.querySelector('.owned').textContent, lang==='en'?/Graviton Pulse/:/引力脉冲/);
      assert.doesNotMatch(detail.textContent, /undefined|NaN|\{\w+\}/);
    };
    examine();
    assert.match(app.$('#tree-detail').textContent,lang==='en'?/Needs mutation/:/缺同系异变/);
    assert.deepEqual(run.choices,hand);
    assert.equal(run.rerolls,rerolls);
    assert.equal(run.attuned,null);
    app.key('Digit2');
    assert.equal(run.attuned,'tide');
    app.key('KeyP');
    examine();
    assert.doesNotMatch(app.$('#tree-detail').textContent,lang==='en'?/Needs mutation/:/缺同系异变/);
    app.action('quit'); await finishSaves();
    examine();
  }
});

test('the star map previews the chosen branch and its training before committing a level seven pick', () => {
  for (const lang of ['zh','en']) {
    const app=makeApp(stored(saveKey,{lang,bestLevel:24,training:{storm:3},attuned:'tide'}));
    app.tap('#archive-open');
    assert.match(app.$('.training').textContent, /40 DM.*180 DM.*450 DM/);
    assert.ok(!app.$('[data-equip]'));
    app.action('tree');
    app.tap('[data-branch="storm"][data-tier="2"]');
    assert.match(app.$('#tree-detail').textContent, lang==='en'?/Choose Storm.*25%/:/选择雷暴.*25%/);
    assert.equal(app.$('#tree-list').querySelectorAll('.tree-node.on').length,0);
    app.action('close');
    app.tap('#start');
    const run=app.run;
    quiet(run);
    run.time=10; run.level=6; run.xp=require('../engine.js').xpNeeded(6); run.pathPoints.storm=3; run.hp=94.6;
    app.frame(0); app.frame(25);
    const guard=lang==='en'?/Deflection/:/偏转/;
    assert.equal(app.$('.draft-grid').querySelectorAll('.branch-card').length,3);
    assert.equal(app.$('.draft-grid').querySelectorAll('.branch-route').length,3);
    assert.equal(app.$('.tree-toggle').querySelectorAll('.tree-meter').length,3);
    assert.match(app.$('.mutation-round').textContent, guard);
    assert.match(app.$('.mutation-round').textContent, /8/);
    const roles=lang==='en'?['Chain lightning','Clear shots','Move to fire']:['连锁雷击','清弹续航','移动射击'];
    for (const [i,role] of roles.entries()) assert.ok(app.$('[data-pick="'+i+'"]').textContent.includes(role));
    app.action('tree');
    app.tap('[data-branch="storm"][data-tier="1"]');
    app.$('#dialog').scrollTop=100;
    for (const reroll of [false,true]) {
      if (reroll) app.key('KeyR');
      const card=app.$('[data-pick="0"]');
      assert.ok(!app.$('#tree-list').hidden);
      assert.equal(app.$('.tree-toggle').getAttribute('aria-expanded'),'true');
      assert.equal(app.$('#dialog').scrollTop,100);
      assert.match(app.$('#tree-detail').textContent,lang==='en'?/Pick 1 to unlock/:/选 1 即可点亮/);
      assert.equal(app.$('#tree-list').querySelectorAll('.tree-node.ready').length,1);
      assert.match(app.$('.tree-node.ready').textContent,lang==='en'?/Pick 1 to unlock/:/选 1 即可点亮/);
      assert.match(card.textContent,lang==='en'?/\+5 hull/:/修复 5 点/);
      assert.match(card.textContent,guard);
      assert.match(card.textContent,/3 → 5/);
      assert.match(card.textContent,/25%/);
      assert.match(card.textContent,lang==='en'?/Chain tempest/:/无尽雷链/);
      assert.doesNotMatch(app.$('[data-pick="1"]').textContent, /25%/);
      assert.equal(run.attuned,null);
    }
    app.tap('[data-pick="0"]');
    assert.equal(run.guardPath,'storm');
    assert.equal(run.pathPoints.storm,5);
    assert.match(app.$('#loadout').textContent,guard);
    app.key('KeyP');
    app.action('tree');
    assert.match(app.$('#tree-list').textContent,guard);
    assert.equal(app.$('#tree-list').querySelectorAll('.tree-branch.is-focus').length,1);
    assert.equal(app.$('#tree-list').querySelectorAll('.tree-node.on').length,2);
    assert.equal(app.$('#tree-list').querySelectorAll('.tree-node.ready').length,0);
  }
});

test('the map marks every immediate unlock, clears them on reroll and excludes locked awakenings', () => {
  const app=makeApp(stored(saveKey,{lang:'en',bestLevel:25}));
  app.tap('#start');
  const run=app.run;
  quiet(run);
  run.pathPoints={storm:2,tide:7,drift:8};
  run.awakened=run.attuned=run.guardPath='drift';
  run.mutations.add('shell'); run.mutations.add('blades');
  run.level=15; run.time=57; run.xp=require('../engine.js').xpNeeded(15);
  run.makeDraft=avoid=>(avoid?['lance','shard','pulse']:['spark','nova','arc']).map(id=>({kind:'weapon',id}));
  app.frame(0); app.frame(30); app.action('tree');
  const ready=()=>app.$('#tree-list').querySelectorAll('.tree-node.ready');
  assert.equal(ready().length,1);
  ready()[0].click();
  assert.match(app.$('#tree-detail').textContent,/Pick 1 \/ 3 to unlock/);
  app.key('KeyR');
  assert.equal(ready().length,0);
  assert.doesNotMatch(app.$('#tree-detail').textContent,/to unlock/);
  assert.equal(run.awakened,'drift');
  assert.equal(run.phase,'draft');
});

test('drafts show pending picks, actual supply outcomes and only the three obtainable outer slots', () => {
  const app = makeApp(stored(saveKey, { lang: 'en' }));
  app.tap('#start');
  const run = app.run;
  quiet(run);
  run.time = 370;
  run.hp = 87.5;
  run.mass = 111.5;
  run.xp = 16 + 24 + 34;
  run.makeDraft = () => [{ kind: 'emergency', id: 'repair' }, { kind: 'emergency', id: 'snack' }];
  app.frame(0); app.frame(34);
  assert.match(app.$('.draft-lv-tag').textContent, /2 more/);
  assert.match(app.$('[data-pick="0"]').textContent, /88 → 100/);
  assert.match(app.$('[data-pick="1"]').textContent, /111 → 151/);
  assert.match(app.$('.draft-status-strip').textContent, /0 \/ 3/);
  assert.equal(app.$('#loadout').querySelectorAll('.slot').length, 9);
  app.key('Digit1');
  assert.match(app.$('.draft-lv-tag').textContent, /1 more/);
  app.key('Digit2');
  assert.doesNotMatch(app.$('.draft-lv-tag').textContent, /more/);
});

test('the first card marks the route to evolution and rerolling clears the hint', () => {
  for (const lang of ['zh','en']) {
    const app = makeApp(stored(saveKey,{ lang,core:'binary',bestTime:12 }));
    app.tap('#start');
    const run = app.run, hint = lang === 'zh' ? /专精/ : /Focus/i;
    quiet(run); run.addWeapon('spark'); run.weapons[0].level = 3;
    run.time = 5; run.level = 7; run.xp = 94; run.rerolls = 1;
    app.frame(0); app.frame(20);
    assert.match(app.$('[data-pick="0"]').textContent, hint);
    app.key('KeyR');
    assert.doesNotMatch(app.$('#dialog').textContent, hint);
  }
});

test('evolution, charged skill, pause and retry show one consistent Starburst state in either language', async () => {
  for (const lang of ['zh','en']) {
    const app = makeApp(stored(saveKey,{ lang,core:'binary',bestTime:12 }));
    app.tap('#start');
    const run = app.run, title = lang === 'zh' ? /星爆/ : /Starburst/i;
    quiet(run); run.addWeapon('spark'); run.weapons[0].level = 5;
    assert.ok(app.$('#burst-state').hidden);
    run.time = 5; run.level = 7; run.xp = 94;
    app.frame(0); app.frame(20);
    assert.equal(run.phase, 'draft');
    assert.match(app.$('[data-pick="0"]').textContent, title);
    app.key('Digit1');
    assert.equal(run.weapons[0].evolved, true);
    const meter = app.$('#burst-state');
    assert.equal(meter.hidden, false);
    assert.match(meter.textContent, title);
    assert.match(app.$('#blink-action').className, /\bis-charged\b/);
    app.key('Space');
    assert.equal(run.starbursts, 1);
    assert.match(meter.textContent, /0\s*\/\s*160/);
    assert.doesNotMatch(app.$('#blink-action').className, /\bis-charged\b/);
    app.key('KeyP');
    assert.match(app.$('.pause-skill').textContent, title);
    app.action('quit');
    await finishSaves();
    assert.match(app.$('#dialog').textContent, title);
    app.action('retry');
    assert.equal(app.run.starburst, null);
    assert.equal(meter.hidden, true);
  }
});

test('weapon cards show the actual next volley, target cap and range in both languages', () => {
  for (const lang of ['zh','en']) {
    const app = makeApp(stored(saveKey, { lang }));
    app.tap('#start');
    const run = app.run;
    quiet(run);
    for (const id of ['spark','arc','pulse']) {
      run.addWeapon(id);
      run.weapons.at(-1).level = 2;
    }
    run.makeDraft = () => run.weapons.map(w => ({ kind: 'weapon', id: w.id }));
    run.time = 3;
    run.xp = 16;
    app.frame(0); app.frame(20);
    const detail = n => app.$('[data-pick="' + n + '"] .card-detail')?.textContent;
    assert.equal(detail(0), (lang === 'zh' ? '每轮弹数 ' : 'Shots ') + '1 → 2');
    assert.equal(detail(1), (lang === 'zh' ? '目标上限 ' : 'Max targets ') + '3 → 4');
    assert.equal(detail(2), (lang === 'zh' ? '作用半径 ' : 'Radius ') + '160 → 190');
  }
});

test('held movement survives chained picks, but releasing or leaving the tab clears it', () => {
  for (const release of ['held','keyup','blur','hidden']) {
    const app = makeApp();
    app.tap('#start');
    const run = app.run;
    quiet(run);
    run.time = 3;
    run.xp = 40;
    app.key('KeyD');
    app.frame(0); app.frame(20);
    const x = run.x;
    assert.equal(run.phase, 'draft');
    app.key('Digit1');
    assert.equal(run.phase, 'draft');
    if (release === 'keyup') emit(app.window, 'keyup', { code: 'KeyD' });
    if (release === 'blur') emit(app.window, 'blur');
    if (release === 'hidden') {
      app.document.hidden = true;
      emit(app.document, 'visibilitychange');
      app.document.hidden = false;
      emit(app.document, 'visibilitychange');
    }
    app.key('Digit1');
    assert.equal(run.phase, 'running');
    app.frame(40); app.frame(80);
    assert.equal(run.x > x, release === 'held', release);
  }
});

test('only a fresh draft plays the staggered card entrance', () => {
  const app = makeApp();
  app.tap('#start');
  quiet(app.run);
  app.run.time = 3;
  app.run.xp = 40;
  app.frame(0); app.frame(20);
  const cards = () => app.$('.draft-stage').className;
  assert.doesNotMatch(cards(), /is-continuing/);
  app.key('KeyR');
  assert.match(cards(), /is-continuing/);
  app.key('Digit1');
  assert.match(cards(), /is-continuing/);
  app.key('Digit1');
  app.run.xp = 34;
  app.frame(40); app.frame(80);
  assert.doesNotMatch(cards(), /is-continuing/);
});

test('Take All works after a reroll by T or tap, respects held inputs and stops before mutations', () => {
  for (const lang of ['zh', 'en']) {
    const app = makeApp(stored(saveKey, {lang}), {coarse:lang==='zh',random:()=>.15});
    app.tap('#start');
    const run = app.run;
    quiet(run);
    run.time = 4; run.level = 3;
    const cost = n => n*n+5*n+10;
    run.xp = cost(3)+cost(4)+cost(5)+cost(6)+cost(7)+cost(8);
    app.frame(0); app.frame(35);
    const all = () => app.$('[data-action="take-all"]');
    assert.ok(all().textContent.includes(lang==='zh'?'全拿':'Take all'));
    app.key('KeyR');
    const hand = run.choices.map(c => c.id);
    for (const flag of ['repeat','metaKey','altKey','ctrlKey','isComposing']) {
      assert.equal(emit(app.$('#dialog'), 'keydown', { key:'t', [flag]:true }).defaultPrevented, false);
    }
    assert.equal(run.level, 4);
    if (lang==='zh') app.action('take-all');
    else assert.ok(emit(app.$('#dialog'),'keydown',{key:'T',code:'Unidentified'}).defaultPrevented);
    assert.equal(run.level, 7);
    assert.equal(run.phase, 'draft');
    assert.ok(hand.every(id => run.hasOwned(id)));
    assert.equal(run.rerolls, 1);
    assert.equal(all(), null);
    assert.equal(app.key('KeyT').defaultPrevented, false);
    assert.equal(run.mutations.size, 0);
    app.key('Digit2');
    assert.equal(run.mutations.size, 1);
    assert.equal(all(), null);
    app.key('Numpad2'); app.key('Digit1');
    assert.equal(run.phase, 'running');
    assert.equal(run.level, 9);
  }
});

test('draft shortcuts pick each numbered card once with physical or character-only keys', () => {
  const ids = ['horizon', 'grip', 'speed'];
  for (const codes of [['Digit1', 'Digit2', 'Digit3'], ['Numpad1', 'Numpad2', 'Numpad3'], ['', 'Unidentified', undefined]]) {
    const app = makeApp();
    app.tap('#start');
    const run = app.run, dialog = app.$('#dialog');
    quiet(run);
    run.time = 3;
    run.xp = 16 + 24 + 34;
    run.makeDraft = () => ids.map(id => ({ kind: 'passive', id }));
    app.frame(0); app.frame(34);
    for (const flag of ['ctrlKey', 'altKey', 'metaKey', 'isComposing', 'repeat']) {
      assert.equal(emit(dialog, 'keydown', { key: '1', [flag]: true }).defaultPrevented, false);
    }
    assert.equal(emit(dialog, 'keydown', { key: 'p' }).defaultPrevented, false);
    assert.equal(emit(dialog, 'keydown', { key: '4' }).defaultPrevented, false);
    for (const i of [2, 0, 1]) {
      assert.equal(run.phase, 'draft');
      const key = codes[i] === 'Digit1' ? '&' : String(i + 1);
      assert.equal(emit(dialog, 'keydown', { code: codes[i], key }).defaultPrevented, true);
      assert.equal(run.passives[ids[i]], 1);
    }
    assert.equal(run.phase, 'running');
    assert.equal(dialog.open, false);
  }
});

test('P pauses and resumes without a physical code and ignores repeats and modified input', () => {
  const app = makeApp(), dialog = app.$('#dialog');
  const press = props => emit(dialog.open ? dialog : app.document.body, 'keydown', props).defaultPrevented;
  assert.equal(press({ key: 'p' }), false);
  app.tap('#start');
  for (const flag of ['ctrlKey', 'altKey', 'metaKey', 'isComposing', 'repeat']) {
    assert.equal(press({ key: 'P', code: '', [flag]: true }), false);
  }
  assert.equal(press({ key: '1' }), false);
  assert.equal(press({ key: 'p', code: '' }), true);
  assert.equal(dialog.dataset.kind, 'pause');
  assert.equal(press({ key: 'p', repeat: true }), false);
  assert.equal(app.run.phase, 'paused');
  assert.equal(press({ key: 'P', code: 'Unidentified' }), true);
  assert.equal(app.run.phase, 'running');
  assert.equal(dialog.open, false);
});

test('P cannot resume combat from settings or the guide opened while paused', () => {
  const app = makeApp(), dialog = app.$('#dialog');
  app.tap('#start');
  app.key('KeyP');
  for (const panel of ['settings', 'guide']) {
    app.action(panel);
    app.key('KeyP', dialog);
    emit(dialog, 'keydown', { key: 'p' });
    assert.equal(dialog.dataset.kind, panel);
    assert.equal(app.run.phase, 'paused');
    app.action('back-pause');
  }
  app.key('KeyP', dialog);
  assert.equal(app.run.phase, 'running');
});

test('Space uses held directions and keyup releases them even without physical codes', () => {
  const app = makeApp(stored(saveKey, { core: 'wormhole', lang: 'en' }));
  app.tap('#start');
  const run = app.run, { x, y } = run;
  quiet(run);
  const press = (key, props) => emit(app.document.body, 'keydown', { key, ...props });
  for (const flag of ['ctrlKey', 'altKey', 'metaKey', 'isComposing', 'repeat']) press(' ', { [flag]: true });
  assert.equal(run.activeRemaining, 0);
  press('W', { code: '' });
  assert.equal(press(' ', { code: 'Unidentified' }).defaultPrevented, true);
  assert.deepEqual([run.x, run.y], [x, y - 120]);
  emit(app.window, 'keyup', { key: 'w' });
  press('ArrowRight');
  run.time = run.blinkReady - .081;
  press(' ');
  assert.equal(run.bufferedActive, null);
  run.time = run.blinkReady - .08;
  press(' ');
  assert.equal(app.$('#blink-state').textContent, 'Queued');
  emit(app.window, 'keyup', { key: 'ArrowRight', code: 'Unidentified' });
  app.frame(0); app.frame(100);
  assert.deepEqual([run.x, run.y], [x + 120, y - 120]);
  assert.equal(run.bufferedActive, null);
});

test('reroll preview names the guaranteed resonance part in either language and works by touch or R', () => {
  for (const lang of ['zh', 'en']) {
    const app = makeApp(stored(saveKey, { lang }), { random: () => .99 });
    app.tap('#start');
    const run = app.run;
    quiet(run); run.addWeapon('spark');
    run.time = 3; run.xp = 16;
    app.frame(0); app.frame(40);
    const name = lang === 'zh' ? '等离子电弧' : 'Plasma Arc';
    assert.ok(app.$('.reroll-btn').textContent.includes(name));
    if (lang === 'zh') app.key('KeyR');
    else app.action('reroll');
    assert.equal(run.rerolls, 1);
    assert.ok(!app.$('.reroll-btn').textContent.includes(name));
    const i = run.choices.findIndex(c => c.id === 'arc');
    assert.ok(app.$('[data-pick="' + i + '"]').textContent.includes(name));
    app.key('Digit' + (i + 1));
    assert.ok(run.hasSynergy('ionStorm'));
  }
});

test('R rerolls once per press, ignores modifiers and never spends a pick', () => {
  const app = makeApp(), dialog = app.$('#dialog');
  app.tap('#start');
  const run = app.run;
  quiet(run);
  assert.equal(emit(app.document.body, 'keydown', { key: 'r' }).defaultPrevented, false);
  run.time = 3; run.xp = 16;
  app.frame(0); app.frame(34);
  const first = run.choices;
  const press = props => emit(dialog, 'keydown', { key: 'r', ...props });
  for (const flag of ['ctrlKey', 'altKey', 'metaKey', 'isComposing', 'repeat']) press({ [flag]: true });
  assert.equal(run.rerolls, 2);
  assert.equal(press({ code: '' }).defaultPrevented, true);
  assert.equal(run.rerolls, 1);
  assert.ok(run.choices.every(c => !first.some(old => old.kind === c.kind && old.id === c.id)));
  press({ key: 'R', code: 'Unidentified' });
  const last = run.choices;
  assert.equal(run.rerolls, 0);
  assert.equal(app.$('[data-action="reroll"]').disabled, true);
  press();
  assert.equal(run.choices, last);
  assert.equal(run.phase, 'draft');
  assert.equal(emit(dialog, 'keydown', { key: ' ' }).defaultPrevented, false);
  assert.equal(run.activeRemaining, 0);
  app.key('Digit1', dialog);
  assert.equal(run.phase, 'running');
});

test('character-only arrows, Enter, M and Escape work, including keypad Enter', () => {
  for (const code of ['', 'NumpadEnter']) {
    const app = makeApp();
    const press = (key, target = app.document.body) => emit(target, 'keydown', { key });
    press('ArrowRight', app.$('.core-option'));
    const core = app.document.activeElement;
    assert.equal(core?.dataset.core, 'pulsar');
    emit(core, 'keydown', { code, key: 'Enter' });
    assert.equal(app.run?.coreId, 'pulsar');
    press('m');
    assert.ok(app.audio.sfxMuted && app.audio.musicMuted);
    press('M');
    assert.ok(!app.audio.sfxMuted && !app.audio.musicMuted);
    press('Escape');
    assert.equal(app.run.phase, 'paused');
  }
});

test('two master-mute presses restore the chosen mix until a channel is changed manually', async () => {
  for (const muted of [true, false]) {
    const app = makeApp(stored(saveKey, { muted, musicMuted: !muted }));
    app.key('KeyM');
    assert.ok(app.audio.sfxMuted && app.audio.musicMuted);
    app.key('KeyM');
    assert.equal(app.audio.sfxMuted, muted);
    assert.equal(app.audio.musicMuted, !muted);
    await finishSaves();
    assert.equal(app.save(saveKey).musicMuted, !muted);
    app.key('KeyM');
    app.tap('.music-toggle');
    app.tap('.music-toggle');
    app.key('KeyM');
    assert.ok(!app.audio.sfxMuted && !app.audio.musicMuted);
  }
});

test('pointer clicks release HUD focus before Space can toggle the same button again', () => {
  const app = makeApp();
  app.tap('#start');
  const sound = app.$('#hud .sound-toggle'), pause = app.$('#pause');
  sound.focus();
  emit(sound, 'click', { detail: 0 });
  assert.ok(app.document.activeElement === sound);
  sound.click();
  assert.ok(app.document.activeElement === app.document.body);
  pause.focus();
  let focusAtPause;
  pause.addEventListener('click', () => { focusAtPause = app.document.activeElement; }, { capture: true });
  app.tap('#pause .pause-icon');
  assert.ok(focusAtPause === app.document.body);
  app.action('resume');
  app.key('Space');
  assert.ok(app.run.activeRemaining > 0);
});

test('boss music follows the displayed target into its last 30 percent and out of battle', () => {
  const app = makeApp();
  app.tap('#start');
  quiet(app.run);
  const boss = app.run.spawn('knight', app.run.x + 260, app.run.y);
  app.frame(0); app.frame(100);
  assert.equal(app.audio.mode, 'boss');
  assert.equal(app.audio.meta.finalPhase, false);
  boss.hp = boss.maxHp * .3;
  app.frame(200);
  assert.equal(app.audio.meta.finalPhase, true);
  app.key('KeyP'); app.key('KeyP');
  assert.equal(app.audio.meta.finalPhase, true);
  boss.dead = true;
  app.frame(300); app.frame(400);
  assert.equal(app.audio.mode, 'combat');
  assert.equal(app.audio.meta.finalPhase, false);
});

test('after ten minutes the endless progress bar follows each next event and resets on restart', async () => {
  const app = makeApp(stored(saveKey, { mode: 'endless', lang: 'en' }));
  app.tap('#start');
  const run = app.run, bar = app.$('#flight-bar');
  quiet(run);
  app.frame(0);
  let stamp = 0;
  const advance = (to, progress) => {
    run.time = to - 1 / 60;
    app.frame(stamp += 17);
    const scale = Number(bar.style.transform.slice(7, -1));
    assert.ok(Math.abs(scale - progress) < .001, to + 's ' + scale);
  };
  advance(570, .95);
  advance(600, 0);
  assert.match(bar.className, /is-looping/);
  advance(630, .5);
  assert.match(app.$('#next-event-name').textContent, /Abyss/);
  advance(660, 0);
  advance(667.5, .5);
  advance(675, 0);
  advance(693, .5);
  app.key('KeyP');
  app.action('restart');
  await finishSaves();
  assert.doesNotMatch(bar.className, /is-looping/);
  assert.equal(bar.style.transform, 'scaleX(0)');
});

test('steady HUD ticks leave visibility and skill accessibility attributes alone', () => {
  const app = makeApp();
  app.tap('#start');
  quiet(app.run);
  app.frame(0); app.frame(80);
  let writes = 0;
  const action = app.$('#blink-action'), set = action.setAttribute.bind(action);
  action.setAttribute = (key, value) => {
    if (key === 'aria-disabled') writes++;
    set(key, value);
  };
  for (const node of [action, app.$('#boss'), app.$('#next-event'), ...app.$('#chain-cells').children]) {
    let value = node.hidden;
    Object.defineProperty(node, 'hidden', { get: () => value, set: next => { writes++; value = next; } });
  }
  app.frame(160); app.frame(240);
  assert.equal(writes, 0);
  app.key('Space');
  assert.equal(action.getAttribute('aria-disabled'), 'true');
});

test('a multi-devour frame voices the highest chain once without dropping other cues', () => {
  const app = makeApp();
  app.tap('#start');
  quiet(app.run);
  const eats = [], cues = [];
  app.audio.sfx = (id, meta) => id === 'eat' ? eats.push(meta.chain) : cues.push(id);
  for (const chain of [1,2,3,4,5,0,0]) app.run.signal({ id: 'eat', chain });
  app.run.signal('inversion');
  app.frame(0);
  assert.deepEqual(eats, [5]);
  assert.ok(cues.includes('inversion'));
  app.frame(20);
  assert.deepEqual(eats, [5]);
});

test('each core keeps its own skill emblem from selection to the HUD and pause screen', () => {
  const paths = new Set();
  for (const button of makeApp().$('#core-options').children) {
    const id = button.dataset.core;
    const app = makeApp(stored(saveKey, { lang: 'en' }));
    app.$('#core-options').querySelector('[data-core="' + id + '"]').click();
    const emblem = selector => app.$(selector).querySelector('.emblem');
    const mark = emblem('#core-active');
    assert.equal(mark?.getAttribute('aria-hidden'), 'true', id);
    const path = mark.querySelector('path').getAttribute('d');
    assert.ok(path && !paths.has(path), id);
    paths.add(path);
    app.tap('#start');
    assert.equal(app.run.coreId, id);
    assert.equal(emblem('#blink-action').querySelector('path').getAttribute('d'), path);
    app.key('KeyP');
    assert.equal(emblem('.pause-skill').querySelector('path').getAttribute('d'), path);
  }
  assert.equal(paths.size, 8);
});

test('pause shows the current core ability and its frozen cooldown in each language', () => {
  const app = makeApp(stored(saveKey, { lang: 'en', core: 'binary' }));
  app.tap('#start');
  app.key('Space');
  app.key('KeyP');
  assert.match(app.$('.pause-skill')?.textContent || '', /Tidal Overdrive.*5\.5s.*2\.4/);
  app.action('settings');
  app.action('lang');
  app.action('back-pause');
  assert.match(app.$('.pause-skill').textContent, /潮汐超频.*5\.5 秒.*2\.4/);
  assert.equal(app.run.activeRemaining, 5.5);
});

test('pausing between HUD ticks freezes the latest skill timer and cancels a queued cast before drawing', () => {
  const app = makeApp(stored(saveKey, { core: 'binary', lang: 'en' }));
  app.tap('#start');
  quiet(app.run);
  app.key('Space');
  app.frame(0); app.frame(100); app.frame(142); app.frame(181);
  app.key('KeyP');
  assert.equal(app.$('#blink-state').textContent, '5.3s');
  assert.match(app.$('.pause-skill').textContent, /5\.3s/);
  app.key('KeyP');
  app.run.time = app.run.activeReady - .05;
  app.key('Space');
  assert.equal(app.$('#blink-state').textContent, 'Queued');
  app.key('KeyP');
  assert.equal(app.run.bufferedActive, null);
  assert.equal(app.$('#blink-state').textContent, '0.1s');
  assert.match(app.$('.pause-skill').textContent, /0\.1s/);
});

test('the skill charge stays above the core artwork, including in reduced motion', () => {
  for (const reduced of [false, true]) {
    const app = makeApp(stored(saveKey, { core: 'binary' }), { reduced });
    app.tap('#start');
    const { run, scene } = app, ctx = scene.c;
    quiet(run);
    run.triggerActive();
    run.time = run.activeReady / 2;
    let portrait = false, progress = 0, radius = 0;
    ctx.drawImage = image => { if (image === scene.portraits.binary) portrait = true; };
    ctx.arc = (x, y, r, start, end) => {
      if (portrait && !x && !y && r > run.coreRadius && end - start < Math.PI) {
        progress = end - start; radius = r;
      }
    };
    scene.player(ctx, run, run.stats());
    assert.ok(portrait && progress > 0);
    const half = progress;
    run.time = run.activeReady * .75;
    portrait = false;
    scene.player(ctx, run, run.stats());
    assert.ok(Math.abs(progress - half * 1.5) < 1e-8);
    run.mass = 40000;
    scene.player(ctx, run, run.stats());
    assert.ok(radius > run.coreRadius * 2, 'the charge track clears both bright lobes late in Endless');
  }
});

test('a queued ability shows immediately, survives one input, and clears on focus loss', () => {
  const app = makeApp(stored(saveKey, { core: 'pulsar', lang: 'en' }));
  app.tap('#start');
  quiet(app.run);
  app.run.activeReady = .05;
  app.key('KeyW');
  app.key('Space');
  assert.equal(app.$('#blink-state').textContent, 'Queued');
  assert.equal(app.run.bufferedActive.my, -1);
  emit(app.window, 'blur');
  assert.equal(app.run.phase, 'paused');
  assert.equal(app.run.bufferedActive, null);
  app.action('resume');
  app.frame(0); app.frame(90);
  assert.equal(app.run.activeRemaining, 0);
  assert.equal(app.$('#blink-state').textContent, 'Ready');
});

test('a 55 ms collapse stop leaves the rest of a slow frame playable', () => {
  const app = makeApp();
  app.tap('#start');
  quiet(app.run);
  app.frame(0);
  app.run.beginCollapse();
  app.run.collapse.age = .44;
  app.frame(20);
  assert.equal(app.run.collapse.fired, true);
  app.frame(120);
  assert.equal(app.run.time, 3 / 60);
});

test('tiny touch jitter keeps position and the last aim while larger drags reach full speed', () => {
  const app = makeApp(stored(saveKey, { core: 'wormhole', bestTime: 12 }), { coarse: true });
  app.tap('#start');
  quiet(app.run);
  const field = app.$('#field'), { x, y } = app.run;
  const touch = { pointerType: 'touch', pointerId: 1, clientX: 90, clientY: 90 };
  emit(field, 'pointerdown', touch);
  emit(field, 'pointermove', { ...touch, clientY: 92 });
  app.frame(0);
  app.frame(40);
  assert.equal(app.run.y, y);
  emit(app.$('#blink-action'), 'pointerdown', { pointerType: 'touch', pointerId: 2 });
  assert.equal(app.run.x, x + 120);
  emit(field, 'pointermove', { ...touch, clientY: 55 });
  app.frame(60);
  assert.ok(app.run.y < y - 2);
  emit(field, 'pointercancel', touch);
  const released = app.run.y;
  app.frame(100);
  assert.equal(app.run.y, released);
});

test('a missing WebGL context leaves a playable 2D field and the renderer preference survives reload', () => {
  const shared = stored(settingsKey, { quality: 'medium', musicVolume: 26 });
  const app = makeApp(shared);
  app.tap('#start');
  app.frame(0); app.frame(40);
  assert.equal(app.scene.renderer, 'Canvas 2D');
  assert.ok(app.run.time > 0);
  app.tap('#pause');
  const time = app.run.time;
  app.action('settings');
  assert.equal(app.$('[data-action="webgl"]').getAttribute('aria-pressed'), 'true');
  app.action('webgl');
  assert.equal(app.save(settingsKey).webgl, false);
  assert.equal(app.save(settingsKey).musicVolume, 26);
  assert.equal(app.run.time, time);
  const again = makeApp(shared);
  again.tap('#settings-open');
  assert.equal(again.$('[data-action="webgl"]').getAttribute('aria-pressed'), 'false');
  again.action('webgl');
  assert.equal(again.save(settingsKey).webgl, true);
});

test('a security restriction on WebGL cannot interrupt launch', () => {
  const app = makeApp();
  app.$('#cosmos').getContext = () => { throw Object.assign(new Error('blocked'), { name: 'SecurityError' }); };
  app.tap('#start');
  app.frame(0); app.frame(40);
  assert.equal(app.scene.renderer, 'Canvas 2D');
  assert.ok(app.run.time > 0);
});

function startWebGL(overrides = {}) {
  const app = makeApp(), canvas = app.$('#cosmos'), batches = [];
  const gl = new Proxy({
    canvas, NO_ERROR: 0, getError: () => 0, isContextLost: () => false,
    getProgramParameter: () => true,
    drawArraysInstanced: (mode, first, vertices, count) => batches.push([vertices, count]),
    ...overrides
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  canvas.getContext = type => type === 'webgl2' ? gl : null;
  app.tap('#start');
  return { app, canvas, batches };
}

test('unavailable WebGL drivers fall back and pending shaders keep no full-size surface', () => {
  const blocked = makeApp();
  blocked.$('#cosmos').getContext = () => { throw Object.assign(new Error('unavailable'), { name: 'NotSupportedError' }); };
  blocked.tap('#start');
  assert.equal(blocked.scene.renderer, 'Canvas 2D');
  const { app, canvas } = startWebGL({ getError: () => 1285 });
  assert.equal(app.scene.renderer, 'Canvas 2D');
  assert.ok(canvas.width * canvas.height <= 1);
  app.frame(0); app.frame(40);
  assert.ok(app.run.time > 0);
});

test('WebGL shader compilation can finish during pause without blocking or advancing the flight', () => {
  let done = false, checks = 0;
  const { app, canvas } = startWebGL({
    getExtension: id => id === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 17 } : null,
    getProgramParameter: (program, flag) => {
      if (flag === 17) return done;
      checks++; return true;
    }
  });
  app.frame(0); app.frame(50);
  assert.ok(app.run.time > 0);
  assert.equal(checks, 0);
  assert.equal(app.scene.renderer, 'Canvas 2D');
  assert.equal(canvas.hidden, true);
  assert.ok(canvas.width * canvas.height <= 1);
  app.tap('#pause');
  const time = app.run.time;
  done = true;
  app.frame(100);
  assert.equal(checks, 2);
  assert.equal(app.$('#renderer-name').textContent, 'WebGL 2');
  assert.equal(canvas.width, app.$('#field').width);
  assert.equal(app.run.time, time);
  assert.equal(app.run.phase, 'paused');
});

test('menu stars stay within valid opacity and redraw at most 30 times a second on fast displays', () => {
  const app = makeApp(), ctx = app.$('#menu-canvas').getContext('2d');
  let frames = 0, alpha = 1, lowest = 1;
  ctx.clearRect = () => frames++;
  Object.defineProperty(ctx, 'globalAlpha', {
    get: () => alpha, set: value => { alpha = value; lowest = Math.min(lowest, value); }
  });
  for (let i = 0; i < 144; i++) app.frame(i * 1000 / 144);
  assert.ok(lowest >= 0, 'stars never leak opacity from a previous draw');
  assert.ok(frames >= 25 && frames <= 30, 'redraw count ' + frames);
  app.tap('#settings-open');
  const before = frames;
  app.frame(1200); app.frame(1300);
  assert.equal(frames, before);
  app.action('close');
  app.frame(1400);
  assert.equal(frames, before + 1);
});

test('menu idle time can prepare the renderer without a run or full-size game screen', () => {
  const app = makeApp();
  app.window.requestIdleCallback = task => task();
  emit(app.window, 'load');
  assert.ok(app.scene);
  assert.ok(!app.run);
  assert.notEqual(app.$('#field').width, 2048);
  const prepared = app.scene;
  app.tap('#start');
  assert.equal(app.scene, prepared);
  assert.equal(app.$('#field').width, 2048);
  const off = makeApp(stored(settingsKey, { webgl: false }));
  off.window.requestIdleCallback = task => task();
  emit(off.window, 'load');
  assert.ok(!off.scene);
});

test('WebGL batches visible objects and redraws a frozen run on context loss and recovery', () => {
  const { app, canvas, batches } = startWebGL();
  assert.equal(app.scene.renderer, 'WebGL 2');
  assert.equal(canvas.hidden, false);
  const run = app.run;
  quiet(run);
  run.spawn('drifter', run.x + 120, run.y);
  run.spawn('drifter', run.x + 900, run.y);
  run.drop(run.x + 200, run.y, 2);
  app.scene.spawnShards(run.x, run.y, 3, '#ffffff', 6);
  batches.length = 0;
  app.scene.draw(run, null, false);
  assert.deepEqual(batches, [[4, 5]]);
  app.tap('#pause');
  const frozen = [run.time, run.hp, run.mass, run.kills];
  assert.ok(emit(canvas, 'webglcontextlost').defaultPrevented);
  assert.equal(canvas.hidden, true);
  assert.equal(app.$('#renderer-name').textContent, 'Canvas 2D');
  emit(canvas, 'webglcontextrestored');
  assert.equal(canvas.hidden, false);
  assert.equal(app.$('#renderer-name').textContent, 'WebGL 2');
  assert.deepEqual([run.time, run.hp, run.mass, run.kills], frozen);
  assert.equal(run.phase, 'paused');
});

test('ordinary ships and friendly shots share a batch but hostile shots and bosses stay in front', () => {
  const { app, batches } = startWebGL();
  const { run, scene } = app, drawn = [];
  quiet(run);
  for (const type of Object.keys(scene.sprites)) run.spawn(type, run.x + 125, run.y);
  run.spawn('anchor', run.x + 118, run.y, true);
  run.spawn('drifter', run.x + 113, run.y).flash = .1;
  const p = { x: run.x + 55, y: run.y, life: .3, angle: .2 };
  for (const kind of ['shard', 'spark', 'nova']) run.shots.push({ ...p, kind });
  run.shots.push({ ...p, x: run.x + 3000 }, { ...p, life: 0 });
  run.hostile.push(p);
  const before = JSON.stringify(run.shots);
  scene.c.drawImage = image => drawn.push(image);
  batches.length = 0;
  scene.draw(run, null, false);
  assert.deepEqual(batches, [[4, 16]]);
  assert.equal(JSON.stringify(run.shots), before);
  assert.equal(drawn.filter(img => Object.values(scene.bolts).includes(img)).length, 0);
  for (const img of [scene.sprites.dwarf.tex, scene.sprites.knight.tex, scene.sprites.drifter.white,
    scene.sprites.anchor.tex, scene.eliteHalo, scene.hostileBolt]) assert.ok(drawn.includes(img));
  scene.setPresentation('high', true, false);
  drawn.length = batches.length = 0;
  scene.draw(run, null, false);
  assert.equal(batches.length, 0);
  for (const img of Object.values(scene.bolts)) assert.ok(drawn.includes(img));
});

test('recovering hulls stay in the GPU batch with directional recoil and readable boss details', () => {
  let data;
  const { app, batches } = startWebGL({ bufferSubData: (target, offset, values, from, n) => { data = values.slice(from, from + n); } });
  const { run, scene } = app, drawn = [];
  quiet(run);
  const unit = run.spawn('drifter', run.x + 120, run.y);
  run.flashHit(unit, 45, 0);
  unit.flash = .06;
  const boss = run.spawn('knight', run.x - 150, run.y);
  run.flashHit(boss, 45, Math.PI);
  run.hostileOrb(run.x, run.y + 60, 0, 130, 10);
  scene.c.drawImage = image => drawn.push(image);
  batches.length = 0;
  scene.draw(run, null, false);
  assert.deepEqual(batches, [[4, 1]]);
  assert.ok(Math.abs(data[0] - unit.x - 2.2) < .001);
  assert.equal(data[1], unit.y);
  assert.ok(!drawn.includes(scene.sprites.drifter.flash));
  assert.ok(drawn.includes(scene.sprites.knight.flash));
  assert.equal(drawn.at(-1), scene.hostileBolt);
  scene.setPresentation('high', true, false);
  drawn.length = batches.length = 0;
  scene.draw(run, null, false);
  assert.ok(drawn.includes(scene.sprites.drifter.flash));
  assert.equal(drawn.at(-1), scene.hostileBolt);
});

test('the 2D sky exists only during fallback and hidden screens release their full-size canvases', async () => {
  const { app, canvas } = startWebGL();
  const menu = app.$('#menu-canvas'), field = app.$('#field');
  const pixels = surface => surface ? surface.width * surface.height : 0;
  assert.equal(pixels(menu), 0);
  assert.equal(pixels(app.scene.backplate), 0);
  app.tap('#pause');
  emit(canvas, 'webglcontextlost');
  assert.ok(pixels(app.scene.backplate) > 0);
  app.setPixelRatio(1.25);
  assert.equal(pixels(menu), 0);
  emit(canvas, 'webglcontextrestored');
  assert.equal(pixels(app.scene.backplate), 0);
  assert.equal(pixels(canvas), pixels(field));
  app.action('quit');
  await finishSaves();
  assert.deepEqual([menu.width, menu.height], [1280, 960]);
  assert.equal(pixels(canvas) + pixels(field), 0);
  app.action('retry');
  assert.equal(pixels(menu), 0);
  assert.deepEqual([canvas.width, canvas.height], [1280, 960]);
  assert.equal(pixels(canvas), pixels(field));
  assert.equal(app.scene.renderer, 'WebGL 2');
});

test('pausing freezes camera lead and low quality reduces only the field backing resolution', () => {
  const app = makeApp();
  app.tap('#start');
  quiet(app.run);
  app.frame(0); app.frame(50);
  app.tap('#pause');
  const lead = app.scene.leadX, field = app.$('#field');
  const scale = app.scene.scale, sky = app.scene.backplate;
  emit(app.window, 'resize');
  emit(app.window, 'resize');
  assert.equal(app.scene.leadX, lead);
  app.scene.setPresentation('low', true);
  emit(app.window, 'resize');
  assert.deepEqual([field.width, field.height], [1024, 768]);
  app.scene.setPresentation('high', true);
  emit(app.window, 'resize');
  assert.deepEqual([field.width, field.height], [2048, 1536]);
  assert.equal(app.scene.scale, scale);
  assert.equal(app.scene.backplate, sky);
});

test('attached leeches show live drain separately from evaporation and disappear on release', () => {
  const app = makeApp(stored(saveKey, { lang: 'en', bestTime: 12 }));
  app.tap('#start');
  const run = app.run;
  quiet(run);
  const a = run.spawn('leech', run.x + 20, run.y);
  const b = run.spawn('leech', run.x - 20, run.y);
  app.frame(0); app.frame(75);
  assert.match(app.$('#buff-strip').innerHTML, /2.*−4\/s/);
  run.kill(a, false); run.kill(b, false);
  app.frame(150);
  assert.doesNotMatch(app.$('#buff-strip').innerHTML, /leech/i);
});

test('a second touch casts along the stick and tab hiding pauses without catching up the run clock', () => {
  const app = makeApp(stored(saveKey, { core: 'wormhole', bestTime: 12 }), { coarse: true });
  app.tap('#start');
  quiet(app.run);
  const field = app.$('#field'), skill = app.$('#blink-action');
  emit(field, 'pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 40, clientY: 100 });
  emit(field, 'pointermove', { pointerType: 'touch', pointerId: 1, clientX: 40, clientY: 65 });
  app.frame(0);
  app.frame(25);
  assert.ok(app.run.time > 0);
  const { x, y } = app.run;
  emit(skill, 'pointerdown', { pointerType: 'touch', pointerId: 2 });
  assert.equal(app.run.x, x);
  assert.equal(app.run.y, y - 120);
  assert.equal(field.hasPointerCapture(1), true);

  app.run.time = 132 - .005;
  app.frame(50);
  const rain = app.run.massRain, frozen = app.run.time;
  assert.ok(rain);
  app.document.hidden = true;
  emit(app.document, 'visibilitychange');
  assert.equal(app.run.phase, 'paused');
  assert.equal(field.hasPointerCapture(1), false);
  app.frame(40000);
  assert.equal(app.run.time, frozen);
  assert.equal(rain.batch, 1);
  app.document.hidden = false;
  emit(app.document, 'visibilitychange');
  assert.equal(app.run.phase, 'paused');
  app.action('resume');
  app.frame(50000);
  assert.equal(app.run.time, frozen);
  app.frame(100000);
  assert.ok(app.run.time > frozen && app.run.time <= frozen + .101);
  assert.equal(app.run.massRain, rain);
  assert.equal(rain.batch, 1);
});

test('Space respects a keyboard-focused HUD button and scrolling inside a pause panel keeps it open', () => {
  const app = makeApp();
  app.tap('#start');
  const pause = app.$('#pause');
  pause.focusVisible = true;
  assert.equal(app.key('Space', pause).defaultPrevented, false);
  assert.equal(app.run.activeRemaining, 0);
  pause.click();
  app.action('settings');
  const dialog = app.$('#dialog');
  dialog.scrollTop = 150;
  emit(dialog, 'click', { clientX: 298, clientY: 155 });
  assert.equal(dialog.dataset.kind, 'settings');
  assert.equal(dialog.scrollTop, 150);
  emit(dialog, 'click', { clientX: 10, clientY: 15 });
  assert.equal(dialog.dataset.kind, 'pause');
  assert.equal(app.run.phase, 'paused');
  app.action('resume');
  assert.equal(app.key('Space').defaultPrevented, true);
  assert.ok(app.run.activeRemaining > 0);
});

test('changing language while paused updates a live warning and wipe already on screen', () => {
  const app = makeApp(stored(saveKey, { lang: 'en', mode: 'rift', bestTime: 20 }));
  app.tap('#start');
  quiet(app.run);
  app.run.time = 81 - .005;
  app.frame(0);
  app.frame(20);
  assert.equal(app.$('#banner-title').textContent, 'PULSE KNIGHT');
  for (let i = 0; i < 6; i++) app.run.kill(app.run.spawn('swarmer', app.run.x + 100, app.run.y), false);
  app.run.recordVolley(0, app.run.coreRadius);
  const wipe = app.run.effects.find(effect => effect.kind === 'volley');
  assert.match(wipe.text, /WIPE/);
  app.tap('#pause');
  app.action('settings');
  app.action('lang');
  assert.equal(app.$('#banner-title').textContent, '脉冲骑士');
  assert.match(wipe.text, /瞬灭/);
});

test('the draft previews both resonances and the paused unlock banner translates both', () => {
  const app = makeApp(stored(saveKey, { lang: 'en', bestTime: 20 }));
  app.tap('#start');
  const run = app.run;
  quiet(run);
  run.addWeapon('shard');
  run.passives.horizon = 1;
  run.makeDraft = () => [{ kind: 'weapon', id: 'pulse' }];
  run.time = 3;
  run.xp = 16;
  app.frame(0);
  app.frame(20);
  const callouts = app.$('.draft-card').querySelectorAll('.card-synergy');
  assert.equal(callouts.length, 2);
  assert.match(callouts[0].textContent, /Crystal Well/);
  assert.match(callouts[1].textContent, /Event Horizon Harvest/);

  app.key('Digit1', app.$('#dialog'));
  assert.equal(app.$('#banner-title').textContent, 'RESONANCE · Crystal Well / Event Horizon Harvest');
  assert.match(app.$('#banner-sub').textContent, /homing crystal shards.*full-value mass motes/);
  app.tap('#pause');
  app.action('settings');
  app.action('lang');
  assert.equal(run.phase, 'paused');
  assert.equal(app.$('#banner-title').textContent, '星轨共鸣 · 晶簇引力井 / 视界收割');
  assert.match(app.$('#banner-sub').textContent, /追踪碎晶.*全额质量微粒/);
});

test('the Rift boss entrance gives way to the nova cue and a live pincer before its beams fire', () => {
  const app = makeApp(stored(saveKey, { lang:'en', mode:'rift', bestTime:10 }), { reduced:true });
  app.tap('#start');
  const run = app.run;
  quiet(run);
  run.time = 153 - .005;
  run.nextPulse = 523;
  app.frame(0); app.frame(20);
  assert.equal(app.$('#banner-title').textContent, 'WHITE DWARF');
  for (let i = 1; i <= 27; i++) app.frame(20 + i*100);
  assert.match(app.$('#boss-intent').textContent, /nova/i);
  assert.ok(app.$('#banner').hidden);
  for (let i = 28; i <= 41; i++) app.frame(20 + i*100);
  assert.ok(run.bossWaves.length);
  assert.equal(run.fronts.length, 2);
  assert.ok(run.fronts.every(f => !f.launched));
  assert.equal(app.$('#banner').hidden, false);
  assert.match(app.$('#banner-title').textContent, /pincer/i);
  assert.match(app.$('#banner-sub').textContent, /Overdrive/);
});

test('consecutive drafts freeze the Rift boss introduction and the pincer waiting underneath it', () => {
  const app = makeApp(stored(saveKey, { lang: 'en', mode: 'rift', bestTime: 10 }), { reduced: true });
  app.tap('#start');
  const run = app.run;
  quiet(run);
  run.time = 153 - .005;
  app.frame(0);
  app.frame(20);
  assert.equal(app.$('#banner-title').textContent, 'WHITE DWARF');
  const introduction = run.visibleBanner;
  run.time = 156.9 - .005;
  run.nextPulse = 523;
  run.xp = 45;
  app.frame(40);
  assert.equal(run.phase, 'draft');
  assert.equal(run.visibleBanner, introduction);
  assert.equal(run.fronts.length, 2);
  const time = run.time, rerolls = run.rerolls;
  app.frame(30000);
  app.key('KeyR', app.$('#dialog'));
  assert.equal(run.rerolls, rerolls - 1);
  app.key('Digit1', app.$('#dialog'));
  assert.equal(run.phase, 'draft');
  app.key('Digit1', app.$('#dialog'));
  assert.equal(run.phase, 'running');
  assert.deepEqual([run.level, run.xp, run.time, run.visibleBanner], [3, 5, time, introduction]);
  assert.equal(run.fronts[0].launched, false);
  app.frame(30100);
  assert.equal(run.time, time);
  run.kill(run.enemies.find(enemy => enemy.type === 'dwarf'), false);
  app.frame(30120);
  assert.match(app.$('#banner-title').textContent, /pincer/i);
});

test('zero and huge viewports render safely and unchanged sizes avoid rebuilding the cached sky', () => {
  const app = makeApp();
  app.tap('#start');
  const field = app.$('#field'), menu = app.$('#menu-canvas'), backplate = app.scene.backplate;
  let skyPaints = 0;
  backplate.getContext('2d').drawImage = () => { skyPaints++; };
  emit(app.window, 'resize');
  assert.equal(skyPaints, 0);
  for (const canvas of [field, menu, backplate]) {
    for (const dimension of ['width', 'height']) {
      let size = canvas[dimension];
      Object.defineProperty(canvas, dimension, {
        get: () => size,
        set(value) {
          size = value;
          assert.ok(canvas.width <= 8192 && canvas.height <= 8192);
          assert.ok(canvas.width * canvas.height <= 16_777_216);
        }
      });
    }
  }
  for (const [width, height] of [[0, 0], [1, 1], [4000, 4096], [1, 24000], [24000, 1], [320, 480]]) {
    app.window.innerWidth = width;
    app.window.innerHeight = height;
    emit(app.window, 'resize');
    for (const canvas of [field, menu, backplate]) {
      assert.ok(canvas.width <= 8192 && canvas.height <= 8192);
      assert.ok(canvas.width * canvas.height <= 16_777_216);
    }
    assert.equal(app.scene.backplate, backplate);
  }
  assert.equal(skyPaints, 6);
});

test('DPR changes redraw paused and draft fields and preserve CSS-pixel joystick coordinates', () => {
  const app = makeApp(stored(saveKey, { core: 'wormhole', bestTime: 12 }), { coarse: true });
  app.tap('#start');
  quiet(app.run);
  app.tap('#pause');
  const field = app.$('#field'), menu = app.$('#menu-canvas');
  const transforms = [];
  app.scene.c.setTransform = (...args) => transforms.push(args);
  app.setPixelRatio(1.25);
  assert.deepEqual([field.width, field.height], [1280, 960]);
  assert.equal(menu.width * menu.height, 0);
  assert.deepEqual(transforms.at(-1), [1.25, 0, 0, 1.25, 0, 0]);
  assert.equal(app.run.phase, 'paused');
  assert.equal(app.run.time, 0);
  app.action('resume');
  app.window.innerWidth = 24_000;
  app.window.innerHeight = 1;
  emit(app.window, 'resize');
  const y = app.run.y;
  emit(field, 'pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 23900, clientY: .5 });
  emit(field, 'pointermove', { pointerType: 'touch', pointerId: 1, clientX: 23970, clientY: .5 });
  const x = app.run.x;
  emit(app.$('#blink-action'), 'pointerdown', { pointerType: 'touch', pointerId: 2 });
  assert.equal(app.run.x, x + 120);
  assert.equal(app.run.y, y);
  assert.deepEqual(transforms.at(-1), [field.width / 24000, 0, 0, field.height, 0, 0]);

  app.run.time = 3;
  app.run.xp = 16;
  app.frame(0);
  app.frame(20);
  assert.equal(app.run.phase, 'draft');
  const time = app.run.time, choices = app.run.choices;
  app.window.innerWidth = 640;
  app.window.innerHeight = 480;
  emit(app.window, 'resize');
  app.setPixelRatio(1.5);
  assert.deepEqual([field.width, field.height], [960, 720]);
  assert.equal(app.run.time, time);
  assert.equal(app.run.choices, choices);
  assert.equal(field.hasPointerCapture(1), false);
});

test('a lethal Wraith impact explains how to avoid its return in either language', async () => {
  for (const lang of ['zh','en']) {
    const app = makeApp(stored(saveKey,{lang}));
    app.tap('#start');
    const run = app.run;
    quiet(run); run.hp = 1;
    const ghost = run.spawn('wraith',run.x + 2,run.y);
    ghost.seed = 2; ghost.phased = false;
    app.frame(0); app.frame(35);
    await finishSaves();
    assert.equal(run.defeatCause,'wraith');
    assert.match(app.$('.defeat-tip').textContent,lang === 'zh' ? /幽影.*紫/ : /Wraith.*purple/);
  }
});

test('a defeat explains the final attack in both languages, and retry does not inherit the tip', async () => {
  for (const lang of ['zh', 'en']) {
    const app = makeApp(stored(saveKey, { lang }));
    app.tap('#overrun'); app.tap('#start');
    quiet(app.run);
    app.run.hp = 1;
    app.run.hostileOrb(app.run.x, app.run.y, 0, 10, 10, 'retaliation');
    app.frame(0); app.frame(35);
    await finishSaves();
    assert.equal(app.$('#dialog').dataset.kind, 'result');
    assert.match(app.$('.defeat-tip').textContent, lang === 'zh' ? /精英反击.*吞噬/ : /Elite volley.*[Dd]evour/);
    app.action('retry');
    assert.equal(app.run.defeatCause, null);
    app.key('KeyP'); app.action('quit');
    await finishSaves();
    assert.equal(app.$('.defeat-tip'), null);
  }
});

test('results put retry before the full build and allow one deliberate Enter without overriding focused controls', async () => {
  for (const code of ['Enter','NumpadEnter']) {
    const app = makeApp(stored(saveKey, {lang:'en', core:'binary', mode:'rift'}));
    app.tap('#overrun'); app.tap('#start');
    const previous = app.run;
    previous.feed(250);
    app.key('KeyP'); app.action('quit');
    await finishSaves();
    const panel = app.$('#dialog'), total = app.save(saveKey).dm;
    assert.equal(panel.dataset.kind, 'result');
    const block = app.$('.dialog-pad').children;
    assert.ok(block.indexOf(app.$('.dialog-actions')) < block.indexOf(app.$('.build-overview')));
    assert.match(app.$('[data-action="retry"]').textContent, /Enter/);
    for (const target of [app.$('[data-action="copy"]'), app.$('[data-action="archive"]'), app.$('#copy-text')]) {
      assert.equal(app.key(code, target).defaultPrevented, false);
    }
    for (const flag of ['repeat','isComposing','ctrlKey','metaKey','altKey']) {
      assert.equal(emit(panel, 'keydown', {code, [flag]:true}).defaultPrevented, false);
    }
    assert.equal(app.$('#dialog').dataset.kind, 'result');
    assert.ok(app.key(code, panel).defaultPrevented);
    const current = app.run;
    assert.notEqual(current, previous);
    assert.equal(current.phase, 'running');
    assert.equal(current.coreId, 'binary');
    assert.equal(current.modeId, 'rift');
    assert.equal(current.overrun, true);
    assert.equal(app.key(code).defaultPrevented, false);
    assert.equal(app.run, current);
    await finishSaves();
    assert.equal(app.save(saveKey).dm, total);
  }
});

test('localized results preserve zero previous bests and copy the same awarded run in both languages', async () => {
  for (const lang of ['en', 'zh']) {
    const shared = stored(saveKey, { lang, bestTime: 0, bestKills: 0, bestLevel: 1 });
    const clipboard = [];
    const app = makeApp(shared, lang === 'en' ? { clipboard: { async writeText(text) { clipboard.push(text); } } } : {});
    app.tap('#start');
    quiet(app.run);
    app.run.kill(app.run.spawn('asteroid', app.run.x, app.run.y), true);
    app.run.kill(app.run.spawn('swarmer', app.run.x, app.run.y), true);
    app.run.kill(app.run.spawn('drifter', app.run.x, app.run.y), false);
    app.run.feed(220);
    app.run.hurt(5);
    app.run.time = 65;
    app.tap('#pause');
    app.action('quit');
    await finishSaves();
    assert.deepEqual(app.$('#dialog tbody').children.map(row => row.children.at(-1).textContent), ['00:00', '0', '1']);
    assert.equal(app.save(saveKey).dm, 4);
    assert.equal(app.save(saveKey).bestKills, 3);
    app.action('copy');
    await Promise.resolve();
    if (lang === 'en') {
      assert.match(clipboard[0], /MAW · RETIRED · SURVIVAL · Singularity/);
      assert.match(clipboard[0], /Mass devoured 15.*4 DM/);
      assert.match(clipboard[0], /Enemies devoured 1.*Enemies destroyed 1.*Hull damage taken 5/);
      assert.equal(app.$('#copy-text').hidden, true);
    } else {
      const textarea = app.$('#copy-text');
      assert.match(textarea.value, /MAW · 主动撤离 · 标准生存 · 奇点/);
      assert.match(textarea.value, /吞噬获得的质量 15.*4 DM/);
      assert.match(textarea.value, /吞噬敌舰 1.*击毁敌舰 1/);
      assert.equal(textarea.hidden, false);
      assert.equal(textarea.selected, true);
    }
  }
});
