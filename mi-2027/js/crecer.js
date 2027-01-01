import { html, useState, useEffect, useRef, I, Ventana, Campo, useForma, SelectorDias, Marca, Arco, Vacio, Pestanas } from './ui.js';
import { S, crear, cambiar, borrar, nuevoId, aviso } from './store.js';
import { avanceMeta, pasosDe, hab, cumplido, racha, historial, sinHacer } from './calculos.js';
import { marcarHabito } from './hoy.js';
import { FOTOS, ICONOS, HABITOS, TODOS } from './datos.js';
import { nombreMes, sumar, lunes, diaSemana, LETRA, MESES, largo, fecha } from './fechas.js';

export function Crecer({ hoy }) {
  const [v, ver] = useState('metas'), [abre, abrir] = useState(null), cerrar = () => abrir(null);
  const nuevo = { metas: ['Nueva meta', () => abrir({ c: 'meta' })], habitos: ['Nuevo hábito', () => abrir({ c: 'habito' })], dejar: ['Agregar', () => abrir({ c: 'dejar' })] }[v];
  return html`<header class="cab"><h1>Crecer</h1><${Pestanas} v=${v} pon=${ver} l=${[['metas', 'Metas'], ['habitos', 'Hábitos'], ['dejar', 'Dejar atrás']]} /><button class="b" onClick=${nuevo[1]}><${I} n="mas" t=${16} />${nuevo[0]}</button></header>
    ${v === 'metas' && html`<${Metas} abrir=${abrir} />`}${v === 'habitos' && html`<${Habitos} hoy=${hoy} abrir=${abrir} />`}${v === 'dejar' && html`<${Dejar} hoy=${hoy} abrir=${abrir} />`}
    ${abre?.c === 'meta' && html`<${FormaMeta} m=${abre.x} cerrar=${cerrar} />`}${abre?.c === 'habito' && html`<${FormaHabito} h=${abre.x} hoy=${hoy} cerrar=${cerrar} />`}${abre?.c === 'dejar' && html`<${FormaDejar} hoy=${hoy} cerrar=${cerrar} />`}`;
}

function Metas({ abrir }) {
  const [id, elegir] = useState(null), [paso, setPaso] = useState('');
  const m = S.metas.find((x) => x.id === id) || S.metas[0];
  if (!m) return html`<${Vacio} t="Aún no eliges qué quieres lograr este año."><button class="b oro" onClick=${() => abrir({ c: 'meta' })}>Crear la primera meta</button><//>`;
  const pasos = pasosDe(m), sig = pasos.find((p) => !p.h);
  const agregar = (e) => { e.preventDefault(); if (!paso.trim()) return; cambiar('metas', m.id, { pasos: { [nuevoId()]: { t: paso.trim(), h: false, o: Date.now() } } }); setPaso(''); };
  return html`<div class="metas"><article class="meta-g" style=${{ backgroundImage: `url(img/meta-${m.foto || 'propia'}.webp)` }}><span class="pastilla">${m.mes ? `Para ${nombreMes(m.mes)}` : 'Sin fecha'}</span><button class="bi" aria-label="Editar meta" onClick=${() => abrir({ c: 'meta', x: m })}><${I} n="lapiz" t=${17} /></button>
      <div><h2>${m.t}</h2>${m.porque && html`<p>${m.porque}</p>`}</div><${Arco} pct=${avanceMeta(m)} t=${76} /></article>
    <section class="panel pasos-meta"><header><h2>El camino</h2><span>${pasos.filter((p) => p.h).length} de ${pasos.length}</span></header>
      <ul>${pasos.map((p) => html`<li key=${p.id} class=${'fila-t' + (p.h ? ' si' : '') + (p === sig ? ' sig' : '')}><${Marca} si=${p.h} t=${p.t} onClick=${() => cambiar('metas', m.id, { pasos: { [p.id]: { h: !p.h } } })} /><span class="t">${p.t}</span><button class="bi quitar" aria-label=${'Borrar ' + p.t} onClick=${() => cambiar('metas', m.id, { pasos: { [p.id]: null } })}><${I} n="x" t=${14} /></button></li>`)}</ul>
      ${!pasos.length && html`<p class="nada">Divide la meta en pasos pequeños. El avance se calcula con ellos.</p>`}
      <form class="fila" onSubmit=${agregar}><input id="paso-nuevo" aria-label="Nuevo paso" placeholder="Siguiente paso" maxlength="140" value=${paso} onInput=${(e) => setPaso(e.target.value)} /><button class="b" disabled=${!paso.trim()}>Agregar</button></form></section>
    ${S.metas.length > 1 && html`<nav class="otras" aria-label="Tus metas">${S.metas.map((x) => html`<button key=${x.id} aria-pressed=${x.id === m.id} class=${x.id === m.id ? 'si' : ''} style=${{ backgroundImage: `url(img/meta-${x.foto || 'propia'}.webp)` }} onClick=${() => elegir(x.id)}><span>${x.t}</span><b>${avanceMeta(x)}%</b></button>`)}</nav>`}</div>`;
}
function FormaMeta({ m, cerrar }) {
  const [v, pon] = useForma({ t: m?.t || '', porque: m?.porque || '', mes: m?.mes || '2027-12', foto: m?.foto || 'propia' });
  const ok = (e) => { e.preventDefault(); const d = { ...v, t: v.t.trim(), porque: v.porque.trim() }; if (!d.t) return; m ? cambiar('metas', m.id, d) : crear('metas', { ...d, pasos: {} }); cerrar(); };
  return html`<${Ventana} titulo=${m ? 'Editar meta' : 'Nueva meta'} cerrar=${cerrar}><form onSubmit=${ok}><${Campo} t="Qué quieres lograr"><input id="fm-t" required maxlength="80" value=${v.t} onInput=${pon('t')} /><//><${Campo} t="Por qué te importa"><textarea id="fm-p" rows="2" maxlength="280" value=${v.porque} onInput=${pon('porque')}></textarea><//><${Campo} t="Para cuándo"><input type="month" value=${v.mes} onInput=${pon('mes')} /><//>
    <div class="campo"><span>Foto</span><div class="mini-fotos">${FOTOS.map((f) => html`<button type="button" key=${f} aria-pressed=${v.foto === f} aria-label=${'Foto: ' + f} class=${v.foto === f ? 'si' : ''} style=${{ backgroundImage: `url(img/meta-${f}.webp)` }} onClick=${() => pon('foto')(f)}></button>`)}</div></div>
    <footer>${m ? html`<button type="button" class="b fantasma" onClick=${() => { borrar('metas', m, m.t); cerrar(); }}>Borrar</button>` : html`<span></span>`}<button class="b oro" disabled=${!v.t.trim()}>Guardar</button></footer></form><//>`;
}

function Habitos({ hoy, abrir }) {
  const p = S.perfil, l = S.habitos.filter((h) => !h.archivado), [id, elegir] = useState(null), h = l.find((x) => x.id === id) || l[0], lu = lunes(hoy < p.inicio ? p.inicio : hoy);
  if (!h) return html`<${Vacio} t="Los hábitos son lo que haces aunque no tengas ganas. Elige uno para empezar."><button class="b oro" onClick=${() => abrir({ c: 'habito' })}>Crear un hábito</button><//>`;
  const H = historial(h, S.dias, hoy, p.inicio, p), n = racha(h, S.dias, hoy, p.inicio, p);
  return html`<div class="habitos">${l.map((x) => { const r = racha(x, S.dias, hoy, p.inicio, p), toca = hab(x, hoy, p.inicio), si = cumplido(x, S.dias[hoy], p); return html`<article key=${x.id} class=${'panel habito' + (x.id === h.id ? ' elegido' : '') + (toca && si ? ' si' : '')}><button class="abre" aria-pressed=${x.id === h.id} onClick=${() => elegir(x.id)}><img src=${`img/i-${x.icono}.webp`} alt="" width="52" height="52" /><span><b>${x.t}</b><small>${r ? `${r} ${r === 1 ? 'día seguido' : 'días seguidos'}` : x.desde > hoy || hoy < p.inicio ? 'Parte el lunes' : 'Sin racha todavía'}</small></span></button>
      ${toca && html`<${Marca} si=${si} t=${x.t + ', hoy'} onClick=${() => marcarHabito(x, hoy)} />`}
      <ol>${Array.from({ length: 7 }, (_, i) => sumar(lu, i)).map((k) => { const pr = hab(x, k, p.inicio), d = cumplido(x, S.dias[k], p); return html`<li key=${k}><button disabled=${!pr || k > hoy} class=${(pr ? 'toca' : '') + (d && pr ? ' si' : '') + (k === hoy ? ' hoy' : '')} aria-label=${`${x.t}, ${largo(k)}${d ? ', hecho' : ''}`} onClick=${() => marcarHabito(x, k)}></button><span>${LETRA[diaSemana(k)]}</span></li>`; })}</ol></article>`; })}
    <section class="panel mapa"><header><img src=${`img/i-${h.icono}.webp`} alt="" width="56" height="56" /><div><h2>${h.t}</h2><span>${h.dias.length === 7 ? 'Todos los días' : h.dias.length === 5 && !h.dias.includes(0) && !h.dias.includes(6) ? 'De lunes a viernes' : [1, 2, 3, 4, 5, 6, 0].filter((d) => h.dias.includes(d)).map((d) => ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d]).join(', ')}</span></div>
      <dl><div><dt>seguidos ahora</dt><dd>${n}</dd></div><div><dt>mejor racha</dt><dd>${Math.max(H.mejor, n)}</dd></div><div><dt>cumplido</dt><dd>${H.pct == null ? '–' : H.pct + '%'}</dd></div></dl><button class="bi" aria-label="Editar hábito" onClick=${() => abrir({ c: 'habito', x: h })}><${I} n="lapiz" t=${17} /></button></header><${Ano} h=${h} hoy=${hoy} /></section></div>`;
}
// Mapa del año: una columna por semana, de lunes a domingo.
function Ano({ h, hoy }) {
  const p = S.perfil, a = hoy < p.inicio ? p.inicio.slice(0, 4) : hoy.slice(0, 4), ini = lunes(a + '-01-01'), cols = [];
  for (let k = ini; k <= a + '-12-31'; k = sumar(k, 7)) cols.push(k);
  const caja = useRef();
  useEffect(() => { const x = caja.current, d = x?.querySelector('.hoy'); if (d) x.scrollLeft = d.offsetLeft - x.clientWidth / 2; }, [h.id]);
  return html`<div class="scroll" ref=${caja}><div class="ano" role="img" aria-label=${`${h.t} durante ${a}`}>${cols.map((c, i) => { const d1 = Array.from({ length: 7 }, (_, j) => sumar(c, j)).find((k) => k.endsWith('-01') && k.startsWith(a)); return html`<div key=${c}><em>${d1 ? MESES[fecha(d1).getMonth()].slice(0, 3) : ''}</em>${Array.from({ length: 7 }, (_, j) => sumar(c, j)).map((k) => html`<i key=${k} class=${!k.startsWith(a) ? 'no' : !hab(h, k, p.inicio) ? 'libre' : cumplido(h, S.dias[k], p) ? 'si' : k < hoy ? 'falta' : k === hoy ? 'hoy' : ''}></i>`)}</div>`; })}</div></div>`;
}
function FormaHabito({ h, hoy, cerrar }) {
  const [v, pon, set] = useForma({ t: h?.t || '', icono: h?.icono || 'planta', dias: h?.dias || TODOS, auto: h?.auto || '' });
  const libres = HABITOS.filter((x) => !S.habitos.some((y) => y.t === x.t && !y.archivado));
  const ok = (e) => { e.preventDefault(); const d = { ...v, t: v.t.trim() }; if (!d.t || !d.dias.length) return; h ? cambiar('habitos', h.id, d) : crear('habitos', { ...d, desde: hoy > S.perfil.inicio ? hoy : S.perfil.inicio }); cerrar(); };
  return html`<${Ventana} titulo=${h ? 'Editar hábito' : 'Nuevo hábito'} cerrar=${cerrar}><form onSubmit=${ok}>
    ${!h && libres.length > 0 && html`<div class="chips">${libres.slice(0, 8).map((x) => html`<button type="button" key=${x.t} class=${v.t === x.t ? 'si' : ''} onClick=${() => set({ t: x.t, icono: x.icono, dias: x.dias, auto: x.auto || '' })}>${x.t}</button>`)}</div>`}
    <${Campo} t="Hábito"><input id="fh-t" required maxlength="40" value=${v.t} onInput=${pon('t')} /><//>
    <div class="campo"><span>Días</span><${SelectorDias} v=${v.dias} pon=${pon('dias')} /></div>
    <div class="campo"><span>Ícono</span><div class="mini-iconos">${Object.entries(ICONOS).map(([k, t]) => html`<button type="button" key=${k} aria-label=${t} aria-pressed=${v.icono === k} class=${v.icono === k ? 'si' : ''} onClick=${() => pon('icono')(k)}><img src=${`img/i-${k}.webp`} alt="" width="36" height="36" /></button>`)}</div></div>
    <${Campo} t="Se marca solo"><select value=${v.auto} onChange=${pon('auto')}><option value="">No, lo marco yo</option><option value="agua">Al llegar a mi meta de agua</option><option value="lectura">Al leer ${S.perfil.metaPaginas || 20} páginas</option></select><//>
    <footer>${h ? html`<button type="button" class="b fantasma" onClick=${() => { borrar('habitos', h, h.t); cerrar(); }}>Borrar</button>` : html`<span></span>`}<button class="b oro" disabled=${!v.t.trim() || !v.dias.length}>Guardar</button></footer></form><//>`;
}

function Dejar({ hoy, abrir }) {
  if (!S.dejar.length) return html`<${Vacio} t="¿Hay algo que este año quieras dejar de hacer? Aquí cuentas los días sin eso."><button class="b oro" onClick=${() => abrir({ c: 'dejar' })}>Agregar</button><//>`;
  return html`<div class="dejar">${S.dejar.map((d) => { const n = sinHacer(d, hoy), hoyFue = !!d.recaidas?.[hoy]; return html`<article class="panel" key=${d.id}><b class="enorme">${n}</b><p>${n === 1 ? 'día' : 'días'} sin ${d.t}</p><div><button class="b chico" disabled=${d.desde > hoy} onClick=${() => { cambiar('dejar', d.id, { recaidas: { [hoy]: !hoyFue } }); if (!hoyFue) aviso('Anotado. Mañana sigues, no empiezas de nuevo.'); }}>${hoyFue ? 'No, hoy no pasó' : 'Hoy pasó'}</button><button class="bi" aria-label=${'Borrar ' + d.t} onClick=${() => borrar('dejar', d, d.t)}><${I} n="basura" t=${17} /></button></div></article>`; })}</div>`;
}
function FormaDejar({ hoy, cerrar }) {
  const [v, pon] = useForma({ t: '', desde: hoy });
  return html`<${Ventana} titulo="Dejar atrás" cerrar=${cerrar}><form onSubmit=${(e) => { e.preventDefault(); if (!v.t.trim() || !v.desde) return; crear('dejar', { t: v.t.trim(), desde: v.desde, recaidas: {} }); cerrar(); }}><${Campo} t="Días sin…"><input id="fd-t" required maxlength="50" placeholder="fumar, pedir delivery, redes en la cama" value=${v.t} onInput=${pon('t')} /><//><${Campo} t="Desde"><input type="date" required value=${v.desde} onInput=${pon('desde')} /><//><footer><span></span><button class="b oro" disabled=${!v.t.trim()}>Guardar</button></footer></form><//>`;
}
