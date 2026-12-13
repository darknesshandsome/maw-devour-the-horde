const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const catalog = require('../catalog.js');
const { qualities } = require('../ui.js');

const root = join(__dirname, '..');
const files = Object.fromEntries(readdirSync(root).filter(file => file.endsWith('.js')).map(file => [file, readFileSync(join(root, file), 'utf8')]));
const html = readFileSync(join(root, 'index.html'), 'utf8');
// Inspect both dictionaries directly, since the public translator falls back to Chinese.
const context = {};
runInNewContext(files['i18n.js'].replace('  function setLang(next) {', '  globalThis.languages = DICT;\n  function setLang(next) {'), context);
const { zh, en } = context.languages;
const keys = object => Object.keys(object).sort();
const captures = (source, regex) => [...source.matchAll(regex)].map(match => match[1]);
const literals = source => captures(source, /'([\w-]+)'/g);
const markupKeys = captures(html, /\bdata-i18n="([\w-]+)"/g);

function assertKey(key, location, group) {
  for (const [lang, pack] of Object.entries({ zh, en })) {
    const dictionary = group ? pack[group] : pack;
    assert.ok(Object.hasOwn(dictionary, key), `${location} uses missing ${lang} key ${group ? group + '.' : ''}${key}`);
  }
}

test('zh and en have the same keys, types and interpolation fields, including nested entries', () => {
  function compare(left, right, path) {
    assert.equal(typeof left, typeof right, path);
    assert.equal(Array.isArray(left), Array.isArray(right), path);
    if (left && typeof left === 'object') {
      assert.deepEqual(keys(left), keys(right), path);
      if (Array.isArray(left)) assert.equal(left.length, right.length, path);
      for (const key of Object.keys(left)) compare(left[key], right[key], path + '.' + key);
    } else if (typeof left === 'string') {
      assert.ok(left.trim() && right.trim(), path);
      const fields = value => [...new Set(captures(value, /\{(\w+)\}/g))].sort();
      assert.deepEqual(fields(left), fields(right), path);
      if (path.endsWith('.id')) assert.equal(left, right, path);
    }
  }
  compare(zh, en, 'translations');
});

test('localized catalog items have entries in each language, including the named enemies', () => {
  const groups = {
    modes: ['name', 'sub'], cores: ['name', 'role', 'detail', 'activeName', 'activeDesc'],
    weapons: ['name', 'evo', 'description', 'evolved'], passives: ['name', 'description'],
    mutations: ['name', 'tag', 'description', 'stat'],
    synergies: ['name', 'description'], emergency: ['name', 'description'], archive: ['name', 'description', 'bonus']
  };
  for (const [group, fields] of Object.entries(groups)) {
    for (const [lang, pack] of Object.entries({ zh, en })) {
      assert.deepEqual(keys(pack[group]), keys(catalog[group]), `${lang}.${group}`);
      for (const id of Object.keys(catalog[group])) {
        for (const field of fields) assert.ok(pack[group][id][field], `${lang}.${group}.${id}.${field}`);
      }
    }
  }
  // Enemy catalog entries describe combat stats. Only the names rendered by the guide need this lookup.
  const displayedEnemies = captures(Object.values(files).join('\n'), /\bI18n\.enemy\('([\w-]+)'\)/g);
  for (const id of displayedEnemies) {
    assert.ok(Object.hasOwn(catalog.enemies, id), `unknown enemy ${id}`);
    assertKey(id, 'enemy name', 'enemies');
  }
  assertKey('bossKnight', 'boss name');
  assertKey('bossDwarf', 'boss name');
});

function section(source, starts, ends) {
  const start = source.indexOf(starts), end = source.indexOf(ends, start + starts.length);
  assert.ok(start >= 0 && end > start, `Cannot locate translation key source ${starts}`);
  return source.slice(start, end);
}

test('every t() and tr() key from the runtime scripts and HTML exists in both languages', () => {
  const app = files['app.js'], engine = files['engine.js'];
  const settings = section(app, 'function settingsPanel(', 'function syncVolumeControl(');
  const guide = section(app, 'function guideModal(', 'function aboutModal(');
  const build = section(app, 'function buildOverview(', 'const outcomeKeys');
  const result = section(app, 'function resultPanel(', 'async function copySummary(');
  const outcome = section(app, 'const outcomeKeys', 'const resultNumber');
  const summary = section(app, 'async function copySummary(', 'function clearFrame(');
  const dynamic = {
    'node.dataset.i18n': markupKeys,
    label: [
      ...captures(settings, /(?:toggle|volume)\('[\w-]+', '([\w-]+)'\)/g),
      ...captures(guide, /^\s+\['([\w-]+)', '[\w-]+', '[\w-]+'\]/gm),
      ...literals(section(app, 'const label = contact', 'if (label !== hullKey)')),
      ...captures(build, /\bgroup\('([\w-]+)'/g)
    ],
    key: [
      ...captures(guide, /\['[\w-]+', '(guideMode[\w-]+)'\]/g),
      ...captures(result, /\['(res[\w-]+)',/g),
      ...captures(summary, /\bstat\('([\w-]+)'/g)
    ],
    keyboard: captures(guide, /^\s+\['[\w-]+', '([\w-]+)', '[\w-]+'\]/gm),
    touch: captures(guide, /^\s+\['[\w-]+', '[\w-]+', '([\w-]+)'\]/gm),
    "'hudMass' + trend": literals(section(app, 'const trend =', 'const trendEl')).map(suffix => 'hudMass' + suffix),
    title: [...captures(build, /\bbuildOverview\([^,]+, '([\w-]+)'\)/g),
      ...captures(result, /\bbuildOverview\([^,]+, '([\w-]+)'\)/g),
      ...captures(outcome, /:\s*\['([\w-]+)'/g)],
    badge: captures(outcome, /:\s*\['[\w-]+', '([\w-]+)'/g),
    'b.key': captures(section(engine, 'const BUFFS', 'const bodyRadius'), /key:'([\w-]+)'/g)
  };
  dynamic['outcomeKeys[phase][1]'] = dynamic.badge;

  for (const key of markupKeys) assertKey(key, 'index.html');
  const eventMarks = section(engine, 'const MILESTONES', 'const DASH');
  const nextEvent = section(engine, 'nextEvent()', 'hasOwned(');
  for (const key of [...captures(eventMarks, /(\w+):/g), ...captures(nextEvent, /\['(\w+)',/g)]) {
    assertKey(key, 'next event HUD', 'upcoming');
  }
  for (const quality of qualities) assertKey(quality, 'Settings quality', 'qualityLabels');

  const forwarding = new Set(['app.js:I18n.t(key', 'engine.js:i18n.t(key', 'engine.js:tr(key', 'scene.js:I18n.t(k', 'i18n.js:t(key']);
  for (const [file, source] of Object.entries(files)) {
    for (const match of source.matchAll(/\b((?:\w+\.)?t|tr|noticeText)\s*\(\s*([^,\n)]+)/g)) {
      const [, call, argument] = match, expr = argument.trim();
      if (forwarding.has(`${file}:${call}(${expr}`)) continue;
      const location = file + ':' + (source.slice(0, match.index).split('\n').length);
      const literal = expr.match(/^['"]([\w-]+)['"]$/);
      const ternary = expr.match(/\?\s*'([\w-]+)'\s*:\s*'([\w-]+)'$/);
      const possible = literal ? [literal[1]] : ternary ? ternary.slice(1) : dynamic[expr];
      assert.ok(possible?.length, `${location} has an unaudited translation expression ${expr}`);
      for (const key of possible) assertKey(key, location);
    }
  }
});
