import { html, useState, useEffect, useRef, I, Ventana, Campo, useForma, Pestanas, Marca } from './ui.js';
import { S, crear, cambiar, borrar, perfil } from './store.js';
import { G, traer } from './google.js';
import { lunes, sumar, sumarMes, mes, nombreMes, mayus, cuadricula, diaSemana, fecha, minutos, horaDe, largo, corto, DIAS, MESES } from './fechas.js';
import { marcarTarea } from './hoy.js';

const delDia = (k) => [...S.eventos.filter((e) => e.fecha === k).map((e) => ({ ...e, ev: true })), ...S.tareas.filter((t) => t.fecha === k).map((t) => ({ ...t, tarea: true })), ...(S.perfil.google ? G.eventos[k] || [] : [])].sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));

export function Plan({ hoy, ahora }) {
  const [v, ver] = useState('semana'), [k, ir] = useState(hoy < S.perfil.inicio ? S.perfil.inicio : hoy), [abre, abrir] = useState(null);
  const sem = lunes(k), m = mes(k), dias = v === 'semana' ? Array.from({ length: 7 }, (_, i) => sumar(sem, i)) : cuadricula(m), a = dias[0], b = dias[dias.length - 1];
  const g = S.perfil.google;
  useEffect(() => { if (g) traer(a, b); }, [g, a, b]);
  const mover = (d) => ir(v === 'semana' ? sumar(k, d * 7) : sumarMes(m, d) + '-01');
  const titulo = v === 'mes' ? mayus(nombreMes(m)) : mes(a) === mes(b) ? `${fecha(a).getDate()} al ${fecha(b).getDate()} de ${MESES[fecha(a).getMonth()]}` : `${corto(a)} al ${corto(b)}`;
  const conectar = () => { perfil({ google: true }); traer(a, b, true); };
  return html`<header class="cab"><h1>${titulo}</h1><${Pestanas} v=${v} pon=${ver} l=${[['semana', 'Semana'], ['mes', 'Mes']]} /><div class="mov"><button class="bi" aria-label="Anterior" onClick=${() => mover(-1)}><${I} n="izq" /></button><button class="b chico" onClick=${() => ir(hoy)}>Hoy</button><button class="bi" aria-label="Siguiente" onClick=${() => mover(1)}><${I} n="der" /></button></div><button class="b" onClick=${() => abrir({ fecha: dias.includes(hoy) ? hoy : k })}><${I} n="mas" t=${16} />Evento</button></header>
    <div class="google">${!g ? html`<span>¿Usas Google Calendar? Puedo mostrar aquí tus eventos, sin modificarlos.</span><button class="b chico" onClick=${conectar}>Mostrar mis eventos</button>`
      : G.estado === 'cargando' ? html`<span>Leyendo Google Calendar…</span>` : G.estado === 'sinPermiso' ? html`<span>No tengo acceso a tu Google Calendar. Revisa que esté conectado en los ajustes de Claude, en Conectores.</span><button class="b chico" onClick=${() => traer(a, b, true)}>Reintentar</button>`
      : G.estado === 'falla' ? html`<span>Google Calendar no respondió.</span><button class="b chico" onClick=${() => traer(a, b, true)}>Reintentar</button>` : html`<span>Google Calendar conectado, solo lectura.</span><button class="bi" aria-label="Actualizar eventos de Google" onClick=${() => traer(a, b, true)}><${I} n="recargar" t=${16} /></button>`}</div>
    ${v === 'semana' ? html`<${Semana} dias=${dias} hoy=${hoy} ahora=${ahora} abrir=${abrir} />` : html`<${Mes} dias=${dias} m=${m} hoy=${hoy} ir=${(d) => { ir(d); ver('semana'); }} />`}
    ${abre && html`<${FormaEvento} x=${abre} cerrar=${() => abrir(null)} />`}`;
}

const ALTO = 52;
function Semana({ dias, hoy, ahora, abrir }) {
  const todo = dias.map(delDia), horas = todo.flat().filter((e) => e.hora), caja = useRef(), pie = dias.includes(hoy) ? hoy : dias[0], [elegido, elegir] = useState(pie);
  useEffect(() => elegir(pie), [pie]);
  const h0 = Math.min(7, ...horas.map((e) => +e.hora.slice(0, 2))), h1 = 24;
  useEffect(() => { if (caja.current) caja.current.scrollTop = Math.max(0, ((dias.includes(hoy) ? ahora.getHours() : 8) - h0 - 2) * ALTO); }, [dias[0]]);
  const toca = (e) => (e.tarea ? marcarTarea(e) : e.ev && abrir(e));
  return html`<div class="selector-dia">${dias.map((k) => html`<button key=${k} class=${(k === hoy ? 'hoy' : '') + (k === elegido ? ' si' : '')} aria-pressed=${k === elegido} onClick=${() => elegir(k)}><span>${DIAS[diaSemana(k)].slice(0, 3)}</span><b>${fecha(k).getDate()}</b></button>`)}</div>
    <div class="panel semana"><div class="s-cab"><span></span>${dias.map((k, i) => html`<div key=${k} class=${(k === hoy ? 'hoy' : '') + (k === elegido ? ' elegido' : '')}><p>${mayus(DIAS[diaSemana(k)].slice(0, 3))} <b>${fecha(k).getDate()}</b></p>${todo[i].filter((e) => !e.hora).map((e) => html`<button key=${e.id} class=${'suelto' + (e.hecho ? ' si' : '') + (e.google ? ' g' : '')} onClick=${() => toca(e)}>${e.t}</button>`)}</div>`)}</div>
    <div class="s-caja" ref=${caja}><div class="s-horas" style=${{ height: (h1 - h0) * ALTO + 'px' }}>${Array.from({ length: h1 - h0 }, (_, i) => html`<time key=${i} style=${{ top: i * ALTO + 'px' }}>${h0 + i}:00</time>`)}</div>
      ${dias.map((k, i) => html`<div key=${k} class=${'s-dia' + (k === hoy ? ' hoy' : '') + (k === elegido ? ' elegido' : '')} style=${{ height: (h1 - h0) * ALTO + 'px', backgroundSize: `100% ${ALTO}px` }} onClick=${(e) => { if (e.target !== e.currentTarget) return; const h = h0 + Math.floor(e.offsetY / ALTO); abrir({ fecha: k, hora: `${String(h).padStart(2, '0')}:00` }); }}>
        ${repartir(todo[i].filter((e) => e.hora)).map(({ e, c, n }) => { const d = e.tarea ? 30 : e.dur || 60; return html`<button key=${e.id} class=${'bloque' + (e.tarea ? ' tarea' : '') + (e.google ? ' g' : '') + (e.hecho ? ' si' : '')} style=${{ top: ((minutos(e.hora) - h0 * 60) / 60) * ALTO + 1 + 'px', height: Math.max(24, (d / 60) * ALTO - 3) + 'px', left: `calc(${(c / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)` }} title=${e.t} onClick=${() => toca(e)}><b>${e.t}</b>${d >= 45 && html`<span>${e.hora}</span>`}</button>`; })}
        ${k === hoy && ahora.getHours() >= h0 && html`<i class="linea" style=${{ top: ((ahora.getHours() - h0) * 60 + ahora.getMinutes()) / 60 * ALTO + 'px' }}></i>`}</div>`)}</div></div>`;
}
// Eventos que se cruzan: se reparten en columnas.
function repartir(l) {
  const r = []; let grupo = [], fin = -1;
  const cerrar = () => { const n = Math.max(0, ...grupo.map((g) => g.c)) + 1; grupo.forEach((g) => (g.n = n)); r.push(...grupo); grupo = []; };
  for (const e of l) {
    const a = minutos(e.hora), b = a + Math.max(28, e.tarea ? 30 : e.dur || 60);
    if (a >= fin && grupo.length) cerrar();
    const ocup = grupo.filter((g) => g.b > a).map((g) => g.c); let c = 0; while (ocup.includes(c)) c++;
    grupo.push({ e, c, b }); fin = Math.max(a >= fin ? 0 : fin, b);
  }
  if (grupo.length) cerrar();
  return r;
}
const Mes = ({ dias, m, hoy, ir }) => html`<div class="panel mes"><div class="m-cab">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => html`<span key=${d}>${d}</span>`)}</div><div class="m-dias">${dias.map((k) => { const l = delDia(k); return html`<button key=${k} class=${(mes(k) !== m ? 'fuera' : '') + (k === hoy ? ' hoy' : '')} aria-label=${`${largo(k)}, ${l.length} ${l.length === 1 ? 'cosa' : 'cosas'}`} onClick=${() => ir(k)}><b>${fecha(k).getDate()}</b>${l.slice(0, 3).map((e) => html`<span key=${e.id} class=${(e.hecho ? 'si' : '') + (e.google ? ' g' : '') + (e.tarea ? ' tarea' : '')}>${e.t}</span>`)}${l.length > 3 && html`<small>${l.length - 3} más</small>`}<i class="puntos">${l.slice(0, 4).map((e) => html`<u key=${e.id}></u>`)}</i></button>`; })}</div></div>`;

function FormaEvento({ x, cerrar }) {
  const ya = !!x.id, [v, pon] = useForma({ t: x.t || '', fecha: x.fecha, hora: x.hora || (ya ? '' : '09:00'), dur: String(x.dur || 60), tipo: 'evento' });
  const ok = (e) => { e.preventDefault(); const t = v.t.trim(); if (!t || !v.fecha) return; const d = { t, fecha: v.fecha, hora: v.hora || null, dur: +v.dur }; ya ? cambiar('eventos', x.id, d) : v.tipo === 'evento' ? crear('eventos', d) : crear('tareas', { t, fecha: v.fecha, hora: v.hora || null, hecho: false }); cerrar(); };
  return html`<${Ventana} titulo=${ya ? 'Editar evento' : 'Agendar'} cerrar=${cerrar}><form onSubmit=${ok}>${!ya && html`<${Pestanas} v=${v.tipo} pon=${pon('tipo')} l=${[['evento', 'Evento'], ['tarea', 'Tarea']]} />`}<${Campo} t="Qué"><input id="fe-t" required maxlength="100" value=${v.t} onInput=${pon('t')} /><//><div class="dos"><${Campo} t="Día"><input type="date" required value=${v.fecha} onInput=${pon('fecha')} /><//><${Campo} t="Hora (opcional)"><input type="time" value=${v.hora} onInput=${pon('hora')} /><//>${v.tipo === 'evento' && html`<${Campo} t="Dura"><select value=${v.dur} onChange=${pon('dur')}>${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hora'], [90, '1 hora y media'], [120, '2 horas'], [180, '3 horas'], [240, '4 horas'], [480, '8 horas']].map(([n, t]) => html`<option value=${n}>${t}</option>`)}</select><//>`}</div>
    <footer>${ya ? html`<button type="button" class="b fantasma" onClick=${() => { const { ev, ...f } = x; borrar('eventos', f, x.t); cerrar(); }}>Borrar</button>` : html`<span></span>`}<button class="b oro" disabled=${!v.t.trim()}>Guardar</button></footer></form><//>`;
}
