import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { DatosRegistro, Rol, esCodigoValido, esCorreoUtm } from '../lib/validacion';

interface Perfil { nombre: string; rol: Rol }
type Resultado = { error: string | null };

interface AuthValor {
  session: Session | null;
  perfil: Perfil | null;
  cargando: boolean;
  /** Envía un código de un solo uso al correo institucional. Con `registro` crea la cuenta. */
  pedirCodigo: (correo: string, registro?: DatosRegistro) => Promise<Resultado>;
  verificarCodigo: (correo: string, codigo: string) => Promise<Resultado>;
  cerrarSesion: () => Promise<void>;
}

const AuthContext = createContext<AuthValor | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCargando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => setSession(nueva));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setPerfil(null); return; }
    supabase.from('usuarios').select('nombre, rol').eq('id', session.user.id).single()
      .then(({ data }) => setPerfil(data as Perfil | null));
  }, [session]);

  const pedirCodigo = useCallback(async (correo: string, registro?: DatosRegistro): Promise<Resultado> => {
    if (!esCorreoUtm(correo)) return { error: 'Usa tu correo institucional @ut-morelia.edu.mx.' };
    const email = correo.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: registro
        ? {
            shouldCreateUser: true,
            data: {
              nombre: registro.nombre.trim(),
              matricula: registro.matricula.trim(),
              rol: registro.rol,
              telefono: registro.telefono.trim(),
              ...(registro.rol === 'conductor'
                ? { marca_modelo: registro.marcaModelo.trim(), asientos: registro.asientos }
                : {}),
            },
          }
        : { shouldCreateUser: false },
    });
    if (!error) return { error: null };
    const m = error.message.toLowerCase();
    if (m.includes('rate limit') || m.includes('seconds') || error.status === 429)
      return { error: 'Espera un momento antes de pedir otro código.' };
    // Inicio de sesión: no revelamos si el correo está registrado o no.
    if (!registro && (m.includes('signups not allowed') || m.includes('not allowed for otp'))) return { error: null };
    if (registro && m.includes('database error'))
      return { error: 'No se pudo crear la cuenta. Revisa tu correo institucional y que tu matrícula no esté ya registrada.' };
    return { error: `No se pudo enviar el código. Intenta de nuevo.${__DEV__ ? ` [${error.message}]` : ''}` };
  }, []);

  const verificarCodigo = useCallback(async (correo: string, codigo: string): Promise<Resultado> => {
    if (!esCodigoValido(codigo)) return { error: 'Escribe el código numérico que llegó a tu correo.' };
    const { error } = await supabase.auth.verifyOtp({
      email: correo.trim().toLowerCase(), token: codigo.trim(), type: 'email',
    });
    return { error: error ? 'Código incorrecto o vencido.' : null };
  }, []);

  const cerrarSesion = useCallback(async () => { await supabase.auth.signOut(); }, []);

  const valor = useMemo(
    () => ({ session, perfil, cargando, pedirCodigo, verificarCodigo, cerrarSesion }),
    [session, perfil, cargando, pedirCodigo, verificarCodigo, cerrarSesion],
  );
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValor {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
