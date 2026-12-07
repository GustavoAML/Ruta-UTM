import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton, Campo } from './ui';
import { Pantalla } from './Pantalla';
import { useAuth } from '../context/AuthContext';
import { colores } from '../theme';

/** Segundo paso del acceso: el usuario escribe el código enviado a su correo institucional. */
export function PasoCodigo({ correo, onReenviar, onCambiarCorreo }: {
  correo: string;
  onReenviar: () => Promise<string | null>;
  onCambiarCorreo: () => void;
}) {
  const { verificarCodigo } = useAuth();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [espera, setEspera] = useState(60);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((e) => e - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const verificar = async () => {
    setError(null); setCargando(true);
    const r = await verificarCodigo(correo, codigo);
    setCargando(false);
    if (r.error) setError(r.error);   // si es correcto, la sesión se abre sola
  };

  const reenviar = async () => {
    setError(await onReenviar());
    setEspera(60);
  };

  return (
    <Pantalla>
      <Text style={s.titulo}>Revisa tu correo</Text>
      <Text style={s.sub}>Enviamos un código de un solo uso a {correo.trim().toLowerCase()}. Escríbelo para continuar.</Text>
      <Campo etiqueta="Código" placeholder="000000" value={codigo} onChangeText={setCodigo}
        keyboardType="number-pad" maxLength={8} autoComplete="one-time-code" />
      {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
      <Boton texto="Verificar código" onPress={verificar} cargando={cargando} />
      <Boton texto={espera > 0 ? `Reenviar código (${espera} s)` : 'Reenviar código'} variante="secundario"
        onPress={() => { if (espera <= 0) reenviar(); }} />
      <View style={{ flex: 1 }} />
      <Pressable onPress={onCambiarCorreo} accessibilityRole="button">
        <Text style={s.enlace}>Usar otro correo</Text>
      </Pressable>
    </Pantalla>
  );
}

const s = StyleSheet.create({
  titulo: { fontSize: 28, fontWeight: '700', color: colores.navy, marginTop: 32 },
  sub: { fontSize: 14, color: colores.gris, lineHeight: 20 },
  error: { color: colores.error, fontSize: 13 },
  enlace: { fontSize: 14, fontWeight: '600', color: colores.navy, textAlign: 'center' },
});
