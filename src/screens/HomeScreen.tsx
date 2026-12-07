import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Boton } from '../components/ui';
import { Pantalla } from '../components/Pantalla';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { abrirWhatsApp } from '../lib/whatsapp';
import { colores } from '../theme';

interface MiRuta {
  id: string; origen: string; destino: string; salida: string;
  lugares_disponibles: number; lugares_totales: number;
}
interface MiReserva {
  id: string; ruta_id: string;
  rutas: { origen: string; destino: string; salida: string } | null;
  puntos_abordaje: { nombre: string } | null;
}

const hora = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function HomeScreen({ onPublicar, onBuscar }: { onPublicar: () => void; onBuscar: () => void }) {
  const { perfil, session, cerrarSesion } = useAuth();
  const esConductor = perfil?.rol === 'conductor';
  const [rutas, setRutas] = useState<MiRuta[]>([]);
  const [reservas, setReservas] = useState<MiReserva[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!session || !perfil) return;
    if (esConductor) {
      const { data } = await supabase.from('rutas')
        .select('id, origen, destino, salida, lugares_disponibles, lugares_totales')
        .eq('conductor_id', session.user.id).eq('estado', 'abierta')
        .gt('salida', new Date().toISOString()).order('salida');
      setRutas((data as MiRuta[] | null) ?? []);
    } else {
      const { data } = await supabase.from('reservas')
        .select('id, ruta_id, rutas(origen, destino, salida), puntos_abordaje(nombre)')
        .eq('pasajero_id', session.user.id).eq('estado', 'activa');
      const lista = ((data as unknown as MiReserva[] | null) ?? []).filter((r) => r.rutas && new Date(r.rutas.salida) > new Date());
      setReservas(lista);
    }
  }, [session, perfil, esConductor]);

  useEffect(() => { cargar(); }, [cargar]);

  const cancelarRuta = (r: MiRuta) =>
    Alert.alert('Cancelar ruta', `¿Cancelar la ruta de ${r.origen}?`, [
      { text: 'No', style: 'cancel' },
      { text: 'Sí, cancelar', style: 'destructive', onPress: async () => {
        await supabase.from('rutas').update({ estado: 'cancelada' }).eq('id', r.id);
        cargar();
      } },
    ]);

  const cancelarReserva = (r: MiReserva) =>
    Alert.alert('Cancelar reserva', '¿Quieres liberar tu lugar?', [
      { text: 'No', style: 'cancel' },
      { text: 'Sí, cancelar', style: 'destructive', onPress: async () => {
        await supabase.rpc('cancelar_reserva', { p_reserva: r.id });
        cargar();
      } },
    ]);

  const reiniciarDemo = () =>
    Alert.alert('Datos de demostración', 'Se restauran las 5 rutas de ejemplo y se borran las reservas sobre ellas. Tus rutas y reservas reales no se tocan.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Reiniciar', onPress: async () => {
        const { error } = await supabase.rpc('reiniciar_demo');
        setAviso(error ? 'No se pudieron reiniciar los datos de demostración.' : 'Datos de demostración restaurados.');
        cargar();
      } },
    ]);

  const contactar = async (r: MiReserva) => {
    setAviso(await abrirWhatsApp(r.ruta_id, 'Hola, tengo lugar apartado en tu ruta a la UTM.'));
  };

  return (
    <Pantalla>
      <Text style={s.titulo}>Hola{perfil ? `, ${perfil.nombre}` : ''}</Text>
      {esConductor ? (
        <>
          <Boton texto="Publicar ruta" onPress={onPublicar} />
          <Text style={s.seccion}>Mis rutas publicadas</Text>
          {rutas.length === 0 && <Text style={s.sub}>Aún no tienes rutas abiertas.</Text>}
          {rutas.map((r) => (
            <View key={r.id} style={s.tarjeta}>
              <Text style={s.ruta}>{r.origen} → {r.destino}</Text>
              <Text style={s.sub}>{hora(r.salida)} · {r.lugares_disponibles} de {r.lugares_totales} lugares libres</Text>
              <Boton texto="Cancelar ruta" variante="secundario" onPress={() => cancelarRuta(r)} />
            </View>
          ))}
        </>
      ) : (
        <>
          <Boton texto="Buscar viaje" onPress={onBuscar} />
          <Text style={s.seccion}>Mis reservas</Text>
          {reservas.length === 0 && <Text style={s.sub}>Aún no tienes lugares apartados.</Text>}
          {reservas.map((r) => r.rutas && (
            <View key={r.id} style={s.tarjeta}>
              <Text style={s.ruta}>{r.rutas.origen} → {r.rutas.destino}</Text>
              <Text style={s.sub}>{hora(r.rutas.salida)} · Abordaje: {r.puntos_abordaje?.nombre ?? '—'}</Text>
              <Boton texto="Contactar por WhatsApp" variante="secundario" onPress={() => contactar(r)} />
              <Boton texto="Cancelar reserva" variante="secundario" onPress={() => cancelarReserva(r)} />
            </View>
          ))}
          {aviso && <Text style={s.error} accessibilityRole="alert">{aviso}</Text>}
        </>
      )}
      {aviso && esConductor && <Text style={s.sub}>{aviso}</Text>}
      <View style={{ flex: 1 }} />
      <Boton texto="Reiniciar datos de demostración" variante="secundario" onPress={reiniciarDemo} />
      <Boton texto="Cerrar sesión" variante="secundario" onPress={cerrarSesion} />
    </Pantalla>
  );
}

const s = StyleSheet.create({
  titulo: { fontSize: 28, fontWeight: '700', color: colores.navy, marginTop: 32 },
  seccion: { fontSize: 16, fontWeight: '600', color: colores.navy, marginTop: 8 },
  sub: { fontSize: 14, color: colores.gris },
  ruta: { fontSize: 15, fontWeight: '600', color: colores.navy },
  error: { color: colores.error, fontSize: 13 },
  tarjeta: { backgroundColor: colores.blanco, borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: colores.suave },
});
