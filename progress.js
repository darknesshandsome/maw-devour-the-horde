const MAWProgress = (() => {
  // The transaction passes the last committed profile to the next writer.
  // Another renderer's localStorage cache can still be one notification behind.
  function writerLock(name) {
    let connection;
    function openGate() {
      if (!connection) connection = new Promise((resolve, reject) => {
        const request = indexedDB.open(name + '.lock', 1);
        let blocked = false;
        request.onblocked = () => { blocked = true; reject(new Error('Save gate blocked')); };
        request.onupgradeneeded = () => request.result.createObjectStore('gate');
        request.onsuccess = () => {
          const db = request.result;
          if (blocked) { db.close(); return; }
          db.onversionchange = () => { db.close(); connection = null; };
          resolve(db);
        };
        request.onerror = () => reject(request.error);
      }).catch(error => { connection = null; throw error; });
      return connection;
    }
    async function fallback(work) {
      // Embedded browsers may allow Web Storage while denying both lock APIs.
      let entered = false;
      try {
        const locks = navigator.locks;
        if (locks) return await locks.request(name, () => { entered = true; return work(); });
      } catch (error) {
        if (entered || (error.name !== 'SecurityError' && error.name !== 'NotAllowedError')) throw error;
      }
      return work();
    }
    return async work => {
      let db, tx, store, previous;
      try { db = await openGate(); } catch { return fallback(work); }
      try {
        tx = db.transaction('gate', 'readwrite');
        store = tx.objectStore('gate');
        previous = store.get(name);
      } catch {
        db.close?.();
        connection = null;
        return fallback(work);
      }
      let entered = false;
      await new Promise((resolve, reject) => {
        previous.onsuccess = () => {
          entered = true;
          let committed;
          try { committed = work(previous.result); } catch (error) { reject(error); return; }
          if (committed) {
            try { store.put(committed, name); }
            catch {
              // The profile is already saved. Discard the failed gate, never replay the credit.
              db.close?.();
              connection = null;
              resolve();
            }
          }
        };
        tx.oncomplete = tx.onabort = resolve;
      });
      // Once work ran, localStorage may already hold the credit even if the gate aborted.
      if (!entered) return fallback(work);
    };
  }

  function create(read, write, exclusive) {
    let base = read();
    let pending = [];

    // Replay intentions against the last readable save. A failed write can be
    // retried even if another tab has since earned DM or bought the same rank.
    function current(authority, attemptingWrite = false) {
      const stored = read(base);
      if ((stored.revision || 0) >= (base.revision || 0)) base = stored;
      if (authority && authority.revision > (base.revision || 0)) base = authority;
      let next = base;
      pending = pending.filter(entry => {
        if (attemptingWrite) entry.attempted = true;
        entry.before = next;
        next = entry.apply(next);
        entry.after = next;
        // The lock can still supply a newer balance for a purchase's first attempt.
        // Drop a rejected replay so a later reward cannot revive the purchase.
        return !entry.attempted || entry.before !== entry.after;
      });
      return next;
    }

    function flush() {
      if (!pending.length) return;
      return exclusive(authority => {
        if (!pending.length) return;
        const latest = current(authority, true);
        if (!pending.length) return;
        const next = { ...latest, revision: (base.revision || 0) + 1 };
        if (write(next)) {
          base = next;
          pending.length = 0;
          return next;
        }
      });
    }

    async function change(apply) {
      const entry = { apply, attempted: false };
      pending.push(entry);
      await flush();
      if (!entry.attempted) {
        entry.attempted = true;
        current();
      }
      return { before: entry.before, after: entry.after };
    }
    return { current, change, flush, get hasPending() { return pending.length > 0; } };
  }

  function purchase(save, id, rank, cost) {
    if (save.upgrades[id] !== rank || cost === undefined || save.dm < cost) return save;
    return { ...save, dm: save.dm - cost, upgrades: { ...save.upgrades, [id]: rank + 1 } };
  }

  function bestLevel(save) {
    return Math.max(save.career?.level || 0,...[save,save.riftRecord,save.endlessRecord,...Object.values(save.overrunRecords || {})]
      .map(record => record?.bestLevel || 0));
  }

  function freeTraining(save, ranks) {
    return bestLevel(save) >= ranks[0].level && !Object.values(save.training).some(Boolean);
  }

  function train(save, id, rank, ranks, claim = false) {
    const rule = ranks[rank];
    if (!rule || save.training[id] !== rank || bestLevel(save) < rule.level) return save;
    // A free choice made in another tab must never turn this claim into a purchase.
    if (claim !== freeTraining(save, ranks)) return save;
    const cost = claim ? 0 : rule.cost;
    if (save.dm < cost) return save;
    return { ...save, dm: save.dm - cost, training: { ...save.training, [id]: rank + 1 } };
  }

  function credit(save, mode, score, amount, overrun = false) {
    const key = mode === 'rift' ? 'riftRecord' : mode === 'endless' ? 'endlessRecord' : null;
    const previous = overrun ? save.overrunRecords?.[mode] ?? { bestTime: 0, bestKills: 0, bestLevel: 0 }
      : key ? save[key] : save;
    const best = {
      bestTime: Math.max(previous.bestTime, score.bestTime),
      bestKills: Math.max(previous.bestKills, score.bestKills),
      bestLevel: Math.max(previous.bestLevel, score.bestLevel)
    };
    const update = overrun ? { overrunRecords: { ...save.overrunRecords, [mode]: best } }
      : key ? { [key]: best } : best;
    return { ...save, dm: Math.min(Number.MAX_SAFE_INTEGER, save.dm + amount), ...update };
  }

  return { writerLock, create, purchase, bestLevel, freeTraining, train, credit };
})();
if (typeof module !== 'undefined') module.exports = MAWProgress;
