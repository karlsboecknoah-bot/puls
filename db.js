/* Lokale Datenhaltung in IndexedDB (Fallback: localStorage, zuletzt nur RAM).
   Store "kv": der komplette App-Zustand unter dem Schlüssel "state".
   Store "images": Screenshots als Data-URL, getrennt, damit der Zustand klein bleibt. */
(function (global) {
  'use strict';
  const NAME = 'puls-db', VER = 1;
  let dbp = null, mode = 'idb';

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open(NAME, VER);
        r.onupgradeneeded = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    }).catch(e => { mode = hasLS() ? 'ls' : 'mem'; return null; });
    return dbp;
  }
  function hasLS() { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; } catch (e) { return false; } }
  const mem = { kv: {}, images: {} };

  async function op(store, kind, key, val) {
    const db = await open();
    if (!db) {
      if (mode === 'ls') {
        const k = 'puls:' + store + ':' + key;
        if (kind === 'get') { const v = localStorage.getItem(k); return v ? JSON.parse(v) : undefined; }
        if (kind === 'put') { localStorage.setItem(k, JSON.stringify(val)); return; }
        if (kind === 'del') { localStorage.removeItem(k); return; }
      }
      if (kind === 'get') return mem[store][key];
      if (kind === 'put') { mem[store][key] = val; return; }
      if (kind === 'del') { delete mem[store][key]; return; }
    }
    return new Promise((res, rej) => {
      const tx = db.transaction(store, kind === 'get' ? 'readonly' : 'readwrite');
      const s = tx.objectStore(store);
      const r = kind === 'get' ? s.get(key) : kind === 'put' ? s.put(val, key) : s.delete(key);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function allImages() {
    const db = await open();
    if (!db) {
      if (mode === 'ls') {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k.startsWith('puls:images:')) out[k.slice(12)] = JSON.parse(localStorage.getItem(k));
        }
        return out;
      }
      return Object.assign({}, mem.images);
    }
    return new Promise((res, rej) => {
      const out = {}, tx = db.transaction('images'), s = tx.objectStore('images');
      const r = s.openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
      r.onerror = () => rej(r.error);
    });
  }
  async function clearAll() {
    const db = await open();
    if (!db) { mem.kv = {}; mem.images = {}; if (mode === 'ls') Object.keys(localStorage).filter(k => k.startsWith('puls:')).forEach(k => localStorage.removeItem(k)); return; }
    await Promise.all(['kv', 'images'].map(st => new Promise((res, rej) => {
      const r = db.transaction(st, 'readwrite').objectStore(st).clear(); r.onsuccess = res; r.onerror = () => rej(r.error);
    })));
  }

  global.DB = {
    loadState: () => op('kv', 'get', 'state'),
    saveState: s => op('kv', 'put', 'state', s),
    getImage: id => op('images', 'get', id),
    putImage: (id, url) => op('images', 'put', id, url),
    delImage: id => op('images', 'del', id),
    allImages, clearAll,
    mode: () => mode,
    persist: async () => { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }
  };
})(window);
