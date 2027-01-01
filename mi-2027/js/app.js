import { html, render, useEffect, useState, I, Ventana } from './ui.js';
import { S, conectar, escuchar, cerrarAviso } from './store.js';
import { clave } from './fechas.js';
import { traer } from './google.js';
import { lunes, sumar } from './fechas.js';
import { Inicio } from './inicio.js';
import { Hoy } from './hoy.js';
import { Crecer } from './crecer.js';
import { Plan } from './plan.js';
import { CuerpoPantalla } from './cuerpo.js';
import { Dinero } from './dinero.js';
import { Mente } from './mente.js';
import { Ajustes } from './ajustes.js';

const PANTALLAS = { hoy: ['Hoy', Hoy], plan: ['Plan', Plan], crecer: ['Crecer', Crecer], mente: ['Mente', Mente], cuerpo: ['Cuerpo', CuerpoPantalla], dinero: ['Dinero', Dinero], ajustes: ['Ajustes', Ajustes] };
const ruta = () => { const r = location.hash.slice(1); return PANTALLAS[r] ? r : 'hoy'; };

function App() {
  const [, pinta] = useState(0), [r, irA] = useState(ruta), [ahora, tic] = useState(() => new Date()), [configurando, configurar] = useState(false);
  useEffect(() => escuchar(() => pinta((n) => n + 1)), []);
  useEffect(() => {
    const h = () => { irA(ruta()); window.scrollTo(0, 0); };
    const t = setInterval(() => tic(new Date()), 20000), v = () => document.hidden || tic(new Date());
    addEventListener('hashchange', h); document.addEventListener('visibilitychange', v);
    return () => { removeEventListener('hashchange', h); document.removeEventListener('visibilitychange', v); clearInterval(t); };
  }, []);
  const hoy = clave(ahora), google = S.perfil?.google;
  useEffect(() => { if (S.fase === 'lista' && google) traer(lunes(hoy), sumar(lunes(hoy), 6)); }, [S.fase, google, hoy]);

  if (S.fase === 'sinBase') return html`<${Mensaje} t="Aquí no puedo guardar tus datos">Abre esta página con tu cuenta de Claude iniciada, desde claude.ai o la app. Así lo que anotes queda guardado y lo ves en todos tus dispositivos.<//>`;
  if (S.fase === 'caida') return html`<${Mensaje} t="Se perdió la conexión con tus datos">Lo que ya estaba guardado sigue a salvo. Cierra la página y vuelve a abrirla para continuar.<//>`;
  if (S.fase === 'cargando') return html`<${Mensaje} t="Abriendo tu 2027…" espera>${S.lento && 'Está tardando más de lo normal. Revisa tu conexión; sigo intentando.'}<//>`;
  if (!S.perfil || configurando) return html`<${Inicio} hoy=${hoy} fin=${() => { configurar(false); location.hash = 'hoy'; }} /><${Avisos} />`;

  const Actual = PANTALLAS[r][1];
  return html`<div class=${'app p-' + r}>
    <nav class="lado" aria-label="Secciones">${Object.entries(PANTALLAS).map(([k, [t]]) => html`<a key=${k} href=${'#' + k} class=${k === 'ajustes' ? 'fin' : ''} aria-current=${r === k ? 'page' : null}><${I} n=${k} t=${22} /><span>${t}</span></a>`)}</nav>
    <main key=${r}><${Actual} hoy=${hoy} ahora=${ahora} configurar=${() => configurar(true)} /></main>
    <${Avisos} /></div>`;
}
const Mensaje = ({ t, children, espera }) => html`<div class="espera"><div class="monte-fondo"></div><h1>${t}</h1><p aria-live="polite">${children}</p>${espera && html`<i class="pulso"></i>`}</div>`;
const Avisos = () => html`<div class="avisos" role="status" aria-live="polite">${S.avisos.map((a) => html`<div key=${a.id} class=${a.error ? 'mal' : ''}><span>${a.t}</span>${a.accion && html`<button onClick=${() => { a.accion.f(); cerrarAviso(a.id); }}>${a.accion.t}</button>`}</div>`)}</div>`;

const raiz = document.getElementById('app');
raiz.textContent = '';
render(html`<${App} />`, raiz);
conectar();
