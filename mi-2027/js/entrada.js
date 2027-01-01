// Entrada rápida: convierte una frase corta en una tarea, un gasto, agua, páginas o ahorro. Son reglas, no IA.
import { sumar, diaSemana, fecha, clave, DIAS, MESES } from './fechas.js';

const llano = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function numero(s) {
  s = String(s).replace(/[^\d.,-]/g, '');
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}
const NUM = '\\$?\\s*([\\d][\\d.,]*)';

export function leer(texto, hoy) {
  const t = texto.trim().replace(/\s+/g, ' ');
  if (!t) return null;
  const l = llano(t); // misma longitud que t: solo se quitan tildes de letras precompuestas
  const igual = l.length === t.length ? t : l;
  let m;
  if ((m = l.match(new RegExp(`^(?:gaste|pague|compre)\\s+${NUM}\\s*(?:dolares|pesos|usd)?\\s*(?:en|de|por)?\\s*(.*)$`))))
    return { tipo: 'gasto', monto: numero(m[1]), t: igual.slice(l.length - m[2].length) || 'Gasto' };
  if ((m = l.match(new RegExp(`^(?:ahorre|guarde)\\s+${NUM}`)))) return { tipo: 'ahorro', monto: numero(m[1]) };
  if ((m = l.match(/^(?:agua|(?:tome|bebi)\s+(?:agua\s+)?)\s*(\d+)\s*(?:oz|ml|onzas)?(?:\s+de agua)?$/))) return { tipo: 'agua', n: +m[1] };
  if ((m = l.match(/^lei\s+(\d+)\s*(?:paginas?|pags?\.?)?$/))) return { tipo: 'paginas', n: +m[1] };

  // Tarea: se buscan día y hora en cualquier parte y se quitan del título.
  let dia = hoy, hora = null, quitar = [];
  const marca = (r) => quitar.push([r.index, r.index + r[0].length]);
  const libre = (re) => { const r = l.match(re); return r && !quitar.some(([a, b]) => r.index < b && r.index + r[0].length > a) ? r : null; };
  if ((m = libre(/(?:^|\s)(?:a las?\s+)?(\d{1,2}):(\d{2})\s*(am|pm)?(?=\s|$)/)) || (m = libre(/(?:^|\s)(?:a las?\s+)?(\d{1,2})()\s*(am|pm)(?=\s|$)/)) || (m = libre(/(?:^|\s)a las?\s+(\d{1,2})()()(?=\s|$)/))) {
    let h = +m[1]; const mi = +(m[2] || 0);
    if (m[3] === 'pm' && h < 12) h += 12;
    if (m[3] === 'am' && h === 12) h = 0;
    if (!m[2] && !m[3] && h >= 1 && h <= 6) h += 12; // «a las 3» casi siempre es de la tarde
    if (h < 24 && mi < 60) { hora = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; marca(m); }
  }
  const dd = DIAS.map(llano).join('|'), mm = MESES.map(llano).join('|');
  if ((m = libre(/(?:^|\s)pasado manana(?=\s|$)/))) { dia = sumar(hoy, 2); marca(m); }
  else if ((m = libre(/(?:^|\s)hoy(?=\s|$)/))) marca(m);
  else if ((m = libre(/(?:^|\s)(?:el\s+)?(\d{1,2}) de ([a-z]+)(?=\s|$)/)) && mm.split('|').includes(m[2])) {
    const a = fecha(hoy), mes = mm.split('|').indexOf(m[2]), d = new Date(a.getFullYear(), mes, +m[1], 12);
    if (d.getMonth() === mes) { if (clave(d) < hoy) d.setFullYear(d.getFullYear() + 1); dia = clave(d); marca(m); }
  } else if ((m = libre(new RegExp(`(?:^|\\s)(?:el\\s+|este\\s+)?(${dd})(?=\\s|$)`)))) {
    dia = sumar(hoy, (DIAS.map(llano).indexOf(m[1]) - diaSemana(hoy) + 7) % 7 || 7); marca(m);
  } else if ((m = libre(/(?:^|\s)manana(?=\s|$)/)) && !/(?:la|cada|toda la|de) manana/.test(l)) { dia = sumar(hoy, 1); marca(m); }

  let titulo = '', i = 0;
  for (const [a, b] of quitar.sort((x, y) => x[0] - y[0])) { titulo += igual.slice(i, a) + ' '; i = b; }
  titulo = (titulo + igual.slice(i)).replace(/\s+/g, ' ').trim();
  if (!titulo) return null;
  return { tipo: 'tarea', t: titulo.charAt(0).toUpperCase() + titulo.slice(1), fecha: dia, hora };
}
