// Base de datos simulada para probar en local. No se publica. Guarda en localStorage y avisa entre pestañas.
// Variables: __sinBase (no hay base), __google (eventos | 'negado' | 'falla'), __fallar (próximas escrituras que fallan), __demora (ms).
(() => {
  const K = 'base-falsa', leer = () => JSON.parse(localStorage.getItem(K) || '{}'), canal = new BroadcastChannel(K), oyentes = new Set();
  const avisa = () => oyentes.forEach((f) => f()); canal.onmessage = avisa;
  const espera = () => new Promise((r) => setTimeout(r, window.__demora ?? 25));
  const fundir = (a, b) => { const r = { ...a }; for (const k in b) r[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && r[k] && typeof r[k] === 'object' ? fundir(r[k], b[k]) : b[k]; return r; };
  const escribe = async (f) => { await espera(); if (window.__fallar > 0) { window.__fallar--; throw { code: 'resource_exhausted', message: 'falla simulada' }; } const d = leer(); f(d); localStorage.setItem(K, JSON.stringify(d)); avisa(); canal.postMessage(1); };
  const snap = (ruta, d) => ({ id: ruta.split('/').pop(), exists: d !== undefined, data: () => d && Object.freeze(structuredClone(d)), metadata: { fromCache: false, hasPendingWrites: false } });
  const suscribe = (f) => { let vivo = true, antes; const g = () => { if (!vivo) return; const s = JSON.stringify(f.clave()); if (s !== antes) { antes = s; f.da(); } }; oyentes.add(g); espera().then(g); return () => { vivo = false; oyentes.delete(g); }; };
  const par = (ruta, n) => { const s = ruta.split('/'); if (s.length % 2 !== n || s.some((x) => !/^[\w\-.~:@+]+$/.test(x))) throw new TypeError('ruta inválida: ' + ruta); return ruta; };
  const doc = (ruta) => (par(ruta, 0), { id: ruta.split('/').pop(), path: ruta, get: async () => (await espera(), snap(ruta, leer()[ruta])), set: (v) => escribe((d) => { d[ruta] = structuredClone(v); }), update: (v) => escribe((d) => { if (!(ruta in d)) throw { code: 'invalid_argument' }; d[ruta] = fundir(d[ruta], v); }), delete: () => escribe((d) => { delete d[ruta]; }), onSnapshot: (ok) => suscribe({ clave: () => leer()[ruta] ?? null, da: () => ok(snap(ruta, leer()[ruta])) }) });
  const collection = (ruta) => { par(ruta, 1); const hijos = () => Object.entries(leer()).filter(([k]) => k.startsWith(ruta + '/') && !k.slice(ruta.length + 1).includes('/')); return { path: ruta, doc: (id) => doc(`${ruta}/${id}`), onSnapshot: (ok) => suscribe({ clave: hijos, da: () => ok({ docs: hijos().map(([k, v]) => snap(k, v)), metadata: { fromCache: false, hasPendingWrites: false } }) }) }; };
  window.claude = { use: async (n) => {
    if (window.__sinBase) return null;
    if (n === 'db') return { doc, collection };
    if (n === 'user') return { id: async () => 'u_prueba' };
    if (n === 'mcp') return { callTool: async (s, t, i) => { (window.__llamadas ||= []).push([s, t, i]); await espera(); if (window.__google === 'negado') throw { code: 'server_not_connected' }; if (window.__google === 'falla') throw { code: 'server_unavailable', retryable: true }; return { payload: { events: window.__google || [] } }; } };
    return null;
  } };
})();
