const test = require('node:test');
const assert = require('node:assert/strict');
const Progress = require('../progress.js');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const record = () => ({ bestTime: 0, bestKills: 0, bestLevel: 0 });

test('a writable profile survives reload when embedded browsers deny both lock APIs', async () => {
  const source = readFileSync(require.resolve('../progress.js'), 'utf8') + '\nMAWProgress';
  const denied = Object.assign(new Error('blocked'), { name: 'SecurityError' });
  for (const navigator of [{}, { get locks() { throw denied; } }, { locks: { request: async () => { throw denied; } } }]) {
    const api = runInNewContext(source, { navigator });
    let disk = { ...record(), dm: 0 };
    const load = () => api.create(() => disk, next => { disk = next; return true; }, api.writerLock('pilot'));
    const tab = load();
    await tab.change(save => api.credit(save, 'survival', record(), 42));
    await tab.flush();
    assert.equal(load().current().dm, 42);
    assert.equal(disk.revision, 1);
  }
});

test('a closed profile gate falls back to Web Locks and reopens on the next save', async () => {
  let opens = 0, locks = 0, writes = 0;
  const indexedDB = { open() {
    opens++;
    const req = { result: { transaction() { throw Object.assign(new Error('closed'), { name: 'InvalidStateError' }); } } };
    queueMicrotask(() => req.onsuccess());
    return req;
  } };
  const navigator = { locks: { request: async (name, work) => { locks++; return work(); } } };
  const api = runInNewContext(readFileSync(require.resolve('../progress.js'), 'utf8') + '\nMAWProgress', { indexedDB, navigator });
  const exclusive = api.writerLock('pilot');
  await exclusive(() => writes++);
  await exclusive(() => writes++);
  assert.deepEqual([opens, locks, writes], [2, 2, 2]);
});

test('blocked, missing or aborted save gates never hang or double-credit a flight', async () => {
  const source = readFileSync(require.resolve('../progress.js'), 'utf8') + '\nMAWProgress';
  for (const failure of ['blocked', 'missing', 'before', 'after', 'put']) {
    let escaped;
    const indexedDB = { open() {
      const request = { result: { transaction() {
        if (failure === 'missing') throw Object.assign(new Error('missing gate'), { name: 'NotFoundError' });
        const read = {}, tx = { objectStore: () => ({
          get: () => read, put() { if (failure === 'put') throw new Error('inactive transaction'); }
        }) };
        queueMicrotask(() => {
          if (failure === 'after' || failure === 'put') {
            try { read.onsuccess(); } catch (error) { escaped = error; }
          }
          tx.onabort();
        });
        return tx;
      } } };
      queueMicrotask(() => failure === 'blocked' ? request.onblocked?.() : request.onsuccess());
      return request;
    } };
    const api = runInNewContext(source, { indexedDB, navigator: {} });
    let disk = { ...record(), dm: 10 }, writes = 0;
    const tab = api.create(() => disk, next => { writes++; disk = next; return true; }, api.writerLock('pilot'));
    const saving = tab.change(save => api.credit(save, 'survival', record(), 5));
    await Promise.race([saving, new Promise(resolve => setImmediate(resolve))]);
    assert.equal(disk.dm, 15, failure);
    assert.equal(escaped, undefined);
    await tab.flush();
    assert.equal(writes, 1);
    assert.equal(tab.hasPending, false);
  }
});

function twoTabs(dm = 100) {
  let disk = { dm, ...record(), riftRecord: record(), endlessRecord: record(), upgrades: { mass: 0, hull: 0 } };
  let turn = Promise.resolve(), writable = true;
  const exclusive = work => (turn = turn.then(work));
  const tab = () => Progress.create(() => structuredClone(disk), next => {
    if (writable) disk = structuredClone(next);
    return writable;
  }, exclusive);
  return { a: tab(), b: tab(), stored: () => disk, allowWrites: value => { writable = value; } };
}

const mass = save => Progress.purchase(save, 'mass', 0, 10);
const hull = save => Progress.purchase(save, 'hull', 0, 15);

test('training purchases use any route record, recheck rank under the lock and save no path choice', async () => {
  const { training } = require('../catalog.js');
  const { a, b, stored } = twoTabs(1000);
  await a.change(save => ({ ...save, training:{storm:0,tide:0,drift:0} }));
  const train = (id, rank, claim = false) => save => Progress.train(save, id, rank, training, claim);
  assert.equal(train('storm',0)(stored()),stored());
  assert.equal(train('storm',0,true)(stored()),stored());
  await a.change(save => Progress.credit(save,'survival',{...record(),bestLevel:7},0));
  await Promise.all([a.change(train('storm',0,true)),b.change(train('tide',0,true))]);
  assert.equal(stored().dm,1000);
  assert.equal(stored().training.tide,0);
  assert.equal(stored().training.storm,1);
  await a.change(train('storm',1));
  assert.equal(stored().dm,1000);
  await b.change(save => Progress.credit(save,'endless',{...record(),bestLevel:14},0,true));
  await a.change(train('storm',1));
  assert.equal(stored().dm,820);
  await a.change(train('storm',2));
  assert.equal(stored().training.storm,2);
  await b.change(save => Progress.credit(save,'rift',{...record(),bestLevel:24},0));
  await a.change(train('storm',2));
  await a.change(train('storm',3));
  await b.change(train('drift',0));
  assert.equal(stored().dm,330);
  assert.equal(stored().attuned,undefined);
  assert.deepEqual(stored().training,{storm:3,tide:0,drift:1});
  const poor={...stored(),dm:2};
  assert.equal(train('drift',1)(poor),poor);
  assert.equal(train('unknown',0)(poor),poor);
});

test('two tabs buy independent archive ranks once against the same balance', async () => {
  const { a, b, stored } = twoTabs();
  await Promise.all([a.change(mass), b.change(hull), b.change(mass)]);
  assert.equal(stored().dm, 75);
  assert.deepEqual(stored().upgrades, { mass: 1, hull: 1 });
  const poor = twoTabs(15);
  await Promise.all([poor.a.change(mass), poor.b.change(hull)]);
  assert.equal(poor.stored().dm, 5);
  assert.deepEqual(poor.stored().upgrades, { mass: 1, hull: 0 });
});

test('recovering a failed preference write keeps another tab’s purchase', async () => {
  const { a, b, stored, allowWrites } = twoTabs();
  allowWrites(false);
  await a.change(save => ({ ...save, muted: true }));
  assert.equal(a.current().muted, true);
  assert.equal(stored().muted, undefined);
  allowWrites(true);
  await b.change(mass);
  await a.change(save => ({ ...save, musicMuted: true }));
  assert.equal(stored().dm, 90);
  assert.equal(stored().upgrades.mass, 1);
  assert.equal(stored().muted, true);
  assert.equal(stored().musicMuted, true);
});

test('Overrun records survive a legacy profile, normal flights and offline changes in a second tab', async () => {
  const { a, b, stored, allowWrites } = twoTabs(0);
  const score = (bestTime, bestKills, bestLevel) => ({ bestTime, bestKills, bestLevel });
  allowWrites(false);
  await a.change(save => Progress.credit(save, 'rift', score(75, 61, 4), 20, true));
  allowWrites(true);
  await b.change(save => Progress.credit(save, 'endless', score(700, 920, 20), 30, true));
  await b.change(save => Progress.credit(save, 'rift', score(90, 42, 6), 10, true));
  await a.change(save => Progress.credit(save, 'rift', score(140, 120, 8), 17));
  assert.deepEqual(stored().overrunRecords, { rift: score(90, 61, 6), endless: score(700, 920, 20) });
  assert.deepEqual(stored().riftRecord, score(140, 120, 8));
  assert.deepEqual(stored().endlessRecord, record());
  assert.equal(stored().dm, 77);
});

test('offline rewards replay once, combine with competing records and revalidate purchases', async () => {
  const { a, b, stored, allowWrites } = twoTabs(0);
  const flight = (time, kills, level, dm) => save => Progress.credit(save, 'rift',
    { bestTime: time, bestKills: kills, bestLevel: level }, dm);
  allowWrites(false);
  await a.change(flight(90, 60, 5, 20));
  await a.change(mass);
  assert.equal(a.current().dm, 10);
  allowWrites(true);
  await b.change(flight(60, 80, 8, 30));
  await b.change(mass);
  const settle = await a.change(flight(30, 20, 2, 5));
  assert.equal(settle.before.dm, 40);
  assert.equal(stored().dm, 45);
  assert.deepEqual(stored().upgrades, { mass: 1, hull: 0 });
  assert.deepEqual(stored().riftRecord, { bestTime: 90, bestKills: 80, bestLevel: 8 });
  assert.deepEqual(stored().endlessRecord, record());
  await a.change(save => ({ ...save, lang: 'en' }));
  assert.equal(stored().dm, 45);
});

test('a stale renderer starts from the previous transaction and keeps its newer committed revision', async () => {
  const legacy = { dm: 100, upgrades: { mass: 0, hull: 0 }, revision: 0 };
  let handoff, turn = Promise.resolve();
  const exclusive = work => (turn = turn.then(() => { handoff = work(handoff) || handoff; }));
  const tab = () => Progress.create(() => structuredClone(legacy), () => true, exclusive);
  const a = tab(), b = tab();
  await Promise.all([a.change(mass), b.change(hull)]);
  assert.equal(handoff.dm, 75);
  assert.deepEqual(handoff.upgrades, { mass: 1, hull: 1 });
  assert.equal(b.current().dm, 75);
});

test('a pending purchase gets its first decision from the writer’s newer balance', async () => {
  const cached = { dm: 0, ...record(), upgrades: { mass: 0 } };
  let committed, turn = Promise.resolve();
  const exclusive = work => (turn = turn.then(() => { committed = work(committed) || committed; }));
  const tab = () => Progress.create(() => structuredClone(cached), () => true, exclusive);
  const a = tab(), b = tab();
  await a.change(save => Progress.credit(save, 'survival', record(), 20));

  const buying = b.change(mass);
  assert.equal(b.current().dm, 0);
  const { before, after } = await buying;
  assert.equal(before.dm, 20);
  assert.equal(after.dm, 10);
  assert.equal(committed.upgrades.mass, 1);
});
