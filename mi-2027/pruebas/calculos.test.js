import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/fechas.js';
import * as C from '../js/calculos.js';
import { leer, numero } from '../js/entrada.js';

const ini = '2027-01-04', perfil = { inicio: ini, metaAgua: 64, metaPaginas: 20 };
const diario = { id: 'a', dias: [0, 1, 2, 3, 4, 5, 6] }, habil = { id: 'b', dias: [1, 2, 3, 4, 5] };

test('el 4 de enero de 2027 es lunes y las semanas cruzan el año', () => {
  assert.equal(F.diaSemana(ini), 1);
  assert.equal(F.lunes('2027-01-10'), ini);
  assert.equal(F.lunes('2027-01-01'), '2026-12-28');
  assert.equal(F.sumar('2027-12-31', 1), '2028-01-01');
  assert.equal(F.sumarMes('2027-12', 1), '2028-01');
  assert.equal(F.sumarMes('2027-01', -1), '2026-12');
  assert.equal(F.entre('2027-03-13', '2027-03-15'), 2); // cambio de hora en EE. UU.
});
test('cuadrícula del mes: semanas completas', () => {
  for (const m of ['2027-01', '2027-02', '2027-08', '2028-02']) {
    const g = F.cuadricula(m);
    assert.equal(g.length % 7, 0); assert.equal(F.diaSemana(g[0]), 1);
    assert.ok(g.includes(m + '-01')); assert.ok(g.includes(F.sumar(F.sumarMes(m, 1) + '-01', -1)));
  }
});
test('racha: hoy pendiente no la corta, un día perdido sí', () => {
  const d = { '2027-01-04': { h: { a: true } }, '2027-01-05': { h: { a: true } } };
  assert.equal(C.racha(diario, d, '2027-01-06', ini, perfil), 2);
  assert.equal(C.racha(diario, d, '2027-01-07', ini, perfil), 0);
});
test('racha: los días que no tocan no cuentan ni cortan', () => {
  const d = Object.fromEntries(['04', '05', '06', '07', '08', '11'].map((x) => ['2027-01-' + x, { h: { b: true } }]));
  assert.equal(C.racha(habil, d, '2027-01-11', ini, perfil), 6);
});
test('nada cuenta antes del inicio', () => {
  const d = { '2027-01-02': { h: { a: true } }, '2027-01-03': { h: { a: true } } };
  assert.equal(C.racha(diario, d, '2027-01-03', ini, perfil), 0);
  assert.equal(C.avance({ k: '2027-01-02', tareas: [], habitos: [diario], rutinas: [], dias: d, perfil }).pct, null);
});
test('historial cruza meses y guarda la mejor racha', () => {
  const d = {}; for (let k = '2027-01-25'; k <= '2027-02-03'; k = F.sumar(k, 1)) d[k] = { h: { a: true } };
  const h = C.historial({ ...diario, desde: '2027-01-25' }, d, '2027-02-05', ini, perfil);
  assert.deepEqual([h.mejor, h.hechos, h.total], [10, 10, 11]);
});
test('hábitos conectados a agua y lectura', () => {
  assert.equal(C.cumplido({ id: 'x', auto: 'agua' }, { agua: 64 }, perfil), true);
  assert.equal(C.cumplido({ id: 'x', auto: 'agua' }, { agua: 63 }, perfil), false);
  assert.equal(C.cumplido({ id: 'x', auto: 'lectura' }, { pag: 25 }, perfil), true);
});
test('avance del día', () => {
  const rut = [{ dias: [1], ejercicios: [{ id: 'e', series: 4 }] }], tareas = [{ fecha: ini, hecho: true }, { fecha: ini }, { fecha: '2027-01-05' }];
  const a = C.avance({ k: ini, tareas, habitos: [diario], rutinas: rut, dias: { [ini]: { s: { e: { n: 2 } } } }, perfil });
  assert.equal(a.n, 4); assert.equal(a.pct, 38);
  const b = C.avance({ k: ini, tareas: [{ fecha: ini, hecho: true }], habitos: [diario], rutinas: rut, dias: { [ini]: { h: { a: true }, s: { e: { n: 9 } } } }, perfil });
  assert.equal(b.pct, 100);
  assert.equal(C.avance({ k: ini, tareas: [], habitos: [], rutinas: [], dias: {}, perfil }).pct, null);
  const casi = C.avance({ k: ini, tareas: Array.from({ length: 300 }, (_, i) => ({ fecha: ini, hecho: i > 0 })), habitos: [], rutinas: [], dias: {}, perfil });
  assert.equal(casi.pct, 99);
});
test('músculos de la semana y marcas', () => {
  const d = { '2027-01-04': { s: { e: { n: 3, p: 100, t: 'Sentadilla', m: ['cuadriceps'] } } }, '2027-01-12': { s: { e: { n: 3, p: 110, t: 'Sentadilla', m: ['cuadriceps'] }, f: { n: 0, p: 9, t: 'Remo', m: ['espalda'] } } } };
  assert.deepEqual([...C.musculosSemana(d, '2027-01-10')], ['cuadriceps']);
  assert.deepEqual([...C.musculosSemana(d, '2027-01-18')], []);
  assert.deepEqual(C.marcas(d), { Sentadilla: [{ k: '2027-01-04', p: 100 }, { k: '2027-01-12', p: 110 }] });
});
test('números', () => {
  assert.deepEqual(['12', '12,50', '12.50', '1,200', '1.200', '$1,200.75', '1.200,5'].map(numero), [12, 12.5, 12.5, 1200, 1200, 1200.75, 1200.5]);
});
test('entrada rápida', () => {
  const h = '2027-01-04', q = (s) => leer(s, h);
  assert.deepEqual(q('gasté 12 en café'), { tipo: 'gasto', monto: 12, t: 'café' });
  assert.deepEqual(q('Pagué $45.90 de Gasolina'), { tipo: 'gasto', monto: 45.9, t: 'Gasolina' });
  assert.deepEqual(q('agua 16'), { tipo: 'agua', n: 16 });
  assert.deepEqual(q('tomé 16 oz de agua'), { tipo: 'agua', n: 16 });
  assert.deepEqual(q('leí 12 páginas'), { tipo: 'paginas', n: 12 });
  assert.deepEqual(q('ahorré 200'), { tipo: 'ahorro', monto: 200 });
  assert.deepEqual(q('mañana 15:00 dentista'), { tipo: 'tarea', t: 'Dentista', fecha: '2027-01-05', hora: '15:00' });
  assert.deepEqual(q('Llamar a mamá el jueves a las 3'), { tipo: 'tarea', t: 'Llamar a mamá', fecha: '2027-01-07', hora: '15:00' });
  assert.deepEqual(q('enviar propuesta 9am'), { tipo: 'tarea', t: 'Enviar propuesta', fecha: h, hora: '09:00' });
  assert.deepEqual(q('renovar licencia el 15 de febrero'), { tipo: 'tarea', t: 'Renovar licencia', fecha: '2027-02-15', hora: null });
  assert.deepEqual(q('correr por la mañana'), { tipo: 'tarea', t: 'Correr por la mañana', fecha: h, hora: null });
  assert.deepEqual(q('lunes reunión'), { tipo: 'tarea', t: 'Reunión', fecha: '2027-01-11', hora: null });
  assert.deepEqual(q('comprar 2 focos'), { tipo: 'tarea', t: 'Comprar 2 focos', fecha: h, hora: null });
  assert.equal(q('   '), null);
});
