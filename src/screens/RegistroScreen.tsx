import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Boton, Campo, Selector } from '../components/ui';
import { Pantalla } from '../components/Pantalla';
import { PasoCodigo } from '../components/PasoCodigo';
import { useAuth } from '../context/AuthContext';
import { DatosRegistro, Rol, validarRegistro } from '../lib/validacion';
import { colores } from '../theme';

const vacio: DatosRegistro = {
  rol: 'pasajero', nombre: '', matricula: '', correo: '',
  telefono: '', marcaModelo: '', asientos: '3', aceptaTerminos: false,
};

export function RegistroScreen({ onVolver }: { onVolver: () => void }) {
  const { pedirCodigo } = useAuth();
  const [d, setD] = useState<DatosRegistro>(vacio);
  const [error, setError] = useState<string | null>(null);
  const [paso, setPaso] = useState<'datos' | 'codigo'>('datos');
  const [cargando, setCargando] = useState(false);
  const set = <K extends keyof DatosRegistro>(k: K, v: DatosRegistro[K]) => setD((p) => ({ ...p, [k]: v }));
  const esConductor = d.rol === 'conductor';

  const enviar = async () => {
    setError(null);
    const invalido = validarRegistro(d);
    if (invalido) { setError(invalido); return; }
    setCargando(true);
    const r = await pedirCodigo(d.correo, d);
    setCargando(false);
    if (r.error) { setError(r.error); return; }
    setPaso('codigo');
  };

  if (paso === 'codigo') {
    return <PasoCodigo correo={d.correo} onReenviar={async () => (await pedirCodigo(d.correo, d)).error}
      onCambiarCorreo={() => setPaso('datos')} />;
  }

  return (
    <Pantalla>
      <Pressable onPress={onVolver} accessibilityRole="button" accessibilityLabel="Volver">
        <Text style={s.volver}>← Volver</Text>
      </Pressable>
      <Selector<Rol> valor={d.rol} onCambio={(v) => set('rol', v)}
        opciones={[{ valor: 'pasajero', texto: 'Pasajero' }, { valor: 'conductor', texto: 'Conductor' }]} />
      <Text style={s.titulo}>{esConductor ? 'Conduce y comparte gastos' : 'Crea tu cuenta'}</Text>
      <Text style={s.sub}>{esConductor ? 'Solo pedimos los datos mínimos de tu vehículo.' : 'Viaja con compañeros de la UTM.'}</Text>
      <Campo etiqueta="Nombre" placeholder="Tu nombre" value={d.nombre} onChangeText={(v) => set('nombre', v)} />
      <Campo etiqueta="Matrícula" placeholder="Ej. 0000000" value={d.matricula} onChangeText={(v) => set('matricula', v)} autoCapitalize="characters" />
      <Campo etiqueta="Correo institucional" placeholder="matricula@ut-morelia.edu.mx" value={d.correo}
        onChangeText={(v) => set('correo', v)} autoCapitalize="none" keyboardType="email-address" />
      {esConductor && (
        <>
          <Campo etiqueta="Teléfono (para WhatsApp)" placeholder="10 dígitos" value={d.telefono} onChangeText={(v) => set('telefono', v)} keyboardType="phone-pad" />
          <Campo etiqueta="Vehículo (marca y modelo)" placeholder="Ej. Nissan Versa" value={d.marcaModelo} onChangeText={(v) => set('marcaModelo', v)} />
          <Campo etiqueta="Asientos disponibles" placeholder="1 a 6" value={d.asientos} onChangeText={(v) => set('asientos', v)} keyboardType="number-pad" />
        </>
      )}
      <View style={s.fila}>
        <Switch value={d.aceptaTerminos} onValueChange={(v) => set('aceptaTerminos', v)} trackColor={{ true: colores.ambar }} />
        <Text style={s.terminos}>Acepto los términos y el aviso de privacidad</Text>
      </View>
      {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
      <Boton texto={esConductor ? 'Registrarme como conductor' : 'Registrarme como pasajero'} onPress={enviar} cargando={cargando} />
    </Pantalla>
  );
}

const s = StyleSheet.create({
  volver: { fontSize: 15, fontWeight: '600', color: colores.navy },
  titulo: { fontSize: 28, fontWeight: '700', color: colores.navy },
  sub: { fontSize: 14, color: colores.gris },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  terminos: { flex: 1, fontSize: 13, color: colores.gris },
  error: { color: colores.error, fontSize: 13 },
});
