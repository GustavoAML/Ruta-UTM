import test from 'node:test';
import assert from 'node:assert/strict';
import { DatosRuta, construirSalida, extremos, rangoDia, validarRuta } from './rutas';

const ahora = new Date(2026, 10, 30, 6, 0, 0);
const base: DatosRuta = { sentido: 'hacia_utm', zona: 'Col. Centro', dia: 'hoy', hora: '7:10', lugares: '3', cooperacion: '12' };

test('sentido decide origen y destino', () => {
  assert.deepEqual(extremos('hacia_utm', 'Centro'), { origen: 'Centro', destino: 'UTM Campus Morelia' });
  assert.deepEqual(extremos('desde_utm', ' Centro '), { origen: 'UTM Campus Morelia', destino: 'Centro' });
});

test('ruta válida', () => {
  const r = validarRuta(base, 3, ahora);
  assert.equal(r.ok, true);
  if (r.ok) { assert.equal(r.lugares, 3); assert.equal(r.cooperacion, 12); }
});

test('hora pasada hoy falla, pero mañana sí', () => {
  assert.equal(validarRuta({ ...base, hora: '5:30' }, 3, ahora).ok, false);
  assert.equal(validarRuta({ ...base, hora: '5:30', dia: 'manana' }, 3, ahora).ok, true);
});

test('límites de lugares, hora y cooperación', () => {
  assert.equal(validarRuta({ ...base, lugares: '4' }, 3, ahora).ok, false);
  assert.equal(validarRuta({ ...base, lugares: '0' }, 3, ahora).ok, false);
  assert.equal(construirSalida('hoy', '25:00', ahora), null);
  assert.equal(validarRuta({ ...base, cooperacion: '60' }, 3, ahora).ok, false);
  assert.equal(validarRuta({ ...base, cooperacion: '12,5' }, 3, ahora).ok, true);
  assert.equal(validarRuta({ ...base, zona: ' ' }, 3, ahora).ok, false);
});

test('rango de fechas del catálogo', () => {
  const [d1, h1] = rangoDia('hoy', ahora);
  assert.equal(d1, ahora.toISOString());
  assert.equal(new Date(h1!).getDate(), 1);           // hoy termina a medianoche
  const [d2] = rangoDia('manana', ahora);
  assert.equal(new Date(d2).getDate(), 1);
  assert.equal(rangoDia('todos', ahora)[1], null);
});
