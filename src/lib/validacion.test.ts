import test from 'node:test';
import assert from 'node:assert/strict';
import { DatosRegistro, esCodigoValido, esCorreoUtm, validarRegistro } from './validacion';

const base: DatosRegistro = {
  rol: 'pasajero', nombre: 'Luis Pérez', matricula: '1234567', correo: 'luis@ut-morelia.edu.mx',
  telefono: '', marcaModelo: '', asientos: '3', aceptaTerminos: true,
};

test('correo institucional válido e inválido', () => {
  assert.equal(esCorreoUtm('luis@ut-morelia.edu.mx'), true);
  assert.equal(esCorreoUtm('LUIS@UT-MORELIA.EDU.MX'), true);
  assert.equal(esCorreoUtm('luis@gmail.com'), false);
  assert.equal(esCorreoUtm('luis@utmorelia.edu.mx'), false);   // dominio anterior (incorrecto)
  assert.equal(esCorreoUtm('luis@ut-morelia.edu.mx.evil.com'), false);
});

test('registro de pasajero válido', () => assert.equal(validarRegistro(base), null));

test('rechaza matrícula inválida y términos sin aceptar', () => {
  assert.match(validarRegistro({ ...base, matricula: '12' })!, /matrícula/i);
  assert.match(validarRegistro({ ...base, aceptaTerminos: false })!, /términos/i);
});

test('conductor requiere teléfono, vehículo y asientos 1–6', () => {
  const c: DatosRegistro = { ...base, rol: 'conductor', telefono: '4431234567', marcaModelo: 'Nissan Versa' };
  assert.equal(validarRegistro(c), null);
  assert.match(validarRegistro({ ...c, telefono: '123' })!, /teléfono/i);
  assert.match(validarRegistro({ ...c, marcaModelo: '' })!, /vehículo/i);
  assert.match(validarRegistro({ ...c, asientos: '7' })!, /asientos/i);
});

test('código de un solo uso de 6 a 8 dígitos', () => {
  assert.equal(esCodigoValido('123456'), true);
  assert.equal(esCodigoValido('12345'), false);
  assert.equal(esCodigoValido('12a456'), false);
});
