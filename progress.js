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
    return async work => {
      let db;
      try { db = await openGate(); } catch {
        // Some private or embedded contexts only expose Web Locks and Web Storage.
        let locks;
        try { locks = navigator.locks; } catch { return; }
        if (locks) {
          try { await locks.request(name, () => work()); }
          catch (error) { if (error.name !== 'SecurityError' && error.name !== 'NotAllowedError') throw error; }
        }
        return;
      }
      await new Promise(resolve => {
        const tx = db.transaction('gate', 'readwrite');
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
    const pending = [];

    // Replay intentions against the last readable save. A failed write can be
    // retried even if another tab has since earned DM or bought the same rank.
    function current(authority) {
      const stored = read(base);
      if ((stored.revision || 0) >= (base.revision || 0)) base = stored;
      if (authority && authority.revision > (base.revision || 0)) base = authority;
      let next = base;
      for (const entry of pending) {
        entry.before = next;
        next = entry.apply(next);
        entry.after = next;
      }
      return next;
    }

    async function change(apply) {
      const entry = { apply };
      pending.push(entry);
      await exclusive(authority => {
        if (!pending.length) return;
        const next = { ...current(authority), revision: (base.revision || 0) + 1 };
        if (write(next)) {
          base = next;
          pending.length = 0;
          return next;
        }
      });
      if (!entry.after) current();
      return { before: entry.before, after: entry.after };
    }
    return { current, change };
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
