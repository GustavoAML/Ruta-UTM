import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colores } from '../theme';

export function Campo({ etiqueta, ...props }: { etiqueta: string } & TextInputProps) {
  return (
    <View style={s.campo}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <TextInput style={s.input} placeholderTextColor={colores.placeholder} accessibilityLabel={etiqueta} {...props} />
    </View>
  );
}

export function Boton({ texto, onPress, variante = 'primario', cargando = false }: {
  texto: string; onPress: () => void; variante?: 'primario' | 'secundario'; cargando?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={cargando}
      onPress={onPress}
      style={[s.boton, variante === 'primario' ? s.primario : s.secundario, cargando && { opacity: 0.6 }]}
    >
      <Text style={[s.botonTexto, variante === 'secundario' && { color: colores.navy }]}>
        {cargando ? 'Un momento…' : texto}
      </Text>
    </Pressable>
  );
}

export function Selector<T extends string>({ opciones, valor, onCambio }: {
  opciones: { valor: T; texto: string }[]; valor: T; onCambio: (v: T) => void;
}) {
  return (
    <View style={s.selector}>
      {opciones.map((o) => (
        <Pressable key={o.valor} accessibilityRole="button" onPress={() => onCambio(o.valor)}
          style={[s.opcion, o.valor === valor && s.opcionActiva]}>
          <Text style={s.opcionTexto}>{o.texto}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  campo: { gap: 6 },
  etiqueta: { fontSize: 13, fontWeight: '600', color: colores.navy },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: colores.borde, backgroundColor: colores.blanco, paddingHorizontal: 14, fontSize: 15, color: colores.navy },
  boton: { height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  primario: { backgroundColor: colores.ambar },
  secundario: { borderWidth: 1.5, borderColor: colores.navy },
  botonTexto: { fontSize: 16, fontWeight: '600', color: colores.navy },
  selector: { flexDirection: 'row', backgroundColor: colores.suave, borderRadius: 12, padding: 4 },
  opcion: { flex: 1, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  opcionActiva: { backgroundColor: colores.blanco },
  opcionTexto: { fontSize: 14, fontWeight: '600', color: colores.navy },
});
