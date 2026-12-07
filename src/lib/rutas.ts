export type Dia = 'hoy' | 'manana';
export type Sentido = 'hacia_utm' | 'desde_utm';
export const UTM = 'UTM Campus Morelia';

/** La zona es el extremo que no es la UTM; el sentido decide cuál es origen y cuál destino. */
export function extremos(sentido: Sentido, zona: string) {
  const z = zona.trim();
  return sentido === 'hacia_utm' ? { origen: z, destino: UTM } : { origen: UTM, destino: z };
}

export interface DatosRuta {
  sentido: Sentido;
  zona: string;
  dia: Dia;
  hora: string;        // "7:10" o "07:10" (24 h)
  lugares: string;
  cooperacion: string; // MXN, voluntaria
}

export type ResultadoRuta =
  | { ok: true; salida: Date; lugares: number; cooperacion: number; origen: string; destino: string; zona: string }
  | { ok: false; error: string };

const HORA = /^(\d{1,2}):([0-5]\d)$/;

export function construirSalida(dia: Dia, hora: string, ahora: Date = new Date()): Date | null {
  const m = HORA.exec(hora.trim());
  if (!m) return null;
  const h = Number(m[1]);
  if (h > 23) return null;
  const f = new Date(ahora);
  if (dia === 'manana') f.setDate(f.getDate() + 1);
  f.setHours(h, Number(m[2]), 0, 0);
  return f;
}

/** Mismos límites que el esquema SQL: 1–6 lugares, cooperación de 0 a 50 MXN. */
export function validarRuta(d: DatosRuta, asientosMax: number, ahora: Date = new Date()): ResultadoRuta {
  if (d.zona.trim().length < 2) return { ok: false, error: 'Escribe el punto de salida o la zona de tu ruta.' };
  const salida = construirSalida(d.dia, d.hora, ahora);
  if (!salida) return { ok: false, error: 'Escribe la hora en formato 24 h, por ejemplo 7:10 o 13:30.' };
  if (salida.getTime() <= ahora.getTime()) return { ok: false, error: 'La hora de salida ya pasó.' };
  const lugares = Number(d.lugares);
  if (!Number.isInteger(lugares) || lugares < 1) return { ok: false, error: 'Indica cuántos lugares ofreces.' };
  if (lugares > asientosMax) return { ok: false, error: `Tu vehículo tiene ${asientosMax} asientos disponibles como máximo.` };
  const cooperacion = Number(d.cooperacion.replace(',', '.'));
  if (!Number.isFinite(cooperacion) || cooperacion < 0 || cooperacion > 50)
    return { ok: false, error: 'La cooperación sugerida debe estar entre $0 y $50 MXN.' };
  return { ok: true, salida, lugares, cooperacion: Math.round(cooperacion * 100) / 100, zona: d.zona.trim(), ...extremos(d.sentido, d.zona) };
}

export type DiaFiltro = 'hoy' | 'manana' | 'todos';

/** Rango [desde, hasta) en ISO para filtrar el catálogo. `hasta` es null si no hay tope. */
export function rangoDia(dia: DiaFiltro, ahora: Date = new Date()): [string, string | null] {
  if (dia === 'todos') return [ahora.toISOString(), null];
  const inicio = new Date(ahora); inicio.setHours(0, 0, 0, 0);
  if (dia === 'manana') inicio.setDate(inicio.getDate() + 1);
  const fin = new Date(inicio); fin.setDate(fin.getDate() + 1);
  const desde = dia === 'hoy' ? ahora : inicio;   // hoy: solo lo que aún no sale
  return [desde.toISOString(), fin.toISOString()];
}
