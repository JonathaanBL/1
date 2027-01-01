// Piezas que usan todas las pantallas.
import { html, useEffect, useRef, useState } from './preact.js';
import { FRENTE, ESPALDA } from './musculos.js';
import { S } from './store.js';
export * from './preact.js';

const T = {
  hoy: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m11.4 0 1.4 1.4M4.9 4.9l1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  crecer: 'M3 17l6-6 4 4 8-9m-5 0h5v5', plan: 'M4 6h16v14H4zM4 10h16M8 3v4m8-4v4', cuerpo: 'M12 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 9l7 1 7-1m-7 1v5m0 0-3.5 7M12 15l3.5 7',
  dinero: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm2.8-12.2c-.5-.8-1.5-1.3-2.8-1.3-1.6 0-2.8.8-2.8 2.1 0 3.1 5.8 1.5 5.8 4.7 0 1.4-1.3 2.2-3 2.2-1.5 0-2.6-.6-3.1-1.500M12 6v1.500m0 9V18',
  mente: 'M12 6.500C10 5 7 4.5 3.5 4.800v13.500C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.700V4.800C17 4.5 14 5 12 6.500Zm0 0V20', ajustes: 'M4 7h9m5 0h2M4 17h3m5 0h8M15.5 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm-6 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  mas: 'M12 5v14M5 12h14', menos: 'M5 12h14', ok: 'm5 12.5 4.5 4.500L19 7.5', x: 'M6 6l12 12M18 6 6 18', izq: 'm14.5 6-6 6 6 6', der: 'm9.5 6 6 6-6 6', lapiz: 'M4 20h4L19.5 8.500l-4-4L4 16v4Z', basura: 'M5 7h14M10 7V4.500h4V7m3.5 0-.8 12.500H7.300L6.5 7', bandera: 'M6 21V4m0 1c4-2 7 2 12 0v9c-5 2-8-2-12 0', recargar: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.300L19.5 9m0-5v5h-5', mes: 'M4 6h16v14H4zM4 10h16',
};
export const I = ({ n, t = 20 }) => html`<svg class="ic" width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${T[n]} /></svg>`;

export const dinero = (n, sin) => {
  const m = S.perfil?.moneda || 'USD';
  const d = sin || Number.isInteger(n) || m === 'CLP' ? 0 : 2;
  try { return new Intl.NumberFormat(m === 'USD' ? 'en-US' : 'es', { style: 'currency', currency: m, currencyDisplay: 'narrowSymbol', minimumFractionDigits: d, maximumFractionDigits: d }).format(n); } catch { return '$' + n.toFixed(d); }
};

export function Ventana({ titulo, cerrar, children, ancha }) {
  const r = useRef();
  useEffect(() => { const d = r.current; d.showModal(); return () => d.open && d.close(); }, []);
  return html`<dialog ref=${r} class=${'ventana' + (ancha ? ' ancha' : '')} aria-label=${titulo} onCancel=${(e) => { e.preventDefault(); cerrar(); }} onMouseDown=${(e) => e.target === r.current && cerrar()}>
    <div class="v-cuerpo"><header><h2>${titulo}</h2><button class="bi" type="button" aria-label="Cerrar" onClick=${cerrar}><${I} n="x" /></button></header>${children}</div></dialog>`;
}
// Formulario con estado propio: nada se guarda hasta confirmar.
export function useForma(ini) {
  const [v, set] = useState(ini);
  const pon = (k) => (e) => { const x = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e; set((a) => ({ ...a, [k]: x })); };
  return [v, pon, set];
}
export const Campo = ({ t, nota, children }) => html`<label class="campo"><span>${t}</span>${children}${nota && html`<small>${nota}</small>`}</label>`;

export const SelectorDias = ({ v, pon }) => html`<div class="dias" role="group" aria-label="Días de la semana">${[1, 2, 3, 4, 5, 6, 0].map((d) => html`<button type="button" key=${d} class=${v.includes(d) ? 'si' : ''} aria-pressed=${v.includes(d)} aria-label=${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d]} onClick=${() => pon(v.includes(d) ? v.filter((x) => x !== d) : [...v, d])}>${'DLMMJVS'[d]}</button>`)}</div>`;

export const Marca = ({ si, t, onClick, chica }) => html`<button type="button" class=${'marca' + (si ? ' si' : '') + (chica ? ' chica' : '')} role="checkbox" aria-checked=${!!si} aria-label=${t} onClick=${onClick}><${I} n="ok" t=${chica ? 12 : 15} /></button>`;
export const Barra = ({ pct }) => html`<div class="barra"><i style=${{ width: Math.min(100, Math.max(0, pct)) + '%' }}></i></div>`;
export const Arco = ({ pct, t = 46 }) => html`<svg class="arco" width=${t} height=${t} viewBox="0 0 46 46" role="img" aria-label=${pct + ' %'}><circle cx="23" cy="23" r="20" /><circle class="v" cx="23" cy="23" r="20" pathLength="100" stroke-dasharray=${`${pct} 100`} /><text x="23" y="27.5">${pct}</text></svg>`;
export const Vacio = ({ t, children }) => html`<div class="vacio"><p>${t}</p>${children}</div>`;
export const Pestanas = ({ v, pon, l }) => html`<div class="tabs" role="tablist">${l.map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${v === k} onClick=${() => pon(k)}>${t}</button>`)}</div>`;

let serie = 0;
// Cuerpo de frente y espalda. «si» se ve en oro pleno; «leve», apenas encendido.
export function Cuerpo({ si = new Set(), leve = new Set(), vista = 'ambas', nombre }) {
  const id = useRef('cu' + ++serie).current;
  const caja = { ambas: '44 52 812 800', frente: '44 52 392 800', espalda: '464 52 392 800' }[vista];
  const grupo = (M) => Object.entries(M).map(([k, d]) => html`<path key=${k} d=${d} style=${{ opacity: si.has(k) ? 1 : leve.has(k) ? 0.3 : 0 }} />`);
  return html`<svg class="cuerpo" viewBox=${caja} role="img" aria-label=${nombre || 'Músculos trabajados'}>
    <defs><filter id=${id + 'f'}><feGaussianBlur stdDeviation="2.2" /></filter><mask id=${id} maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="900"><g fill="#fff" filter=${`url(#${id}f)`}>${grupo(FRENTE)}${grupo(ESPALDA)}</g></mask><clipPath id=${id + 'c'}><rect x=${caja.split(' ')[0]} y="0" width=${caja.split(' ')[2]} height="900" /></clipPath></defs>
    <g clip-path=${`url(#${id}c)`}><image href="img/cuerpo.webp" width="900" height="900" /><image href="img/cuerpo-oro.webp" width="900" height="900" mask=${`url(#${id})`} /></g></svg>`;
}
