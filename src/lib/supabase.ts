import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

// Solo se usa la clave anónima pública; la seguridad real vive en las reglas RLS del esquema SQL.
export const configurado = Boolean(url && anonKey);

// Valores de relleno para que la app abra y muestre un aviso claro si falta el archivo .env
export const supabase = createClient(url || 'http://localhost', anonKey || 'sin-configurar', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
