// Configuración inicial: nombre, metas, hábitos y detalles. Se guarda recién al terminar.
import { html, useState, useEffect, I, Campo, SelectorDias } from './ui.js';
import { S, crear, perfil, nuevoId, aviso } from './store.js';
import { METAS, HABITOS, RUTINAS, EJERCICIOS } from './datos.js';
import { numero } from './entrada.js';

export const INICIO = '2027-01-04';
const CAJON = 'mi2027-borrador';
const vacio = { paso: 0, nombre: '', metas: [], habitos: [], rutinas: [], agua: 'oz', metaAgua: '64', peso: 'lb', moneda: 'USD', presupuesto: '' };
const abrir = () => { try { return { ...vacio, ...JSON.parse(localStorage.getItem(CAJON) || '{}') }; } catch { return vacio; } };
const limpiar = () => { try { localStorage.removeItem(CAJON); } catch { /* sin almacenamiento */ } };

export function Inicio({ hoy, fin }) {
  const [v, set] = useState(() => ({ ...abrir(), ...(S.perfil && { nombre: S.perfil.nombre || '', agua: S.perfil.agua || 'oz', metaAgua: String(S.perfil.metaAgua || 64), peso: S.perfil.peso || 'lb', moneda: S.perfil.moneda || 'USD', presupuesto: String(S.perfil.presupuesto || '') }) }));
  const [propia, setPropia] = useState('');
  const pon = (x) => set((a) => ({ ...a, ...(typeof x === 'function' ? x(a) : x) }));
  useEffect(() => { try { localStorage.setItem(CAJON, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }, [v]);
  const pasos = ['nombre', 'metas', ...v.metas.map((m) => 'meta:' + m.id), 'habitos', 'detalles'];
  const n = Math.min(v.paso, pasos.length - 1), paso = pasos[n], ultimo = n === pasos.length - 1;
  const mover = (d) => { pon({ paso: Math.max(0, n + d) }); scrollTo(0, 0); };
  const desde = hoy > INICIO ? hoy : INICIO;

  const comun = () => ({ nombre: v.nombre.trim(), agua: v.agua, metaAgua: numero(v.metaAgua) || (v.agua === 'oz' ? 64 : 2000), peso: v.peso, moneda: v.moneda, presupuesto: numero(v.presupuesto) || 0, metaPaginas: S.perfil?.metaPaginas || 20, inicio: S.perfil?.inicio || INICIO });
  const saltar = async () => { if (S.perfil) return fin(); if (await perfil({ ...comun(), creado: hoy })) { limpiar(); fin(); } };
  const [guardando, setG] = useState(false);
  const terminar = async () => {
    setG(true);
    // El perfil va primero: si no se puede guardar, no se crea nada y el borrador sigue aquí.
    if (!(await perfil({ ...comun(), creado: S.perfil?.creado || hoy }))) return setG(false);
    const nuevo = (l) => (x) => !S[l].some((y) => y.t === (x.t || x) && !y.archivado);
    v.metas.filter(nuevo('metas')).forEach((m, i) => crear('metas', { t: m.t, foto: m.foto, porque: m.porque || '', mes: m.mes || '2027-12', pasos: m.paso?.trim() ? { [nuevoId()]: { t: m.paso.trim(), h: false, o: 1 } } : {}, orden: Date.now() + i }));
    v.habitos.filter(nuevo('habitos')).forEach((h, i) => crear('habitos', { ...h, desde, orden: Date.now() + i }));
    v.rutinas.filter(nuevo('rutinas')).forEach((t, i) => { const r = RUTINAS.find((x) => x.t === t); crear('rutinas', { ...r, ejercicios: r.ejercicios.map((e) => ({ ...e, id: nuevoId(), peso: 0, m: EJERCICIOS[e.t] })), orden: Date.now() + i }); });
    limpiar(); aviso('Listo. Tu 2027 ya tiene forma.'); fin();
  };
  const tocarMeta = (m) => pon((a) => ({ metas: a.metas.some((x) => x.t === m.t) ? a.metas.filter((x) => x.t !== m.t) : a.metas.length < 3 ? [...a.metas, { mes: '2027-12', ...m, id: nuevoId() }] : a.metas }));
  const agregarPropia = (e) => { e.preventDefault(); const t = propia.trim(); if (!t || v.metas.length >= 3) return; if (!v.metas.some((x) => x.t === t)) tocarMeta({ t, foto: 'propia', paso: '' }); setPropia(''); };
  const tocarHabito = (h) => pon((a) => ({ habitos: a.habitos.some((x) => x.t === h.t) ? a.habitos.filter((x) => x.t !== h.t) : [...a.habitos, h] }));
  const listo = paso === 'nombre' ? v.nombre.trim() : paso === 'habitos' ? v.habitos.every((h) => h.dias.length) : true;
  const meta = paso.startsWith('meta:') && v.metas.find((m) => 'meta:' + m.id === paso);
  const ponMeta = (k) => (e) => { const x = e.target.value; pon((a) => ({ metas: a.metas.map((m) => (m.id === meta.id ? { ...m, [k]: x } : m)) })); };
  const otras = v.metas.filter((m) => !METAS.some((x) => x.t === m.t));

  return html`<div class="inicio"><div class="monte-fondo" style=${{ opacity: 0.25 + (n / pasos.length) * 0.6 }}></div>
    <header><button class="b fantasma" onClick=${saltar}>${S.perfil ? 'Salir' : 'Configurar después'}</button><ol class="pasos" aria-label=${`Paso ${n + 1} de ${pasos.length}`}>${pasos.map((p, i) => html`<li key=${p} class=${i <= n ? 'si' : ''}></li>`)}</ol></header>
    <form class="tarjeta" key=${paso} onSubmit=${(e) => { e.preventDefault(); if (listo && !guardando) ultimo ? terminar() : mover(1); }}>
    ${paso === 'nombre' && html`<h1>Este es tu 2027</h1><p class="bajada">Tres minutos para elegir qué quieres lograr y qué vas a hacer cada día. Todo se puede cambiar después.</p>
      <${Campo} t="¿Cómo te llamas?"><input id="in-nombre" autocomplete="given-name" maxlength="40" value=${v.nombre} onInput=${(e) => pon({ nombre: e.target.value })} /><//>`}
    ${paso === 'metas' && html`<h1>Elige hasta tres cosas para este año</h1><p class="bajada">Van a guiar tus días, así que menos es mejor. Llevas ${v.metas.length} de 3.</p>
      <div class="fotos">${METAS.map((m) => { const si = v.metas.some((x) => x.t === m.t); return html`<button type="button" key=${m.t} aria-pressed=${si} disabled=${!si && v.metas.length >= 3} class=${si ? 'si' : ''} style=${{ backgroundImage: `url(img/meta-${m.foto}.webp)` }} onClick=${() => tocarMeta(m)}><span>${m.t}</span>${si && html`<b><${I} n="ok" t=${14} /></b>`}</button>`; })}
      ${otras.map((m) => html`<button type="button" key=${m.id} aria-pressed="true" class="si" style=${{ backgroundImage: 'url(img/meta-propia.webp)' }} onClick=${() => tocarMeta(m)}><span>${m.t}</span><b><${I} n="ok" t=${14} /></b></button>`)}</div>
      ${v.metas.length < 3 && html`<div class="fila"><input id="in-propia" aria-label="Escribe tu propia meta" placeholder="O escribe la tuya" maxlength="80" value=${propia} onInput=${(e) => setPropia(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && agregarPropia(e)} /><button type="button" class="b" disabled=${!propia.trim()} onClick=${agregarPropia}>Agregar</button></div>`}`}
    ${meta && html`<div class="meta-paso"><div class="foto" style=${{ backgroundImage: `url(img/meta-${meta.foto}.webp)` }}></div><div><h1>${meta.t}</h1>
      <${Campo} t="¿Por qué te importa?"><textarea rows="2" maxlength="280" value=${meta.porque || ''} onInput=${ponMeta('porque')}></textarea><//>
      <${Campo} t="Primer paso" nota="Algo que puedas hacer en los próximos días."><input maxlength="120" value=${meta.paso} onInput=${ponMeta('paso')} /><//>
      <${Campo} t="¿Para cuándo?"><input type="month" min="2027-01" max="2028-12" value=${meta.mes} onInput=${ponMeta('mes')} /><//></div></div>`}
    ${paso === 'habitos' && html`<h1>¿Qué vas a hacer cada semana?</h1><p class="bajada">Parte con tres o cuatro. Puedes sumar más cuando estos ya salgan solos.</p>
      <div class="iconos">${HABITOS.map((h) => { const si = v.habitos.some((x) => x.t === h.t); return html`<button type="button" key=${h.t} aria-pressed=${si} class=${si ? 'si' : ''} onClick=${() => tocarHabito(h)}><img src=${`img/i-${h.icono}.webp`} alt="" width="64" height="64" /><span>${h.t}</span></button>`; })}</div>
      ${v.habitos.length > 0 && html`<div class="lista-dias"><h2>Qué días</h2>${v.habitos.map((h) => html`<div key=${h.t}><span>${h.t}</span><${SelectorDias} v=${h.dias} pon=${(d) => pon((a) => ({ habitos: a.habitos.map((x) => (x.t === h.t ? { ...x, dias: d } : x)) }))} /></div>`)}</div>`}`}
    ${paso === 'detalles' && html`<h1>Últimos detalles</h1><p class="bajada">Puedes dejarlo como está y ajustarlo más adelante.</p>
      <div class="dos"><${Campo} t="Agua en"><select value=${v.agua} onChange=${(e) => pon({ agua: e.target.value, metaAgua: e.target.value === 'oz' ? '64' : '2000' })}><option value="oz">Onzas (oz)</option><option value="ml">Mililitros (ml)</option></select><//>
      <${Campo} t="Agua al día"><input inputmode="numeric" value=${v.metaAgua} onInput=${(e) => pon({ metaAgua: e.target.value })} /><//>
      <${Campo} t="Moneda"><select value=${v.moneda} onChange=${(e) => pon({ moneda: e.target.value })}>${MONEDAS.map(([k, t]) => html`<option value=${k}>${t}</option>`)}</select><//>
      <${Campo} t="Presupuesto al mes (opcional)"><input inputmode="decimal" placeholder="0" value=${v.presupuesto} onInput=${(e) => pon({ presupuesto: e.target.value })} /><//>
      <${Campo} t="Pesas en"><select value=${v.peso} onChange=${(e) => pon({ peso: e.target.value })}><option value="lb">Libras (lb)</option><option value="kg">Kilos (kg)</option></select><//></div>
      <fieldset><legend>Rutinas de entrenamiento (opcional)</legend><div class="chips">${RUTINAS.map((r) => { const si = v.rutinas.includes(r.t); return html`<button type="button" key=${r.t} aria-pressed=${si} class=${si ? 'si' : ''} onClick=${() => pon({ rutinas: si ? v.rutinas.filter((x) => x !== r.t) : [...v.rutinas, r.t] })}>${r.t}<small>${r.dias.map((d) => ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d]).join(' y ')}</small></button>`; })}</div></fieldset>`}
    <footer>${n > 0 ? html`<button type="button" class="b fantasma" onClick=${() => mover(-1)}><${I} n="izq" t=${16} />Atrás</button>` : html`<span></span>`}<button class="b oro" disabled=${!listo || guardando}>${ultimo ? (guardando ? 'Guardando…' : 'Empezar') : 'Siguiente'}</button></footer>
    </form></div>`;
}
export const MONEDAS = [['USD', 'Dólar (USD)'], ['CLP', 'Peso chileno (CLP)'], ['EUR', 'Euro (EUR)'], ['MXN', 'Peso mexicano (MXN)'], ['COP', 'Peso colombiano (COP)'], ['ARS', 'Peso argentino (ARS)'], ['PEN', 'Sol (PEN)']];
