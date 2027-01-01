// Fechas locales en texto 'AAAA-MM-DD'. Nunca se usa toISOString: cambia el día según la zona horaria.
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const SEMANA = [1, 2, 3, 4, 5, 6, 0]; // lunes primero
export const LETRA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

const dos = (n) => String(n).padStart(2, '0');
export const clave = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const fecha = (k) => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d || 1, 12); };
export const sumar = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };
export const diaSemana = (k) => fecha(k).getDay();
export const lunes = (k) => sumar(k, -((diaSemana(k) + 6) % 7));
export const entre = (a, b) => Math.round((fecha(b) - fecha(a)) / 864e5);
export const mes = (k) => k.slice(0, 7);
export const sumarMes = (m, n) => { const d = fecha(m + '-01'); d.setMonth(d.getMonth() + n); return mes(clave(d)); };
export const horaDe = (d) => `${dos(d.getHours())}:${dos(d.getMinutes())}`;
export const minutos = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

export const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const largo = (k) => `${DIAS[diaSemana(k)]} ${fecha(k).getDate()} de ${MESES[fecha(k).getMonth()]}`;
export const corto = (k) => `${fecha(k).getDate()} ${MESES[fecha(k).getMonth()].slice(0, 3)}`;
export const nombreMes = (m) => `${MESES[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`;
export function relativo(k, hoy) {
  const n = entre(hoy, k);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  return n > 1 && n < 7 ? `el ${DIAS[diaSemana(k)]}` : `el ${corto(k)}`;
}
// Cuadrícula de un mes, de lunes a domingo, con semanas completas.
export function cuadricula(m) {
  const ini = lunes(m + '-01'), fin = sumar(sumarMes(m, 1) + '-01', -1), r = [];
  for (let k = ini; k <= fin || r.length % 7; k = sumar(k, 1)) r.push(k);
  return r;
}
