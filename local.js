// Penyimpanan di perangkat: data hanya ada di browser ini, tidak dikirim ke mana pun
window.KWARTA_LOCAL = true;
(() => {
  const open = new Promise((ok, no) => { const r = indexedDB.open('kwarta', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, fn) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction('docs', mode), q = fn(t.objectStore('docs')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no({code: t.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable'}); }); };
  const L = {}, chan = 'BroadcastChannel' in window ? new BroadcastChannel('kwarta') : null;
  const read = async k => { const r = IDBKeyRange.bound(k + '/', k + '0', false, true), [ids, vs] = await Promise.all([tx('readonly', s => s.getAllKeys(r)), tx('readonly', s => s.getAll(r))]); return {docs: ids.map((id, i) => ({id: id.slice(k.length + 1), data: () => vs[i]})), metadata: {fromCache: false}}; };
  const fire = async k => { const s = await read(k); (L[k] || []).forEach(f => f(s)); };
  const changed = k => { chan?.postMessage(k); return fire(k); };
  if (chan) chan.onmessage = e => fire(e.data);
  const db = {
    collection: k => ({onSnapshot: (f, bad) => { (L[k] ??= []).push(f); read(k).then(f, bad); }}),
    doc: p => ({set: async v => { await tx('readwrite', s => s.put(JSON.parse(JSON.stringify(v)), p)); await changed(p.split('/')[0]); }, delete: async () => { await tx('readwrite', s => s.delete(p)); await changed(p.split('/')[0]); }}),
  };
  const downloads = {save: async ({filename, data}) => { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }};
  window.claude = {use: async n => n === 'db' ? (await open, db) : n === 'downloads' ? downloads : null};
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
