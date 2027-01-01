// Lectura de la tarjeta «Negocio». Un programa externo escribe solo cantidades; aquí nunca se modifican.
import { clave, mes, nombreMes } from './fechas.js';

const HORAS_VIGENTE = 36;
const cant = (x) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null); // null = sin dato, distinto de 0

export function leerNegocio(d, ahora) {
  if (!d || typeof d !== 'object') return null;
  const t = typeof d.actualizado === 'string' ? new Date(d.actualizado) : null, fecha = t && !isNaN(t) ? t : null, k = fecha && clave(fecha);
  return {
    aprobar: cant(d.por_aprobar), contestar: cant(d.por_contestar), enviados: cant(d.enviados_mes), respuestas: cant(d.respuestas_anio), clientes: cant(d.clientes),
    usd: cant(d.ingresos_mes?.USD), clp: cant(d.ingresos_mes?.CLP),
    fecha, atrasado: !fecha || ahora - fecha > HORAS_VIGENTE * 3600e3,
    mes: k ? nombreMes(mes(k)).split(' ')[0] : null, anio: k ? k.slice(0, 4) : null,
  };
}

const PALABRAS = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const correos = (n) => `${PALABRAS[n] || n} ${n === 1 ? 'correo' : 'correos'}`, M = (s) => s[0].toUpperCase() + s.slice(1);
// La línea de Harvey sale solo de los datos que hay: si falta alguno, lo dice.
export function frase(n, lleno) {
  if (lleno) return 'Lo logró, señor. Procure no acostumbrarse.';
  if (n.atrasado) return 'Estos números ya tienen su edad, señor. Léalos con esa indulgencia.';
  const { aprobar: a, contestar: c } = n;
  if (a && c) return `${M(correos(a))} ${a === 1 ? 'espera' : 'esperan'} su firma y ${correos(c)}, su respuesta. En ese orden, señor, si le parece.`;
  if (a) return `${M(correos(a))} ${a === 1 ? 'espera' : 'esperan'} su firma, señor.`;
  if (c) return `${M(correos(c))} ${c === 1 ? 'espera' : 'esperan'} su respuesta, señor. Con paciencia, por ahora.`;
  if (a === 0 && c === 0) return 'Nada pendiente, señor. Procure no emocionarse.';
  return 'Me faltan datos para opinar, señor. Créame que me cuesta.';
}
