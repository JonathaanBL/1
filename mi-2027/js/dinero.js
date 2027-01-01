import { html, useState, useEffect, useRef, I, Ventana, Campo, useForma, Marca, Barra, Vacio, dinero } from './ui.js';
import { S, crear, cambiar, borrar, perfil, nuevoId, aviso } from './store.js';
import { ahorrado } from './calculos.js';
import { numero } from './entrada.js';
import { CATEGORIAS, categoria } from './datos.js';
import { mes, sumarMes, nombreMes, mayus, corto, fecha } from './fechas.js';

export function Dinero({ hoy }) {
  const [m, ir] = useState(mes(hoy)), [abre, abrir] = useState(null), cerrar = () => abrir(null), p = S.perfil;
  const gastos = S.gastos.filter((g) => mes(g.fecha) === m).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.orden - a.orden), total = gastos.reduce((s, g) => s + g.monto, 0);
  const cats = Object.entries(gastos.reduce((r, g) => ({ ...r, [g.cat]: (r[g.cat] || 0) + g.monto }), {})).sort((a, b) => b[1] - a[1]), queda = (p.presupuesto || 0) - total;
  const cuentas = [...S.cuentas].sort((a, b) => a.dia - b.dia), debe = cuentas.filter((c) => !c.pagos?.[m]).reduce((s, c) => s + c.monto, 0), ult = (d) => Math.min(d, fecha(sumarMes(m, 1) + '-01') && new Date(+m.slice(0, 4), +m.slice(5), 0).getDate());
  return html`<header class="cab"><h1>Dinero</h1><div class="mov"><button class="bi" aria-label="Mes anterior" onClick=${() => ir(sumarMes(m, -1))}><${I} n="izq" /></button><b>${mayus(nombreMes(m))}</b><button class="bi" aria-label="Mes siguiente" onClick=${() => ir(sumarMes(m, 1))}><${I} n="der" /></button></div></header>
    <div class="plata"><${Ahorro} hoy=${hoy} abrir=${abrir} />
    <section class="panel mes-plata"><header><h2>${p.presupuesto ? (queda >= 0 ? 'Te queda este mes' : 'Te pasaste este mes') : 'Llevas gastado'}</h2><button class="b chico" onClick=${() => abrir({ c: 'presupuesto' })}>${p.presupuesto ? 'Cambiar presupuesto' : 'Poner presupuesto'}</button></header><p class="enorme">${dinero(p.presupuesto ? Math.abs(queda) : total)}</p>${p.presupuesto > 0 && html`<${Barra} pct=${(total / p.presupuesto) * 100} /><p class="suave">${dinero(total)} de ${dinero(p.presupuesto)}</p>`}
      ${cats.length > 0 && html`<ul class="cats">${cats.slice(0, 6).map(([c, n]) => html`<li key=${c}><span>${c}</span><i><u style=${{ width: (n / cats[0][1]) * 100 + '%' }}></u></i><b>${dinero(n)}</b></li>`)}</ul>`}</section>
    <section class="panel gastos"><header><h2>Gastos</h2></header><${NuevoGasto} hoy=${hoy} m=${m} />${gastos.length ? html`<ul>${gastos.slice(0, 60).map((g) => html`<li key=${g.id}><time>${corto(g.fecha)}</time><button class="enlace-t" onClick=${() => abrir({ c: 'gasto', x: g })}>${g.t}<small>${g.cat}</small></button><b>${dinero(g.monto)}</b></li>`)}</ul>` : html`<p class="nada">Sin gastos anotados en ${nombreMes(m)}.</p>`}</section>
    <section class="panel cuentas"><header><div><h2>Cuentas del mes</h2>${cuentas.length > 0 && html`<span>${debe ? `Faltan ${dinero(debe)}` : 'Todo pagado'}</span>`}</div><button class="b chico" onClick=${() => abrir({ c: 'cuenta' })}><${I} n="mas" t=${14} />Cuenta</button></header>${cuentas.length ? html`<ul>${cuentas.map((c) => { const si = !!c.pagos?.[m], tarde = !si && m === mes(hoy) && ult(c.dia) < +hoy.slice(8); return html`<li key=${c.id} class=${si ? 'si' : ''}><${Marca} si=${si} t=${`${c.t} pagada`} onClick=${() => cambiar('cuentas', c.id, { pagos: { [m]: !si } })} /><button class="enlace-t" onClick=${() => abrir({ c: 'cuenta', x: c })}>${c.t}<small class=${tarde ? 'tarde' : ''}>${tarde ? 'Venció' : 'Vence'} el ${ult(c.dia)}</small></button><b>${dinero(c.monto)}</b></li>`; })}</ul>` : html`<p class="nada">Agrega arriendo, teléfono o suscripciones para no olvidarlas.</p>`}</section></div>
    ${abre && html`<${Formas} a=${abre} hoy=${hoy} cerrar=${cerrar} />`}`;
}
function NuevoGasto({ hoy, m }) {
  const [v, pon, set] = useForma({ t: '', monto: '' }), n = numero(v.monto), listo = v.t.trim() && n > 0;
  return html`<form class="fila" onSubmit=${(e) => { e.preventDefault(); if (!listo) return; crear('gastos', { t: mayus(v.t.trim()), monto: n, cat: categoria(v.t), fecha: m === mes(hoy) ? hoy : m + '-01' }); set({ t: '', monto: '' }); document.getElementById('g-t')?.focus(); }}><input id="g-t" aria-label="En qué" placeholder="En qué" maxlength="60" value=${v.t} onInput=${pon('t')} /><input id="g-m" class="corto" inputmode="decimal" aria-label="Cuánto" placeholder="Cuánto" value=${v.monto} onInput=${pon('monto')} /><button class="b" disabled=${!listo}>Agregar</button></form>`;
}
function Ahorro({ hoy, abrir }) {
  const [id, elegir] = useState(null), a = S.ahorros.find((x) => x.id === id) || S.ahorros[0], [otro, setOtro] = useState('');
  if (!a) return html`<section class="panel frasco-p"><${Frasco} pct=${0} /><p>Ponle nombre a lo que quieres juntar y llena el frasco.</p><button class="b oro" onClick=${() => abrir({ c: 'ahorro' })}>Crear un ahorro</button></section>`;
  const v = ahorrado(a), pct = a.meta ? Math.min(100, (v / a.meta) * 100) : 0, pasos = a.meta >= 200000 ? [10000, 50000] : a.meta >= 3000 ? [25, 100] : [10, 50];
  const poner = (n) => { if (!n) return; if (v + n < 0) return aviso('No puedes sacar más de lo que hay.'); cambiar('ahorros', a.id, { aportes: { [nuevoId()]: { m: n, f: hoy } } }); if (v < a.meta && v + n >= a.meta) aviso(`Llegaste a la meta de «${a.t}»`); };
  return html`<section class="panel frasco-p"><header>${S.ahorros.length > 1 ? html`<select aria-label="Ahorro" value=${a.id} onChange=${(e) => elegir(e.target.value)}>${S.ahorros.map((x) => html`<option value=${x.id}>${x.t}</option>`)}</select>` : html`<h2>${a.t}</h2>`}<span>${Math.floor(pct)}%</span><button class="bi" aria-label="Editar ahorro" onClick=${() => abrir({ c: 'ahorro', x: a })}><${I} n="lapiz" t=${16} /></button></header>
    <${Frasco} key=${a.id} pct=${pct} /><p class="grande">${dinero(v)}</p><p class="suave">de ${dinero(a.meta)}</p>
    <div class="chipsb">${pasos.map((n) => html`<button class="b chico" key=${n} onClick=${() => poner(n)}>+${dinero(n, 1)}</button>`)}</div>
    <form class="fila" onSubmit=${(e) => { e.preventDefault(); poner(numero(otro)); setOtro(''); }}><input id="a-otro" inputmode="text" aria-label="Otro monto; con signo menos para sacar" placeholder="Otro monto" value=${otro} onInput=${(e) => setOtro(e.target.value)} /><button class="b" disabled=${!numero(otro)}>Guardar</button></form>
    <button class="enlace" onClick=${() => abrir({ c: 'ahorro' })}>Crear otro ahorro</button></section>`;
}
// Frasco con monedas: las nuevas caen desde arriba.
const AN = 300, AL = 557;
const SITIOS = (() => { let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, r = []; for (let f = 0; f < 40; f++) { const fila = []; for (let c = 0; c < 9; c++) fila.push({ x: 48 + c * 25.5 + (f % 2) * 8 + (az() - 0.5) * 12, y: AL - 34 - f * 10.2 - az() * 5, g: (az() - 0.5) * 1.1, a: 0.42 + az() * 0.35 }); fila.sort(() => az() - 0.5); r.push(...fila); } return r; })();
function moneda(c, x, y, g, a) {
  c.save(); c.translate(x, y); c.rotate(g);
  c.fillStyle = '#7a5214'; c.beginPath(); c.ellipse(0, 3.5, 17, 17 * a, 0, 0, 7); c.fill();
  const l = c.createLinearGradient(-15, -9, 15, 9); l.addColorStop(0, '#ffe9ad'); l.addColorStop(0.45, '#e5ac3c'); l.addColorStop(1, '#a8701b');
  c.fillStyle = l; c.beginPath(); c.ellipse(0, 0, 17, 17 * a, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,240,200,.55)'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, 0, 12.5, 12.5 * a, 0, 0, 7); c.stroke(); c.restore();
}
function Frasco({ pct }) {
  const ref = useRef(), antes = useRef(0), n = pct <= 0 ? 0 : Math.max(3, Math.round((pct / 100) * SITIOS.length));
  useEffect(() => {
    const el = ref.current, c = el.getContext('2d'), z = Math.min(2, devicePixelRatio || 1); el.width = AN * z; el.height = AL * z;
    const de = Math.min(antes.current, n), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; antes.current = n;
    const nuevas = n - de, t0 = performance.now(), total = quieto || !nuevas ? 0 : 1100; let id;
    const pinta = (t) => {
      c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, AN, AL);
      for (let i = 0; i < n; i++) { const s = SITIOS[i]; if (i < de) { moneda(c, s.x, s.y, s.g, s.a); continue; } const d = ((i - de) / nuevas) * (total - 520), q = total ? Math.min(1, Math.max(0, (t - t0 - d) / 520)) : 1; if (q > 0) moneda(c, s.x, s.y - (1 - q * q) * (s.y + 30), s.g + (1 - q) * 4, s.a); }
      if (t - t0 < total) id = requestAnimationFrame(pinta);
    };
    pinta(t0); return () => cancelAnimationFrame(id);
  }, [n]);
  return html`<div class="frasco"><canvas ref=${ref} role="img" aria-label=${`Frasco al ${Math.round(pct)} %`}></canvas><img src="img/frasco.webp" alt="" /></div>`;
}
function Formas({ a, hoy, cerrar }) {
  const x = a.x, c = a.c, [v, pon] = useForma(c === 'presupuesto' ? { monto: String(S.perfil.presupuesto || '') } : c === 'ahorro' ? { t: x?.t || '', monto: x ? String(x.meta) : '' } : c === 'cuenta' ? { t: x?.t || '', monto: x ? String(x.monto) : '', dia: String(x?.dia || +hoy.slice(8)) } : { t: x.t, monto: String(x.monto), cat: x.cat, fecha: x.fecha });
  const n = numero(v.monto), listo = c === 'presupuesto' ? n >= 0 && v.monto !== '' : v.t?.trim() && n > 0;
  const lista = { ahorro: 'ahorros', cuenta: 'cuentas', gasto: 'gastos' }[c];
  const ok = (e) => { e.preventDefault(); if (!listo) return; if (c === 'presupuesto') perfil({ presupuesto: n }); else { const d = c === 'ahorro' ? { t: v.t.trim(), meta: n } : c === 'cuenta' ? { t: v.t.trim(), monto: n, dia: Math.min(31, Math.max(1, +v.dia || 1)) } : { t: v.t.trim(), monto: n, cat: v.cat, fecha: v.fecha || x.fecha }; x ? cambiar(lista, x.id, d) : crear(lista, { ...d, ...(c === 'ahorro' ? { aportes: {} } : { pagos: {} }) }); } cerrar(); };
  return html`<${Ventana} titulo=${{ presupuesto: 'Presupuesto del mes', ahorro: x ? 'Editar ahorro' : 'Nuevo ahorro', cuenta: x ? 'Editar cuenta' : 'Nueva cuenta', gasto: 'Editar gasto' }[c]} cerrar=${cerrar}><form onSubmit=${ok}>
    ${c !== 'presupuesto' && html`<${Campo} t=${{ ahorro: 'Para qué', cuenta: 'Cuenta', gasto: 'En qué' }[c]}><input id="fx-t" required maxlength="60" value=${v.t} onInput=${pon('t')} /><//>`}<${Campo} t=${{ presupuesto: 'Cuánto quieres gastar como máximo', ahorro: 'Cuánto quieres juntar' }[c] || 'Monto'}><input id="fx-m" inputmode="decimal" required value=${v.monto} onInput=${pon('monto')} /><//>
    ${c === 'cuenta' && html`<${Campo} t="Día en que vence"><input inputmode="numeric" value=${v.dia} onInput=${pon('dia')} /><//>`}${c === 'gasto' && html`<div class="dos"><${Campo} t="Categoría"><select value=${v.cat} onChange=${pon('cat')}>${CATEGORIAS.map((k) => html`<option value=${k}>${k}</option>`)}</select><//><${Campo} t="Día"><input type="date" value=${v.fecha} onInput=${pon('fecha')} /><//></div>`}
    <footer>${x ? html`<button type="button" class="b fantasma" onClick=${() => { borrar(lista, x, x.t); cerrar(); }}>Borrar</button>` : html`<span></span>`}<button class="b oro" disabled=${!listo}>Guardar</button></footer></form><//>`;
}
