import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton, Campo, Selector } from '../components/ui';
import { Pantalla } from '../components/Pantalla';
import { supabase } from '../lib/supabase';
import { Dia, Sentido, validarRuta } from '../lib/rutas';
import { colores } from '../theme';

export function PublicarRutaScreen({ onTerminar }: { onTerminar: () => void }) {
  const [sentido, setSentido] = useState<Sentido>('hacia_utm');
  const [zona, setZona] = useState('');
  const [dia, setDia] = useState<Dia>('hoy');
  const [hora, setHora] = useState('');
  const [lugares, setLugares] = useState('');
  const [cooperacion, setCooperacion] = useState('12');
  const [asientosMax, setAsientosMax] = useState(6);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [publicada, setPublicada] = useState(false);

  // Los lugares ofrecidos no pueden superar los asientos del vehículo registrado.
  useEffect(() => {
    supabase.from('vehiculos').select('asientos').maybeSingle().then(({ data }) => {
      if (data?.asientos) { setAsientosMax(data.asientos); setLugares(String(data.asientos)); }
    });
  }, []);

  const publicar = async () => {
    setError(null);
    const r = validarRuta({ sentido, zona, dia, hora, lugares, cooperacion }, asientosMax);
    if (!r.ok) { setError(r.error); return; }
    setCargando(true);
    const { error: e } = await supabase.from('rutas').insert({
      origen: r.origen,
      destino: r.destino,
      sentido,
      zona: r.zona,
      salida: r.salida.toISOString(),
      lugares_totales: r.lugares,
      cooperacion_sugerida: r.cooperacion,
    });
    setCargando(false);
    if (e) { setError('No se pudo publicar la ruta. Intenta de nuevo.'); return; }
    setPublicada(true);
  };

  if (publicada) {
    return (
      <Pantalla>
        <Text style={s.titulo}>Ruta publicada</Text>
        <Text style={s.sub}>Los pasajeros de la UTM ya pueden ver tu ruta y apartar lugar. Coordinarán contigo por WhatsApp.</Text>
        <View style={{ flex: 1 }} />
        <Boton texto="Entendido" onPress={onTerminar} />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Pressable onPress={onTerminar} accessibilityRole="button" accessibilityLabel="Volver">
        <Text style={s.volver}>← Volver</Text>
      </Pressable>
      <Text style={s.titulo}>Publicar ruta</Text>
      <Text style={s.sub}>Los pasajeros UTM podrán ver tu ruta y apartar lugar.</Text>
      <Selector<Sentido> valor={sentido} onCambio={setSentido}
        opciones={[{ valor: 'hacia_utm', texto: 'Hacia la UTM' }, { valor: 'desde_utm', texto: 'Desde la UTM' }]} />
      <Campo etiqueta={sentido === 'hacia_utm' ? 'Punto de salida (zona)' : 'Zona de destino'} placeholder="Ej. Col. Centro" value={zona} onChangeText={setZona} />
      <Selector<Dia> valor={dia} onCambio={setDia}
        opciones={[{ valor: 'hoy', texto: 'Hoy' }, { valor: 'manana', texto: 'Mañana' }]} />
      <Campo etiqueta="Hora de salida (24 h)" placeholder="Ej. 7:10" value={hora} onChangeText={setHora} keyboardType="numbers-and-punctuation" />
      <Campo etiqueta={`Lugares disponibles (máx. ${asientosMax})`} value={lugares} onChangeText={setLugares} keyboardType="number-pad" />
      <Campo etiqueta="Cooperación sugerida (opcional, MXN)" value={cooperacion} onChangeText={setCooperacion} keyboardType="decimal-pad" />
      <Text style={s.nota}>La cooperación es voluntaria y se entrega en efectivo. La app no procesa pagos.</Text>
      {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
      <Boton texto="Publicar ruta" onPress={publicar} cargando={cargando} />
    </Pantalla>
  );
}

const s = StyleSheet.create({
  volver: { fontSize: 15, fontWeight: '600', color: colores.navy },
  titulo: { fontSize: 28, fontWeight: '700', color: colores.navy },
  sub: { fontSize: 14, color: colores.gris, lineHeight: 20 },
  nota: { fontSize: 12, color: colores.gris },
  error: { color: colores.error, fontSize: 13 },
});
