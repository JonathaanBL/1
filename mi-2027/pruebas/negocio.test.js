import test from 'node:test';
import assert from 'node:assert/strict';
import { leerNegocio, frase } from '../js/negocio.js';
const base = { version: 1, actualizado: '2027-02-10T12:00:00-05:00', enviados_mes: 12, respuestas_anio: 2, por_aprobar: 4, por_contestar: 1, clientes: 1, ingresos_mes: { USD: 300, CLP: 0 } }, AHORA = new Date('2027-02-10T20:00:00-05:00');
test('sin documento', () => { assert.equal(leerNegocio(null, AHORA), null); assert.equal(leerNegocio(undefined, AHORA), null); });
test('campo ausente o inválido es «sin dato», no cero', () => {
  const { clientes, ...sin } = base, n = leerNegocio({ ...sin, por_aprobar: 'cuatro', enviados_mes: NaN, ingresos_mes: { USD: 300 } }, AHORA);
  assert.deepEqual([n.clientes, n.aprobar, n.enviados, n.clp, n.usd], [null, null, null, null, 300]);
  assert.equal(leerNegocio({ version: 1, actualizado: base.actualizado }, AHORA).usd, null);
});
test('ceros reales y dos monedas separadas', () => { const n = leerNegocio(base, AHORA); assert.equal(n.usd, 300); assert.equal(n.clp, 0); assert.match(frase(leerNegocio({ ...base, por_aprobar: 0, por_contestar: 0 }, AHORA)), /^Nada pendiente/); });
test('atrasado pasadas 36 horas, o si no trae fecha', () => {
  const t = new Date(base.actualizado).getTime(), h = (x) => leerNegocio(base, new Date(t + x * 3600e3)).atrasado;
  assert.equal(h(36), false); assert.equal(h(36.1), true);
  assert.equal(leerNegocio({ ...base, actualizado: undefined }, AHORA).atrasado, true); assert.equal(leerNegocio({ ...base, actualizado: 'ayer' }, AHORA).fecha, null);
});
test('la línea de Harvey sigue los datos', () => {
  const f = (x, lleno) => frase(leerNegocio({ ...base, ...x }, AHORA), lleno);
  assert.match(f({}), /^Cuatro correos esperan su firma y un correo, su respuesta/); assert.match(f({ por_contestar: 0 }), /^Cuatro correos esperan su firma, señor\./);
  assert.match(f({ por_aprobar: 0 }), /^Un correo espera su respuesta/); assert.match(f({ por_aprobar: 0, por_contestar: undefined }), /^Me faltan datos/);
  assert.match(f({ por_aprobar: 1, por_contestar: undefined }), /^Un correo espera su firma/); assert.match(f({ por_aprobar: 23, por_contestar: 0 }), /^23 correos/); assert.match(f({}, true), /^Lo logró/);
});
