export type Rol = 'pasajero' | 'conductor';

export interface DatosRegistro {
  rol: Rol;
  nombre: string;
  matricula: string;
  correo: string;
  telefono: string;
  marcaModelo: string;
  asientos: string;
  aceptaTerminos: boolean;
}

const CORREO_UTM = /^[^@\s]+@ut-morelia\.edu\.mx$/i;
const MATRICULA = /^[A-Za-z0-9]{5,12}$/;
const TELEFONO = /^[0-9]{10}$/;

export const esCorreoUtm = (c: string) => CORREO_UTM.test(c.trim());

/** Devuelve un mensaje de error o null si todo es válido. Se repite en el servidor (SQL). */
export function validarRegistro(d: DatosRegistro): string | null {
  if (d.nombre.trim().length < 2) return 'Escribe tu nombre.';
  if (!MATRICULA.test(d.matricula.trim())) return 'La matrícula debe tener de 5 a 12 letras o números.';
  if (!esCorreoUtm(d.correo)) return 'Usa tu correo institucional @ut-morelia.edu.mx.';
  if (d.rol === 'conductor') {
    if (!TELEFONO.test(d.telefono.trim())) return 'Escribe tu teléfono de 10 dígitos (se usa para WhatsApp).';
    if (d.marcaModelo.trim().length < 2) return 'Escribe la marca y modelo de tu vehículo.';
    const n = Number(d.asientos);
    if (!Number.isInteger(n) || n < 1 || n > 6) return 'Los asientos disponibles deben ser de 1 a 6.';
  }
  if (!d.aceptaTerminos) return 'Debes aceptar los términos y el aviso de privacidad.';
  return null;
}

const CODIGO = /^[0-9]{6,8}$/;
export const esCodigoValido = (c: string) => CODIGO.test(c.trim());
