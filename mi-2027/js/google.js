// Lectura de Google Calendar con la cuenta de quien mira. Solo consulta: nunca crea ni cambia eventos.
import { clave, horaDe, sumar } from './fechas.js';
import { avisarCambio } from './store.js';

const SERVIDOR = 'Google Calendar';
export const G = { estado: 'apagado', eventos: {}, rango: null };
let turno = 0;

export async function traer(desde, hasta, otraVez) {
  const rango = `${desde}/${hasta}`;
  if (!otraVez && (G.rango === rango || G.estado === 'sinPermiso')) return;
  const yo = ++turno;
  G.rango = rango; G.estado = 'cargando'; avisarCambio();
  const eventos = {};
  try {
    const mcp = await window.claude?.use('mcp');
    if (!mcp) throw { code: 'not_granted' };
    let pageToken;
    for (let i = 0; i < 6; i++) {
      const r = await mcp.callTool(SERVIDOR, 'list_events', { startTime: `${desde}T00:00:00`, endTime: `${sumar(hasta, 1)}T00:00:00`, pageSize: 250, orderBy: 'startTime', ...(pageToken && { pageToken }) });
      for (const e of r.payload?.events || []) for (const x of convertir(e, desde, hasta)) (eventos[x.fecha] ||= []).push(x);
      pageToken = r.payload?.nextPageToken;
      if (!pageToken) break;
    }
    if (yo !== turno) return;
    G.eventos = eventos; G.estado = 'listo';
  } catch (e) {
    if (yo !== turno) return;
    console.warn('Google Calendar:', e?.code);
    const negado = ['needs_reauth', 'server_not_connected', 'blocked_by_policy', 'approval_required', 'not_granted', 'consent_required', 'selection_required', 'not_in_manifest'].includes(e?.code);
    G.estado = negado ? 'sinPermiso' : 'falla'; G.rango = null;
    if (negado) G.eventos = {};
  }
  avisarCambio();
}

function convertir(e, desde, hasta) {
  if (e.status === 'cancelled' || !e.start) return [];
  const t = e.summary || '(Sin título)', r = [];
  if (e.start.dateTime) {
    const a = new Date(e.start.dateTime), b = new Date(e.end?.dateTime || a);
    return [{ id: 'g' + e.id, t, fecha: clave(a), hora: horaDe(a), dur: Math.max(15, Math.round((b - a) / 6e4)), google: true }];
  }
  for (let k = e.start.date > desde ? e.start.date : desde; k < (e.end?.date || sumar(e.start.date, 1)) && k <= hasta; k = sumar(k, 1)) r.push({ id: `g${e.id}-${k}`, t, fecha: k, hora: null, google: true });
  return r;
}
