import { html, useState, useEffect, I, Ventana, Campo, useForma, SelectorDias, Cuerpo, Arco, Vacio, Pestanas } from './ui.js';
import { S, crear, cambiar, mezclar, borrar, nuevoId } from './store.js';
import { rutinaDe, totalSeries, seriesHechas, musculosSemana, marcas } from './calculos.js';
import { EJERCICIOS, MUSCULOS, RUTINAS } from './datos.js';
import { numero } from './entrada.js';
import { lunes, sumar, corto, relativo } from './fechas.js';

let finDescanso = 0; // sigue corriendo aunque se cambie de pantalla
export function CuerpoPantalla({ hoy }) {
  const delDia = rutinaDe(S.rutinas, hoy), [id, elegir] = useState(null), [abre, abrir] = useState(null);
  const r = S.rutinas.find((x) => x.id === id) || delDia || S.rutinas[0], dia = S.dias[hoy], u = S.perfil.peso;
  const usar = (x, i = 0) => crear('rutinas', { t: x.t, dias: x.dias, ejercicios: x.ejercicios.map((e) => ({ ...e, id: nuevoId(), peso: 0, m: EJERCICIOS[e.t] })), orden: Date.now() + i });
  if (!r) return html`<header class="cab"><h1>Cuerpo</h1></header><div class="cuerpo-vacio"><${Cuerpo} leve=${new Set(Object.keys(MUSCULOS))} /><div><h2>Elige cómo quieres entrenar</h2><p>Puedes cambiar días, ejercicios y pesos después.</p><div class="opciones">${RUTINAS.map((x) => html`<button key=${x.t} onClick=${() => usar(x)}><b>${x.t}</b><span>${x.ejercicios.map((e) => e.t).join(', ')}</span></button>`)}</div><div class="fila"><button class="b oro" onClick=${() => RUTINAS.slice(0, 3).forEach(usar)}>Usar Empuje, Jalón y Pierna</button><button class="b" onClick=${() => abrir({})}>Crear la mía</button></div></div></div>${abre && html`<${FormaRutina} cerrar=${() => abrir(null)} />`}`;
  const si = musculosSemana(S.dias, hoy), total = totalSeries(r), hechas = seriesHechas(r, dia), descansan = Object.keys(MUSCULOS).filter((m) => !si.has(m));
  const vol = r.ejercicios.reduce((s, e) => s + (dia?.s?.[e.id]?.n || 0) * (e.reps || 0) * (e.peso || 0), 0);
  const serie = (e, i) => { const n = dia?.s?.[e.id]?.n || 0, nn = i < n ? i : i + 1; if (nn > n) finDescanso = nn < e.series || hechas + 1 < total ? Date.now() + 90000 : 0; mezclar('dias', hoy, { s: { [e.id]: { n: nn, p: e.peso || 0, r: e.reps || 0, t: e.t, m: e.m || [] } } }); };
  const peso = (e, v) => { const p = numero(v) || 0; if (p !== (e.peso || 0)) cambiar('rutinas', r.id, { ejercicios: r.ejercicios.map((x) => (x.id === e.id ? { ...x, peso: p } : x)) }); };
  return html`<header class="cab"><h1>Cuerpo</h1><${Pestanas} v=${r.id} pon=${elegir} l=${S.rutinas.map((x) => [x.id, x.t])} /><button class="b" onClick=${() => abrir({})}><${I} n="mas" t=${16} />Rutina</button></header>
    <div class="entreno"><section class="panel figura"><header><h2>Esta semana</h2></header><${Cuerpo} si=${si} /><p>${si.size ? html`Trabajaste <b>${[...si].map((m) => MUSCULOS[m].toLowerCase()).join(', ')}</b>.` : 'Marca tus series y los músculos se encienden.'}</p>${si.size > 0 && descansan.length > 0 && html`<p class="suave">Descansados: ${descansan.map((m) => MUSCULOS[m].toLowerCase()).join(', ')}.</p>`}</section>
    <section class="panel sesion"><header><div><h2>${r.t}</h2><span>${r === delDia ? 'Toca hoy' : 'No toca hoy, pero puedes hacerla'}${vol ? `, ${Math.round(vol).toLocaleString('es')} ${u} movidos` : ''}</span></div><${Arco} pct=${total ? Math.round((hechas / total) * 100) : 0} /><button class="bi" aria-label="Editar rutina" onClick=${() => abrir({ x: r })}><${I} n="lapiz" t=${17} /></button></header>
      <ul>${r.ejercicios.map((e) => { const n = dia?.s?.[e.id]?.n || 0; return html`<li key=${e.id} class=${n >= e.series ? 'si' : ''}><div><b>${e.t}</b><span>${e.reps} ${e.t === 'Plancha' ? 'segundos' : 'repeticiones'}</span></div><label class="peso"><input inputmode="decimal" aria-label=${`Peso en ${e.t}`} value=${e.peso || ''} placeholder="0" onChange=${(x) => peso(e, x.target.value)} />${u}</label><div class="series">${Array.from({ length: e.series }, (_, i) => html`<button key=${i} class=${i < n ? 'si' : ''} aria-pressed=${i < n} aria-label=${`${e.t}, serie ${i + 1}`} onClick=${() => serie(e, i)}><${I} n="ok" t=${13} /></button>`)}</div></li>`; })}</ul><${Descanso} /></section>
    <${Marcas} hoy=${hoy} /></div>${abre && html`<${FormaRutina} r=${abre.x} cerrar=${() => abrir(null)} />`}`;
}
function Descanso() {
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => finDescanso && tic((n) => n + 1), 500); return () => clearInterval(t); }, []);
  const s = Math.ceil((finDescanso - Date.now()) / 1000);
  if (!finDescanso || s < -4) return null;
  return html`<div class=${'descansa' + (s <= 0 ? ' ya' : '')} role="timer">${s > 0 ? html`<b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b><span>Descansa</span><i style=${{ width: (s / 90) * 100 + '%' }}></i>` : html`<b>Dale</b><span>Siguiente serie</span>`}<button class="b chico" onClick=${() => { finDescanso = 0; tic((n) => n + 1); }}>Saltar</button></div>`;
}
function Marcas({ hoy }) {
  const l = Object.entries(marcas(S.dias)).sort((a, b) => b[1].length - a[1].length).slice(0, 4), u = S.perfil.peso;
  const sem = Array.from({ length: 12 }, (_, i) => sumar(lunes(hoy), (i - 11) * 7)).map((k) => [k, Array.from({ length: 7 }, (_, j) => sumar(k, j)).filter((d) => Object.values(S.dias[d]?.s || {}).some((e) => e?.n)).length]), tope = Math.max(3, ...sem.map((x) => x[1]));
  return html`<section class="panel marcas"><header><h2>Mejores pesos</h2></header>${l.length ? html`<div>${l.map(([t, p]) => { const max = Math.max(...p.map((x) => x.p)), min = Math.min(...p.map((x) => x.p)), y = (v) => 34 - (max === min ? 0.5 : (v - min) / (max - min)) * 26, x = (i) => (p.length === 1 ? 50 : 3 + (i / (p.length - 1)) * 94); return html`<article key=${t}><span>${t}</span><b>${max} ${u}</b><svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label=${`${t}: de ${p[0].p} a ${p[p.length - 1].p} ${u}`}><polyline points=${p.length === 1 ? `3,${y(max)} 97,${y(max)}` : p.map((q, i) => `${x(i)},${y(q.p)}`).join(' ')} /></svg></article>`; })}</div>` : html`<p class="nada">Anota el peso de cada ejercicio y aquí verás cómo subes.</p>`}</section>
    <section class="panel semanas"><header><h2>Días entrenados por semana</h2></header><ol>${sem.map(([k, n], i) => html`<li key=${k} class=${i === 11 ? 'hoy' : ''} title=${`Semana del ${corto(k)}: ${n}`}><b>${n || ''}</b><i style=${{ height: Math.max(3, (n / tope) * 100) + '%' }}></i></li>`)}</ol><p class="suave">Últimas 12 semanas. La de ahora está en dorado.</p></section>`;
}
function FormaRutina({ r, cerrar }) {
  const [v, pon, set] = useForma({ t: r?.t || '', dias: r?.dias || [], ejercicios: r?.ejercicios || [], n: '', musculo: 'pecho' });
  const conocido = Object.keys(EJERCICIOS).find((x) => x.toLowerCase() === v.n.trim().toLowerCase());
  const sumarE = () => { const t = conocido || v.n.trim(); if (!t) return; set((a) => ({ ...a, n: '', ejercicios: [...a.ejercicios, { id: nuevoId(), t, series: 3, reps: 10, peso: 0, m: conocido ? EJERCICIOS[conocido] : [a.musculo] }] })); };
  const ed = (id, k) => (e) => { const x = Math.min(k === 'series' ? 12 : 999, Math.max(1, numero(e.target.value) || 1)); set((a) => ({ ...a, ejercicios: a.ejercicios.map((y) => (y.id === id ? { ...y, [k]: x } : y)) })); };
  const ok = (e) => { e.preventDefault(); const d = { t: v.t.trim(), dias: v.dias, ejercicios: v.ejercicios }; if (!d.t || !d.ejercicios.length) return; r ? cambiar('rutinas', r.id, d) : crear('rutinas', d); cerrar(); };
  return html`<${Ventana} titulo=${r ? 'Editar rutina' : 'Nueva rutina'} cerrar=${cerrar}><form onSubmit=${ok}><${Campo} t="Nombre"><input id="fr-t" required maxlength="30" value=${v.t} onInput=${pon('t')} /><//><div class="campo"><span>Días</span><${SelectorDias} v=${v.dias} pon=${pon('dias')} /></div>
    <div class="campo"><span>Ejercicios</span><ul class="ejs">${v.ejercicios.map((x) => html`<li key=${x.id}><b>${x.t}</b><label><input inputmode="numeric" aria-label=${'Series de ' + x.t} value=${x.series} onChange=${ed(x.id, 'series')} /> series</label><label><input inputmode="numeric" aria-label=${'Repeticiones de ' + x.t} value=${x.reps} onChange=${ed(x.id, 'reps')} /> rep.</label><button type="button" class="bi" aria-label=${'Quitar ' + x.t} onClick=${() => set((a) => ({ ...a, ejercicios: a.ejercicios.filter((y) => y.id !== x.id) }))}><${I} n="x" t=${15} /></button></li>`)}</ul>
    <div class="fila"><input id="fr-n" list="ejercicios" aria-label="Agregar ejercicio" placeholder="Agregar ejercicio" maxlength="40" value=${v.n} onInput=${pon('n')} onKeyDown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); sumarE(); } }} /><datalist id="ejercicios">${Object.keys(EJERCICIOS).map((x) => html`<option value=${x}></option>`)}</datalist>${v.n.trim() && !conocido && html`<select aria-label="Músculo principal" value=${v.musculo} onChange=${pon('musculo')}>${Object.entries(MUSCULOS).map(([k, t]) => html`<option value=${k}>${t}</option>`)}</select>`}<button type="button" class="b" disabled=${!v.n.trim()} onClick=${sumarE}>Agregar</button></div></div>
    <footer>${r ? html`<button type="button" class="b fantasma" onClick=${() => { borrar('rutinas', r, r.t); cerrar(); }}>Borrar</button>` : html`<span></span>`}<button class="b oro" disabled=${!v.t.trim() || !v.ejercicios.length}>Guardar</button></footer></form><//>`;
}
