// Datos de la app. Todo vive en data/users/<id>/…, la zona que solo puede leer cada persona.
export const LISTAS = ['metas', 'habitos', 'tareas', 'eventos', 'dias', 'rutinas', 'gastos', 'cuentas', 'ahorros', 'diario', 'libros', 'dejar'];
const POR_FECHA = new Set(['dias', 'diario']); // se guardan como mapa { 'AAAA-MM-DD': … }

export const S = { fase: 'cargando', lento: false, perfil: null, negocio: null, avisos: [] };
for (const l of LISTAS) S[l] = POR_FECHA.has(l) ? {} : [];

const oyentes = new Set();
let pendiente = false;
export const escuchar = (f) => (oyentes.add(f), () => oyentes.delete(f));
export function avisarCambio() {
  if (pendiente) return;
  pendiente = true;
  queueMicrotask(() => { pendiente = false; oyentes.forEach((f) => f()); });
}

let db, base;
const confirmada = {}, resolver = {}, colas = new Map();
for (const l of [...LISTAS, 'perfil']) confirmada[l] = new Promise((r) => (resolver[l] = r));

export async function conectar() {
  const reloj = setTimeout(() => { if (S.fase === 'cargando') { S.lento = true; avisarCambio(); } }, 10000);
  let uid = null;
  try {
    const [d, u] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
    db = d; uid = d && u ? await u.id() : null;
  } catch { /* se trata igual que no tener base */ }
  if (!db || !uid) { clearTimeout(reloj); S.fase = 'sinBase'; return avisarCambio(); }
  base = `data/users/${uid}`;
  const faltan = new Set(['perfil', ...LISTAS]);
  const llego = (n, meta) => {
    if (!meta.fromCache) { resolver[n](); faltan.delete(n); }
    if (!faltan.size && S.fase !== 'lista') { clearTimeout(reloj); S.fase = 'lista'; S.lento = false; }
    avisarCambio();
  };
  const cayo = (e) => { clearTimeout(reloj); console.warn('Sin conexión con los datos:', e?.code); S.fase = 'caida'; avisarCambio(); };
  const recibir = (l, docs, meta) => { crudo[l] = new Map(docs.map((d) => [d.id, d.data()])); rehacer(l); llego(l, meta); };
  db.doc(`${base}/perfil`).onSnapshot((s) => recibir('perfil', s.exists ? [{ id: 'perfil', data: () => s.data() }] : [], s.metadata), cayo);
  // Lo escribe un programa externo. Solo se lee, y si falla no afecta al resto.
  db.doc(`${base}/negocio`).onSnapshot((s) => { S.negocio = s.exists ? s.data() : null; avisarCambio(); }, (e) => console.warn('Sin datos de negocio:', e?.code));
  for (const l of LISTAS) col(l).onSnapshot((q) => recibir(l, q.docs, q.metadata), cayo);
}

// Lo que se ve = lo que llegó de la base + los cambios que aún se están guardando.
// Así cada toque se nota al instante y dos toques seguidos siempre parten del último valor.
const crudo = Object.fromEntries([...LISTAS, 'perfil'].map((l) => [l, new Map()]));
const enCamino = [];
const esObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export function fundir(a, b) {
  const r = { ...a };
  for (const [k, v] of Object.entries(b)) r[k] = esObj(v) && esObj(r[k]) ? fundir(r[k], v) : v;
  return r;
}
function aplicar(mapa, { id, op, d }) {
  if (op === 'borrar') mapa.delete(id);
  else if (op === 'crear') mapa.set(id, d);
  else if (op === 'mezclar' || mapa.has(id)) mapa.set(id, fundir(mapa.get(id) || {}, d));
}
function rehacer(l) {
  const m = new Map(crudo[l]);
  for (const c of enCamino) if (c.l === l) aplicar(m, c);
  if (l === 'perfil') S.perfil = m.get('perfil') || null;
  else {
    const filas = [...m].map(([id, d]) => ({ ...d, id }));
    S[l] = POR_FECHA.has(l) ? Object.fromEntries(filas.map((f) => [f.id, f])) : filas.sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  }
}
const col = (l) => db.collection(`${base}/lists/${l}`);
const ref = (l, id) => (l === 'perfil' ? db.doc(`${base}/perfil`) : col(l).doc(id));

// Una escritura a la vez por documento, en orden, y un solo reintento si la falla es pasajera.
function encolar(l, id, op, d, trabajo) {
  const k = `${l}/${id}`, cambio = { l, id, op, d };
  enCamino.push(cambio); rehacer(l); avisarCambio();
  const salir = (ok) => { enCamino.splice(enCamino.indexOf(cambio), 1); if (ok) aplicar(crudo[l], cambio); rehacer(l); avisarCambio(); return ok; };
  const p = (colas.get(k) || Promise.resolve()).then(async () => {
    await confirmada[l];
    try { await trabajo(); } catch (e) {
      if (e?.code !== 'unavailable') throw e;
      await new Promise((r) => setTimeout(r, 800 + Math.random() * 800));
      await trabajo();
    }
  }).then(() => salir(true), (e) => {
    console.warn('No se guardó', k, e?.code || e);
    aviso(e?.code === 'quota_exceeded' ? 'No queda espacio para guardar más.' : 'No se pudo guardar el último cambio. Revisa tu conexión e inténtalo otra vez.', null, true);
    return salir(false);
  });
  colas.set(k, p);
  p.then(() => { if (colas.get(k) === p) colas.delete(k); });
  return p;
}
const sinId = ({ id, ...d }) => d;

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export function crear(l, datos, id = nuevoId()) {
  const d = { orden: Date.now(), ...sinId(datos) };
  encolar(l, id, 'crear', d, () => ref(l, id).set(d));
  return id;
}
// Cambia solo los campos indicados, para que el celular y el computador no se pisen.
export const cambiar = (l, id, parche) => encolar(l, id, 'cambiar', parche, () => ref(l, id).update(parche));
// Igual que cambiar, pero crea el documento si todavía no existe (días, diario y perfil).
export const mezclar = (l, id, parche) => encolar(l, id, 'mezclar', parche, async () => {
  const r = ref(l, id), hay = crudo[l].has(id) || (await r.get()).exists;
  await (hay ? r.update(parche) : r.set(parche));
});
export const perfil = (parche) => mezclar('perfil', 'perfil', parche);
export function borrar(l, fila, nombre) {
  encolar(l, fila.id, 'borrar', null, () => ref(l, fila.id).delete());
  if (nombre) aviso(`«${nombre}» se borró`, { t: 'Deshacer', f: () => crear(l, fila, fila.id) });
}
export async function borrarTodo() {
  const r = [];
  for (const l of LISTAS) for (const f of Object.values(S[l])) r.push(encolar(l, f.id, 'borrar', null, () => ref(l, f.id).delete()));
  if (S.negocio) r.push(db.doc(`${base}/negocio`).delete().then(() => true, () => false));
  const ok = (await Promise.all(r)).every(Boolean);
  return ok && encolar('perfil', 'perfil', 'borrar', null, () => ref('perfil').delete());
}
export const respaldo = () => JSON.stringify({ app: 'mi-2027', version: 1, perfil: S.perfil, negocio: S.negocio, ...Object.fromEntries(LISTAS.map((l) => [l, Object.values(S[l])])) }, null, 1);

export function aviso(t, accion, error) {
  const a = { id: nuevoId(), t, accion, error };
  S.avisos = [...S.avisos.filter((x) => x.t !== t), a].slice(-3);
  avisarCambio();
  setTimeout(() => cerrarAviso(a.id), accion || error ? 7000 : 3200);
}
export const cerrarAviso = (id) => { S.avisos = S.avisos.filter((a) => a.id !== id); avisarCambio(); };
