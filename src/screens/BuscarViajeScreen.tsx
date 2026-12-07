import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton, Campo, Selector } from '../components/ui';
import { Pantalla } from '../components/Pantalla';
import { supabase } from '../lib/supabase';
import { DiaFiltro, Sentido, rangoDia } from '../lib/rutas';
import { abrirWhatsApp } from '../lib/whatsapp';
import { colores } from '../theme';

interface Viaje {
  id: string; origen: string; destino: string; salida: string;
  lugares_disponibles: number; cooperacion_sugerida: number;
  conductor: string; vehiculo: string | null; sentido: Sentido; zona: string; llena: boolean;
}
interface Punto { id: number; nombre: string }
type Paso = 'lista' | 'puntos' | 'listo';

const hora = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const dinero = (n: number) => `$${Number(n).toFixed(0)} MXN`;

function mensajeError(msg: string): string {
  if (msg.includes('reservas_unica_activa')) return 'Ya apartaste lugar en esta ruta.';
  if (msg.includes('Sin lugares')) return 'Esta ruta ya no tiene lugares disponibles.';
  if (msg.includes('Ruta no disponible')) return 'Esta ruta ya no está disponible.';
  if (msg.includes('tu propia ruta')) return 'No puedes apartar lugar en tu propia ruta.';
  return 'No se pudo apartar el lugar. Intenta de nuevo.';
}

export function BuscarViajeScreen({ onSalir }: { onSalir: () => void }) {
  const [paso, setPaso] = useState<Paso>('lista');
  const [dia, setDia] = useState<DiaFiltro>('hoy');
  const [sentido, setSentido] = useState<Sentido | 'todos'>('todos');
  const [zonaTxt, setZonaTxt] = useState('');
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [sel, setSel] = useState<Viaje | null>(null);
  const [puntos, setPuntos] = useState<Punto[]>([]);
  const [punto, setPunto] = useState<Punto | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buscar = useCallback(async () => {
    setCargando(true); setError(null);
    const [desde, hasta] = rangoDia(dia);
    let q = supabase.from('rutas_catalogo').select('*').gte('salida', desde).order('salida');
    if (hasta) q = q.lt('salida', hasta);
    if (sentido !== 'todos') q = q.eq('sentido', sentido);
    const t = zonaTxt.replace(/[%_,()]/g, '').trim();
    if (t) q = q.ilike('zona', `%${t}%`);
    const { data, error: e } = await q;
    setCargando(false);
    if (e) { setError('No se pudieron cargar los viajes.'); return; }
    setViajes((data as Viaje[]) ?? []);
    setSel((s) => (s && (data as Viaje[]).some((v) => v.id === s.id) ? s : null));
  }, [dia, sentido, zonaTxt]);

  useEffect(() => { buscar(); }, [dia, sentido]);   // la zona se aplica con el botón "Buscar"

  const irAPuntos = async () => {
    const { data } = await supabase.from('puntos_abordaje').select('id, nombre').order('id');
    setPuntos((data as Punto[]) ?? []);
    setPunto(null); setError(null); setPaso('puntos');
  };

  const confirmar = async () => {
    if (!sel || !punto) return;
    setCargando(true); setError(null);
    const { error: e } = await supabase.rpc('apartar_lugar', { p_ruta: sel.id, p_punto: punto.id });
    setCargando(false);
    if (e) { setError(mensajeError(e.message)); return; }
    setPaso('listo');
  };

  const whatsapp = async () => {
    if (!sel) return;
    const e = await abrirWhatsApp(sel.id, `Hola ${sel.conductor}, aparté lugar en tu ruta a la UTM (${hora(sel.salida)}). Mi punto de abordaje es: ${punto?.nombre ?? ''}.`);
    if (e) setError(e);
  };

  if (paso === 'listo' && sel && punto) {
    return (
      <Pantalla>
        <Text style={s.titulo}>¡Lugar apartado!</Text>
        <Text style={s.sub}>Coordina el punto de encuentro con tu conductor.</Text>
        <View style={s.tarjeta}>
          <Fila k="Conductor" v={sel.conductor} />
          <Fila k="Vehículo" v={sel.vehiculo ?? '—'} />
          <Fila k="Salida" v={hora(sel.salida)} />
          <Fila k="Abordaje" v={punto.nombre} />
          <Fila k="Destino" v={sel.destino} />
        </View>
        <View style={[s.tarjeta, { borderColor: colores.ambar, borderWidth: 2 }]}>
          <Text style={s.ruta}>Cooperación sugerida: {dinero(sel.cooperacion_sugerida)}</Text>
          <Text style={s.sub}>Es voluntaria y se entrega en efectivo, directo al conductor. La app no procesa pagos.</Text>
        </View>
        {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
        <View style={{ flex: 1 }} />
        <Boton texto="Contactar por WhatsApp" variante="secundario" onPress={whatsapp} />
        <Boton texto="Volver al inicio" onPress={onSalir} />
      </Pantalla>
    );
  }

  if (paso === 'puntos' && sel) {
    return (
      <Pantalla>
        <Pressable onPress={() => setPaso('lista')} accessibilityRole="button" accessibilityLabel="Volver">
          <Text style={s.volver}>← Volver</Text>
        </Pressable>
        <Text style={s.titulo}>Elige tu punto de abordaje</Text>
        <Text style={s.sub}>Puntos fijos sobre la ruta de {sel.conductor}.</Text>
        {puntos.map((p) => (
          <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: punto?.id === p.id }}
            onPress={() => setPunto(p)} style={[s.tarjeta, punto?.id === p.id && s.seleccion]}>
            <Text style={s.ruta}>{p.nombre}</Text>
          </Pressable>
        ))}
        {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
        <View style={{ flex: 1 }} />
        <Boton texto="Confirmar punto de abordaje" onPress={confirmar} cargando={cargando} />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Pressable onPress={onSalir} accessibilityRole="button" accessibilityLabel="Volver">
        <Text style={s.volver}>← Volver</Text>
      </Pressable>
      <Text style={s.titulo}>Buscar viaje</Text>
      <Selector<DiaFiltro> valor={dia} onCambio={setDia}
        opciones={[{ valor: 'hoy', texto: 'Hoy' }, { valor: 'manana', texto: 'Mañana' }, { valor: 'todos', texto: 'Todos' }]} />
      <Selector<Sentido | 'todos'> valor={sentido} onCambio={setSentido}
        opciones={[{ valor: 'todos', texto: 'Ambos' }, { valor: 'hacia_utm', texto: 'Hacia UTM' }, { valor: 'desde_utm', texto: 'Desde UTM' }]} />
      <Campo etiqueta="Punto de salida o zona" placeholder="Ej. Centro" value={zonaTxt} onChangeText={setZonaTxt} returnKeyType="search" onSubmitEditing={buscar} />
      <Boton texto="Buscar" variante="secundario" onPress={buscar} cargando={cargando} />
      <Text style={s.ruta}>{viajes.length} {viajes.length === 1 ? 'viaje disponible' : 'viajes disponibles'}</Text>
      {viajes.map((v) => (
        <Pressable key={v.id} accessibilityRole="radio" accessibilityState={{ selected: sel?.id === v.id }}
          onPress={() => !v.llena && setSel(v)} disabled={v.llena} style={[s.tarjeta, sel?.id === v.id && s.seleccion, v.llena && { opacity: 0.55 }]}>
          <View style={s.filaEntre}>
            <Text style={[s.ruta, { flex: 1 }]}>{v.conductor}</Text>
            <Text style={s.precio}>{dinero(v.cooperacion_sugerida)}</Text>
          </View>
          <Text style={s.sub}>{v.origen} → {v.destino}</Text>
          <View style={s.filaEntre}>
            <Text style={s.sub}>{hora(v.salida)}{v.vehiculo ? ` · ${v.vehiculo}` : ''}</Text>
            <Text style={[s.sub, v.llena && { fontWeight: '700', color: colores.error }]}>{v.llena ? 'Llena' : `${v.lugares_disponibles} ${v.lugares_disponibles === 1 ? 'lugar' : 'lugares'}`}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={s.nota}>La cooperación es voluntaria y en efectivo. La app no procesa pagos.</Text>
      {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
      <View style={{ flex: 1 }} />
      {sel && <Boton texto="Apartar lugar" onPress={irAPuntos} />}
      {!sel && viajes.length > 0 && <Text style={s.nota}>Selecciona un viaje para continuar.</Text>}
    </Pantalla>
  );
}

function Fila({ k, v }: { k: string; v: string }) {
  return (
    <View style={s.filaEntre}>
      <Text style={s.sub}>{k}</Text>
      <Text style={s.valor}>{v}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  volver: { fontSize: 15, fontWeight: '600', color: colores.navy },
  titulo: { fontSize: 28, fontWeight: '700', color: colores.navy },
  sub: { fontSize: 13, color: colores.gris },
  nota: { fontSize: 12, color: colores.gris },
  ruta: { fontSize: 15, fontWeight: '600', color: colores.navy },
  precio: { fontSize: 18, fontWeight: '700', color: colores.navy },
  valor: { fontSize: 14, fontWeight: '600', color: colores.navy, flexShrink: 1, textAlign: 'right' },
  error: { color: colores.error, fontSize: 13 },
  tarjeta: { backgroundColor: colores.blanco, borderRadius: 16, padding: 14, gap: 6, borderWidth: 1, borderColor: colores.suave },
  seleccion: { borderColor: colores.ambar, borderWidth: 2 },
  filaEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
