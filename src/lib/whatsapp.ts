import { Linking } from 'react-native';
import { supabase } from './supabase';

/** Teléfono de 10 dígitos (México) -> enlace de WhatsApp con mensaje inicial. */
export function urlWhatsApp(telefono10: string, mensaje: string): string {
  return `https://wa.me/52${telefono10}?text=${encodeURIComponent(mensaje)}`;
}

/** El servidor solo entrega el teléfono si tienes una reserva activa en esa ruta. */
export async function abrirWhatsApp(rutaId: string, mensaje: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('contacto_whatsapp', { p_ruta: rutaId });
  if (error) return 'No se pudo obtener el contacto del conductor.';
  if (!data || !/^[0-9]{10}$/.test(String(data))) return 'El conductor no tiene un teléfono registrado.';
  try { await Linking.openURL(urlWhatsApp(String(data), mensaje)); return null; }
  catch { return 'No se pudo abrir WhatsApp en este dispositivo.'; }
}
