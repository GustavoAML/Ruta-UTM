import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton, Campo } from '../components/ui';
import { Pantalla } from '../components/Pantalla';
import { PasoCodigo } from '../components/PasoCodigo';
import { useAuth } from '../context/AuthContext';
import { colores } from '../theme';

export function LoginScreen({ onRegistro }: { onRegistro: () => void }) {
  const { pedirCodigo } = useAuth();
  const [correo, setCorreo] = useState('');
  const [paso, setPaso] = useState<'correo' | 'codigo'>('correo');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const enviar = async () => {
    setError(null); setCargando(true);
    const r = await pedirCodigo(correo);
    setCargando(false);
    if (r.error) setError(r.error); else setPaso('codigo');
  };

  if (paso === 'codigo') {
    return <PasoCodigo correo={correo} onReenviar={async () => (await pedirCodigo(correo)).error}
      onCambiarCorreo={() => setPaso('correo')} />;
  }

  return (
    <Pantalla>
      <Text style={s.titulo}>Bienvenido a En Ruta UTM</Text>
      <Text style={s.sub}>Comparte viaje con tu comunidad de la Universidad Tecnológica de Morelia. Sin contraseñas: te enviamos un código a tu correo institucional.</Text>
      <Campo etiqueta="Correo institucional" placeholder="matricula@ut-morelia.edu.mx" value={correo}
        onChangeText={setCorreo} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
      <Boton texto="Enviarme un código" onPress={enviar} cargando={cargando} />
      <Boton texto="Crear cuenta" variante="secundario" onPress={onRegistro} />
      <View style={{ flex: 1 }} />
      <Text style={s.nota}>Solo para la comunidad UTM con correo institucional.</Text>
    </Pantalla>
  );
}

const s = StyleSheet.create({
  titulo: { fontSize: 28, fontWeight: '700', color: colores.navy, marginTop: 32 },
  sub: { fontSize: 14, color: colores.gris, lineHeight: 20 },
  error: { color: colores.error, fontSize: 13 },
  nota: { fontSize: 12, color: colores.gris, textAlign: 'center' },
});
