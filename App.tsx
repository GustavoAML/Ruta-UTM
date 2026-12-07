import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Text } from 'react-native';
import { configurado } from './src/lib/supabase';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { BuscarViajeScreen } from './src/screens/BuscarViajeScreen';
import { PublicarRutaScreen } from './src/screens/PublicarRutaScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegistroScreen } from './src/screens/RegistroScreen';
import { colores } from './src/theme';

function Raiz() {
  const { session, cargando } = useAuth();
  const [vista, setVista] = useState<'login' | 'registro'>('login');
  const [pantalla, setPantalla] = useState<'home' | 'publicar' | 'buscar'>('home');

  if (cargando) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo }}>
        <ActivityIndicator size="large" color={colores.navy} />
      </View>
    );
  }
  if (session) {
    const volver = () => setPantalla('home');
    if (pantalla === 'publicar') return <PublicarRutaScreen onTerminar={volver} />;
    if (pantalla === 'buscar') return <BuscarViajeScreen onSalir={volver} />;
    return <HomeScreen onPublicar={() => setPantalla('publicar')} onBuscar={() => setPantalla('buscar')} />;
  }
  return vista === 'registro'
    ? <RegistroScreen onVolver={() => setVista('login')} />
    : <LoginScreen onRegistro={() => setVista('registro')} />;
}

function ConfigFaltante() {
  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 12, backgroundColor: colores.fondo }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: colores.navy }}>Falta configurar Supabase</Text>
      <Text style={{ fontSize: 14, color: colores.gris, lineHeight: 20 }}>
        Copia .env.example como .env, pega la URL y la clave anónima de tu proyecto y reinicia con: npx expo start -c
      </Text>
    </View>
  );
}

export default function App() {
  if (!configurado) return <ConfigFaltante />;
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Raiz />
    </AuthProvider>
  );
}
