import { html, useState, useRef, useEffect, I, Marca, Barra, Cuerpo, dinero } from './ui.js';
import { S, crear, cambiar, mezclar, borrar, aviso, nuevoId } from './store.js';
import { G } from './google.js';
import { avance, hab, cumplido, racha, rutinaDe, totalSeries, seriesHechas, pasosDe } from './calculos.js';
import { mayus, largo, relativo, entre, horaDe, minutos, sumar, corto, clave, DIAS, diaSemana } from './fechas.js';
import { leer } from './entrada.js';
import { categoria } from './datos.js';
import { leerNegocio, frase } from './negocio.js';

export const marcarTarea = (t) => cambiar('tareas', t.id, { hecho: !t.hecho });
export function marcarHabito(h, k) {
  const dia = S.dias[k], manual = !!dia?.h?.[h.id];
  if (!manual && cumplido(h, dia, S.perfil)) return aviso(h.auto === 'agua' ? 'Se marcó solo con el agua que anotaste.' : 'Se marcó solo con las páginas que leíste.');
  mezclar('dias', k, { h: { [h.id]: !manual } });
}
export const sumarAgua = (k, n) => mezclar('dias', k, { agua: Math.max(0, (S.dias[k]?.agua || 0) + n) });
export function sumarPaginas(k, libro, n) {
  if (libro) {
    const a = libro.pagina || 0, b = Math.min(libro.paginas || Infinity, a + n);
    cambiar('libros', libro.id, { pagina: b, ...(libro.paginas && b >= libro.paginas && { estado: 'leido', fin: k }) });
    if (libro.paginas && b >= libro.paginas) aviso(`Terminaste «${libro.t}»`);
  }
  mezclar('dias', k, { pag: (S.dias[k]?.pag || 0) + n });
}

export function Hoy({ hoy, ahora, configurar }) {
  const p = S.perfil, antes = hoy < p.inicio, dia = S.dias[hoy];
  const a = avance({ k: hoy, tareas: S.tareas, habitos: S.habitos, rutinas: S.rutinas, dias: S.dias, perfil: p });
  const h = ahora.getHours(), saludo = h < 5 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
  const habitos = S.habitos.filter((x) => hab(x, hoy, p.inicio)), rutina = antes ? null : rutinaDe(S.rutinas, hoy);
  const previa = [['Elegir tus metas', S.metas.length, configurar], ['Elegir tus hábitos', S.habitos.length, '#crecer'], ['Armar tu rutina', S.rutinas.length, '#cuerpo'], ['Poner un presupuesto', p.presupuesto, '#dinero'], ['Elegir un libro', S.libros.length, '#mente'], ['Agendar tu primera semana', S.eventos.length + S.tareas.length + (p.google ? 1 : 0), '#plan']];
  const prep = previa.filter((x) => x[1]).length / previa.length;
  return html`<div class="tablero">
    <section class="h-izq"><p class="fecha">${mayus(largo(hoy))}</p><h1>${saludo}${p.nombre ? `, ${p.nombre}` : ''}</h1>
      <${Rapida} hoy=${hoy} />
      ${antes && html`<div class="panel previa"><header><h2>Antes del lunes</h2><span>${previa.filter((x) => x[1]).length} de ${previa.length}</span></header><ul>${previa.map(([t, si, f]) => html`<li key=${t} class=${si ? 'si' : ''}><span class=${'punto' + (si ? ' si' : '')}>${si ? html`<${I} n="ok" t=${13} />` : ''}</span>${typeof f === 'string' ? html`<a href=${f}>${t}</a>` : html`<button onClick=${f}>${t}</button>`}<${I} n="der" t=${15} /></li>`)}</ul></div>`}
      <${Lista} hoy=${hoy} ahora=${ahora} antes=${antes} /></section>
    <${Monte} a=${a} antes=${antes} faltan=${entre(hoy, p.inicio)} prep=${prep} hoy=${hoy} />
    <${Rutina} r=${rutina} dia=${dia} hoy=${hoy} antes=${antes} />
    <section class="panel habitos-hoy"><header><h2>Hábitos</h2>${habitos.length > 0 && html`<span>${a.habitos.v} de ${a.habitos.n}</span>`}</header>
      ${habitos.length ? html`<div class="tira">${habitos.map((x) => { const si = cumplido(x, dia, p), n = racha(x, S.dias, hoy, p.inicio, p); return html`<button key=${x.id} class=${'hab' + (si ? ' si' : '')} role="checkbox" aria-checked=${si} onClick=${() => marcarHabito(x, hoy)}><img src=${`img/i-${x.icono}.webp`} alt="" width="72" height="72" /><b>${x.t}</b><small>${n ? `${n} ${n === 1 ? 'día' : 'días'}` : 'Empieza hoy'}</small>${si && html`<i><${I} n="ok" t=${12} /></i>`}</button>`; })}</div>`
        : html`<p class="nada">${antes && S.habitos.length ? `Tus ${S.habitos.length} hábitos aparecen aquí el lunes.` : html`No hay hábitos para hoy. <a href="#crecer">Agregar uno</a>`}</p>`}</section>
    <${Lectura} hoy=${hoy} /><${Agua} hoy=${hoy} />${verNegocio() && html`<${Negocio} ahora=${ahora} lleno=${!antes && a.pct === 100} />`}</div>`;
}

function Rapida({ hoy }) {
  const [v, set] = useState(''), r = leer(v, hoy), p = S.perfil;
  const que = !r ? '' : r.tipo === 'tarea' ? `Tarea para ${relativo(r.fecha, hoy)}${r.hora ? ` a las ${r.hora}` : ''}` : r.tipo === 'gasto' ? `Gasto de ${dinero(r.monto)} en ${categoria(r.t).toLowerCase()}` : r.tipo === 'agua' ? `Sumar ${r.n} ${p.agua} de agua` : r.tipo === 'paginas' ? `Sumar ${r.n} páginas` : `Guardar ${dinero(r.monto)} en tu ahorro`;
  const enviar = (e) => {
    e.preventDefault();
    if (!r) return;
    if (r.tipo === 'tarea') { crear('tareas', { t: r.t, fecha: r.fecha, hora: r.hora, hecho: false }); if (r.fecha !== hoy) aviso(`Anotado para ${relativo(r.fecha, hoy)}`); }
    if (r.tipo === 'gasto') { crear('gastos', { t: mayus(r.t), monto: r.monto, cat: categoria(r.t), fecha: hoy }); aviso(`Gasto de ${dinero(r.monto)} anotado`); }
    if (r.tipo === 'agua') sumarAgua(hoy, r.n);
    if (r.tipo === 'paginas') { sumarPaginas(hoy, S.libros.find((l) => l.estado === 'leyendo'), r.n); aviso(`${r.n} páginas más`); }
    if (r.tipo === 'ahorro') {
      if (!S.ahorros[0]) return aviso('Primero crea un ahorro en Dinero.');
      cambiar('ahorros', S.ahorros[0].id, { aportes: { [nuevoId()]: { m: r.monto, f: hoy } } }); aviso(`${dinero(r.monto)} más en «${S.ahorros[0].t}»`);
    }
    set('');
  };
  return html`<form class="rapida" onSubmit=${enviar}><input id="rapida" aria-label="Anotar algo" aria-describedby="rapida-que" placeholder="Anota algo: dentista mañana 15:00" value=${v} onInput=${(e) => set(e.target.value)} autocomplete="off" enterkeyhint="done" maxlength="160" /><button class="b blanco" disabled=${!r}>Agregar</button></form>
    <p id="rapida-que" class="que" aria-live="polite">${que || 'También entiende «gasté 12 en café», «agua 16» o «leí 10 páginas».'}</p>`;
}

function Lista({ hoy, ahora, antes }) {
  const filas = [...S.tareas.filter((t) => t.fecha === hoy).map((t) => ({ ...t, tarea: true })), ...S.eventos.filter((e) => e.fecha === hoy), ...(S.perfil.google ? G.eventos[hoy] || [] : [])]
    .sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99') || (a.orden || 0) - (b.orden || 0));
  const atras = S.tareas.filter((t) => t.fecha < hoy && !t.hecho), t = filas.filter((f) => f.tarea), ya = horaDe(ahora);
  const conHora = filas.filter((f) => f.hora), corte = conHora.length ? filas.findIndex((f) => !f.hora || f.hora > ya) : -1, pos = corte === -1 ? conHora.length : corte;
  const ahoraEs = html`<li class="ahora" key="ahora" aria-hidden="true"><b>Ahora</b><i></i><b>${ya}</b></li>`;
  return html`<div class="panel lista-hoy"><header><h2>Hoy</h2>${t.length > 0 && html`<span>${t.filter((x) => x.hecho).length} de ${t.length}</span>`}</header>
    ${filas.length ? html`<ul>${filas.map((f, i) => html`${i === pos && conHora.length > 0 && ahoraEs}<${Fila} key=${f.id} f=${f} />`)}${pos === filas.length && ahoraEs}</ul>` : html`<p class="nada">${antes ? 'Nada anotado para hoy.' : 'Escribe arriba lo primero que quieres sacar adelante hoy.'}</p>`}
    ${atras.length > 0 && html`<div class="atras"><p>${atras.length === 1 ? 'Quedó 1 pendiente' : `Quedaron ${atras.length} pendientes`} de antes</p>${atras.slice(0, 4).map((x) => html`<div key=${x.id}><${Marca} si=${false} t=${'Completar ' + x.t} onClick=${() => marcarTarea(x)} /><span>${x.t}</span><button class="enlace" onClick=${() => cambiar('tareas', x.id, { fecha: hoy, hora: null })}>Pasar a hoy</button></div>`)}${atras.length > 1 && html`<button class="enlace" onClick=${() => atras.forEach((x) => cambiar('tareas', x.id, { fecha: hoy, hora: null }))}>Pasar todos a hoy</button>`}</div>`}</div>`;
}
export const Fila = ({ f }) => html`<li class=${'fila-t' + (f.hecho ? ' si' : '')}>${f.tarea ? html`<${Marca} si=${f.hecho} t=${f.t} onClick=${() => marcarTarea(f)} />` : html`<span class=${'ev' + (f.google ? ' g' : '')} title=${f.google ? 'Google Calendar' : 'Evento'}><${I} n="plan" t=${15} /></span>`}<span class="t">${f.t}</span>${f.hora && html`<time>${f.hora}</time>`}${f.tarea && html`<button class="bi quitar" aria-label=${'Borrar ' + f.t} onClick=${() => borrar('tareas', (({ tarea, ...x }) => x)(f), f.t)}><${I} n="x" t=${14} /></button>`}</li>`;

const AREAS = [['habitos', 'Hábitos'], ['cuerpo', 'Cuerpo'], ['tareas', 'Tareas']];
function Monte({ a, antes, faltan, prep, hoy }) {
  const ref = useRef(), previo = useRef(a.pct), partes = AREAS.filter(([k]) => a[k].n);
  useEffect(() => { if (a.pct === 100 && previo.current !== 100 && previo.current != null) chispas(ref.current); previo.current = a.pct; }, [a.pct, hoy]);
  const lleno = !antes && a.pct === 100, nivel = antes ? 8 + prep * 32 : lleno ? 130 : a.pct == null ? 6 : 8 + a.pct * 0.5;
  const n = Math.max(1, partes.length), g = n === 1 ? 0 : 20, tramo = 360 / n - g;
  const arco = (i, v) => { const ini = (360 / n) * i - tramo / 2 - 90, L = (tramo / 360) * 100; return html`<circle class=${v == null ? 'pista' : 'luz'} cx="130" cy="130" r="112" pathLength="100" stroke-dasharray=${`${v == null ? L : L * v} 100`} style=${{ opacity: v === 0 ? 0 : 1 }} transform=${`rotate(${ini} 130 130)`} />`; };
  const puesto = (i) => { const r = ((360 / n) * i - 90) * Math.PI / 180; return { left: 50 + Math.cos(r) * 60 + '%', top: 50 + Math.sin(r) * 60 + '%' }; };
  const num = antes ? faltan : a.pct;
  return html`<section class=${'monte' + (lleno ? ' lleno' : '')} ref=${ref} aria-label="Avance del día"><div class="cerro" style=${{ '--nivel': nivel + '%' }}><img src="img/monte.webp" alt="" /><img class="lava" src="img/monte-luz.webp" alt="" /></div>
    <div class="anillo"><svg viewBox="0 0 260 260" aria-hidden="true">${antes ? html`${arco(0, null)}${arco(0, prep)}` : partes.length ? partes.map(([k], i) => html`<g key=${k}>${arco(i, null)}${arco(i, a[k].v / a[k].n)}</g>`) : arco(0, null)}</svg>
      <div class="num">${num == null ? html`<b class="texto">Sin plan</b><span>Agrega algo para hoy</span>` : html`<b>${num}${!antes && html`<sup>%</sup>`}</b><span>${antes ? (faltan === 1 ? 'día para empezar' : 'días para empezar') : lleno ? 'Día completo' : 'de hoy hecho'}</span>`}</div>
      ${!antes && partes.length > 1 && partes.map(([k, t], i) => html`<div class="area" key=${k} style=${puesto(i)}><b>${Math.floor((a[k].v / a[k].n) * 100)}%</b>${t}</div>`)}</div></section>`;
}
function chispas(el) {
  if (!el?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = el.querySelector('.anillo');
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('i'), r = Math.random() * 6.28, d = 150 + Math.random() * 190;
    s.className = 'chispa'; c.append(s);
    s.animate([{ transform: `translate(${Math.cos(r) * 110}px,${Math.sin(r) * 110}px) scale(1)`, opacity: 1 }, { transform: `translate(${Math.cos(r) * d}px,${Math.sin(r) * d + 50}px) scale(0)`, opacity: 0 }], { duration: 1100 + Math.random() * 1200, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => s.remove();
  }
}

function Rutina({ r, dia, hoy, antes }) {
  const ini = antes ? S.perfil.inicio : sumar(hoy, 1), prox = !r && Array.from({ length: 7 }, (_, i) => sumar(ini, i)).map((k) => [k, rutinaDe(S.rutinas, k)]).find((x) => x[1]);
  if (!r) return html`<section class="panel rutina-hoy descanso"><header><h2>Cuerpo</h2></header><${Cuerpo} vista="frente" />${prox ? html`<p>${antes ? 'Partes con' : 'Hoy descansas. Sigue'} <b>${prox[1].t}</b>, ${relativo(prox[0], hoy)}.</p>` : html`<p>Arma tu primera rutina y mira qué músculos trabaja.</p>`}<a class="b" href="#cuerpo">${prox ? 'Ver rutinas' : 'Crear rutina'}</a></section>`;
  const leve = new Set(), si = new Set();
  r.ejercicios.forEach((e) => (e.m || []).forEach((m) => (dia?.s?.[e.id]?.n ? si : leve).add(m)));
  const detras = ['espalda', 'dorsales', 'triceps', 'gluteos', 'femorales'], n = [...leve, ...si].filter((m) => detras.includes(m)).length, total = totalSeries(r), hechas = seriesHechas(r, dia);
  return html`<section class="panel rutina-hoy"><header><div><h2>${r.t}</h2><span>${hechas} de ${total} series</span></div></header><${Cuerpo} vista=${n > (leve.size + si.size) / 2 ? 'espalda' : 'frente'} si=${si} leve=${leve} nombre=${'Músculos de ' + r.t} />
    <ul>${r.ejercicios.map((e) => html`<li key=${e.id}><span>${e.t}</span><i class="pts" aria-label=${`${dia?.s?.[e.id]?.n || 0} de ${e.series}`}>${Array.from({ length: Math.min(8, e.series) }, (_, i) => html`<u class=${i < (dia?.s?.[e.id]?.n || 0) ? 'si' : ''}></u>`)}</i></li>`)}</ul>
    <a class="b oro" href="#cuerpo">${hechas >= total ? 'Ver entrenamiento' : hechas ? 'Continuar' : 'Entrenar'}</a></section>`;
}

function Lectura({ hoy }) {
  const l = S.libros.find((x) => x.estado === 'leyendo');
  if (!l) return html`<section class="panel leyendo"><header><h2>Lectura</h2></header><p class="nada">No estás leyendo nada. <a href="#mente">Elegir un libro</a></p></section>`;
  const pct = l.paginas ? Math.round(((l.pagina || 0) / l.paginas) * 100) : 0;
  return html`<section class="panel leyendo"><${Tapa} l=${l} /><div><h2>${l.t}</h2><p>${l.autor}</p><div class="lpct"><b>${pct}<sup>%</sup></b><span>página ${l.pagina || 0} de ${l.paginas}</span></div><${Barra} pct=${pct} /><div class="chipsb">${[5, 10, 20].map((n) => html`<button class="b chico" key=${n} aria-label=${`Sumar ${n} páginas`} onClick=${() => sumarPaginas(hoy, l, n)}>+${n}</button>`)}</div></div></section>`;
}
export const Tapa = ({ l }) => html`<div class=${'tapa c' + ((l.t || '').length % 4)} aria-hidden="true"><b>${l.t}</b><span>${(l.autor || '').split(' ').pop()}</span></div>`;

function Agua({ hoy }) {
  const p = S.perfil, v = S.dias[hoy]?.agua || 0, pct = Math.min(1, v / (p.metaAgua || 64)), paso = p.agua === 'ml' ? [250, 500] : [8, 16];
  return html`<section class="panel agua"><svg viewBox="0 0 80 120" aria-hidden="true"><defs><clipPath id="vaso"><path d="M11 6h58l-6 104a5 5 0 0 1-5 5H22a5 5 0 0 1-5-5Z" /></clipPath><linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f7e3b8" stop-opacity=".75" /><stop offset="1" stop-color="#b98a3a" stop-opacity=".45" /></linearGradient></defs>
      <g clip-path="url(#vaso)"><g class="nivel" style=${{ opacity: v ? 1 : 0, transform: `translateY(${112 - pct * 92}px)` }}><path d="M-80 3c20-5 20 5 40 0s20 5 40 0 20 5 40 0 20 5 40 0 20 5 40 0v125H-80Z" fill="url(#ag)" /></g></g><path d="M11 6h58l-6 104a5 5 0 0 1-5 5H22a5 5 0 0 1-5-5Z" fill="rgba(255,245,225,.05)" stroke="rgba(255,240,215,.45)" stroke-width="1.5" /><path d="M18 14l5 88" stroke="rgba(255,255,255,.3)" stroke-width="2" stroke-linecap="round" /></svg>
    <div><h2>Agua</h2><p class="cifra"><b>${v}</b> de ${p.metaAgua} ${p.agua}</p><div class="chipsb">${paso.map((n) => html`<button class="b chico" key=${n} aria-label=${`Sumar ${n} ${p.agua}`} onClick=${() => sumarAgua(hoy, n)}>+${n}</button>`)}<button class="b chico" aria-label=${`Quitar ${paso[0]} ${p.agua}`} disabled=${!v} onClick=${() => sumarAgua(hoy, -paso[0])}>−</button></div></div></section>`;
}

// Tarjeta opcional: se enciende en Ajustes o sola cuando llegan datos. No cuenta para la montaña ni para las rachas.
export const verNegocio = () => S.perfil.negocio ?? !!S.negocio;
const plata = (n, m, d = m === 'USD' && !Number.isInteger(n) ? 2 : 0) => new Intl.NumberFormat(m === 'USD' ? 'en-US' : 'es-CL', { style: 'currency', currency: m, currencyDisplay: 'narrowSymbol', minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
function Negocio({ ahora, lleno }) {
  const n = leerNegocio(S.negocio, ahora);
  if (!n) return html`<section class="panel negocio"><header><h2>Negocio</h2></header><p class="nada">Harvey todavía no está conectado.</p></section>`;
  const Dato = ({ t, v, m, clase }) => html`<div class=${clase}><dt>${t}</dt><dd class=${v == null ? 'sin' : ''}>${v == null ? 'sin dato' : m ? plata(v, m) : v.toLocaleString('es')}</dd></div>`;
  return html`<section class="panel negocio"><header><div><h2>Negocio</h2><p class="harvey">«${frase(n, lleno)}»</p></div><p class=${'al' + (n.atrasado ? ' tarde' : '')}>${n.fecha ? `Al ${corto(clave(n.fecha))}, ${horaDe(n.fecha)}` : 'Sin fecha'}${n.atrasado && '. Puede estar atrasado'}</p></header>
    <dl><${Dato} clase="pide" t="Por aprobar" v=${n.aprobar} /><${Dato} clase="pide" t="Por contestar" v=${n.contestar} /><${Dato} t=${`Enviados en ${n.mes || 'el mes'}`} v=${n.enviados} /><${Dato} t=${`Ingresos en ${n.mes || 'el mes'}, USD`} v=${n.usd} m="USD" /><${Dato} t=${`Ingresos en ${n.mes || 'el mes'}, CLP`} v=${n.clp} m="CLP" /><${Dato} t=${`Respuestas en ${n.anio || 'el año'}`} v=${n.respuestas} /><${Dato} t="Clientes" v=${n.clientes} /></dl></section>`;
}
