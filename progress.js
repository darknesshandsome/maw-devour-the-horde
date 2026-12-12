const MAWProgress = (() => {
  // The transaction passes the last committed profile to the next writer.
  // Another renderer's localStorage cache can still be one notification behind.
  function writerLock(name) {
    let connection;
    function openGate() {
      if (!connection) connection = new Promise((resolve, reject) => {
        const request = indexedDB.open(name + '.lock', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('gate');
        request.onsuccess = () => resolve(request.result);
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
      let db, tx;
      try { db = await openGate(); } catch { return fallback(work); }
      try { tx = db.transaction('gate', 'readwrite'); } catch (error) {
        if (error.name !== 'InvalidStateError') throw error;
        connection = null;
        return fallback(work);
      }
      await new Promise(resolve => {
        const store = tx.objectStore('gate'), previous = store.get(name);
        previous.onsuccess = () => {
          const committed = work(previous.result);
          if (committed) store.put(committed, name);
        };
        tx.oncomplete = tx.onabort = resolve;
      });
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

  function credit(save, mode, score, amount) {
    const key = mode === 'rift' ? 'riftRecord' : mode === 'endless' ? 'endlessRecord' : null;
    const previous = key ? save[key] : save;
    const best = {
      bestTime: Math.max(previous.bestTime, score.bestTime),
      bestKills: Math.max(previous.bestKills, score.bestKills),
      bestLevel: Math.max(previous.bestLevel, score.bestLevel)
    };
    return { ...save, dm: Math.min(Number.MAX_SAFE_INTEGER, save.dm + amount), ...(key ? { [key]: best } : best) };
  }

  return { writerLock, create, purchase, credit };
})();
if (typeof module !== 'undefined') module.exports = MAWProgress;
