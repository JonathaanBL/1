// Reglas de la app: qué cuenta cada día, rachas y avances. Sin pantalla ni base de datos.
import { sumar, diaSemana, lunes, entre } from './fechas.js';

export const hab = (h, k, inicio) => !h.archivado && k >= (h.desde || inicio) && k >= inicio && (h.dias || []).includes(diaSemana(k));

// Un hábito se cumple al marcarlo o, si está conectado, cuando se llega a la meta de agua o lectura.
export function cumplido(h, dia, perfil = {}) {
  if (!dia) return false;
  if (h.auto === 'agua' && (dia.agua || 0) >= (perfil.metaAgua || Infinity)) return true;
  if (h.auto === 'lectura' && (dia.pag || 0) >= (perfil.metaPaginas || Infinity)) return true;
  return !!(dia.h && dia.h[h.id]);
}

// Racha: días programados seguidos. Hoy no la corta mientras siga pendiente.
export function racha(h, dias, hoy, inicio, perfil) {
  let n = 0;
  const desde = h.desde && h.desde > inicio ? h.desde : inicio;
  for (let k = hoy; k >= desde; k = sumar(k, -1)) {
    if (!hab({ ...h, archivado: false }, k, inicio)) continue;
    if (cumplido(h, dias[k], perfil)) n++;
    else if (k !== hoy) break;
  }
  return n;
}

export function historial(h, dias, hoy, inicio, perfil) {
  const desde = h.desde && h.desde > inicio ? h.desde : inicio;
  let mejor = 0, seguida = 0, total = 0, hechos = 0;
  for (let k = desde; k <= hoy; k = sumar(k, 1)) {
    if (!hab({ ...h, archivado: false }, k, inicio)) continue;
    const si = cumplido(h, dias[k], perfil);
    if (k === hoy && !si) continue;
    total++;
    if (si) { hechos++; seguida++; mejor = Math.max(mejor, seguida); } else seguida = 0;
  }
  return { mejor, total, hechos, pct: total ? Math.round((hechos / total) * 100) : null };
}

export const rutinaDe = (rutinas, k) => rutinas.find((r) => (r.dias || []).includes(diaSemana(k)));
export const totalSeries = (r) => (r.ejercicios || []).reduce((s, e) => s + (e.series || 0), 0);
export const seriesHechas = (r, dia) => (r.ejercicios || []).reduce((s, e) => s + Math.min(e.series || 0, dia?.s?.[e.id]?.n || 0), 0);

// Avance del día: tareas, hábitos que tocan y la rutina. Sin nada programado, pct es null.
export function avance({ k, tareas, habitos, rutinas, dias, perfil }) {
  const dia = dias[k], ini = perfil.inicio;
  const t = tareas.filter((x) => x.fecha === k);
  const h = habitos.filter((x) => hab(x, k, ini));
  const r = k >= ini ? rutinaDe(rutinas, k) : null;
  const tr = r ? totalSeries(r) : 0;
  const p = {
    tareas: { n: t.length, v: t.filter((x) => x.hecho).length },
    habitos: { n: h.length, v: h.filter((x) => cumplido(x, dia, perfil)).length },
    cuerpo: { n: tr ? 1 : 0, v: tr ? seriesHechas(r, dia) / tr : 0 },
  };
  const n = p.tareas.n + p.habitos.n + p.cuerpo.n, v = p.tareas.v + p.habitos.v + p.cuerpo.v;
  // Solo muestra 100 cuando todo está hecho de verdad.
  return { ...p, n, pct: n ? (v >= n ? 100 : Math.min(99, Math.round((v / n) * 100))) : null };
}

export const pasosDe = (m) => Object.entries(m.pasos || {}).filter(([, p]) => p).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.o - b.o);
export function avanceMeta(m) {
  const p = pasosDe(m);
  return p.length ? Math.round((p.filter((x) => x.h).length / p.length) * 100) : 0;
}
export const ahorrado = (a) => Object.values(a.aportes || {}).reduce((s, x) => s + (x ? x.m : 0), 0);

// Músculos trabajados entre el lunes y el domingo de esa semana.
export function musculosSemana(dias, hoy) {
  const r = new Set(), ini = lunes(hoy);
  for (let i = 0; i < 7; i++) for (const e of Object.values(dias[sumar(ini, i)]?.s || {})) if (e && e.n) (e.m || []).forEach((m) => r.add(m));
  return r;
}
// Peso más alto por día para cada ejercicio, en orden.
export function marcas(dias) {
  const r = {};
  for (const k of Object.keys(dias).sort()) for (const e of Object.values(dias[k].s || {})) {
    if (!e || !e.n || !e.p) continue;
    const l = (r[e.t] ||= []);
    if (l.length && l[l.length - 1].k === k) l[l.length - 1].p = Math.max(l[l.length - 1].p, e.p); else l.push({ k, p: e.p });
  }
  return r;
}
export const sinHacer = (d, hoy) => {
  const r = Object.keys(d.recaidas || {}).filter((k) => d.recaidas[k]).sort().pop();
  return Math.max(0, entre(r || d.desde, hoy));
};
