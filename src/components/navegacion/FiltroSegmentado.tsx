import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';

export type OpcionFiltro<T extends string> = {
  valor: T;
  etiqueta: string;
};

type Propiedades<T extends string> = {
  opciones: OpcionFiltro<T>[];
  valor: T;
  alCambiar: (valor: T) => void;
};

export function FiltroSegmentado<T extends string>({
  opciones,
  valor,
  alCambiar,
}: Propiedades<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.contenedor}
      accessibilityRole="tablist">
      {opciones.map((opcion) => {
        const activa = opcion.valor === valor;
        return (
          <Pressable
            key={opcion.valor}
            testID={`filtro-${opcion.valor}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            onPress={() => alCambiar(opcion.valor)}
            style={[styles.opcion, activa && styles.opcionActiva]}>
            <Text style={[styles.texto, activa && styles.textoActivo]}>{opcion.etiqueta}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    gap: Espacios.sm,
    paddingBottom: Espacios.lg,
  },
  opcion: {
    paddingHorizontal: Espacios.lg,
    paddingVertical: Espacios.sm,
    borderRadius: Radios.circulo,
    borderWidth: 1,
    borderColor: Colores.borde,
    backgroundColor: Colores.blanco,
  },
  opcionActiva: {
    backgroundColor: Colores.primario,
    borderColor: Colores.primario,
  },
  texto: {
    color: Colores.textoSecundario,
    fontSize: Tipografia.etiqueta,
    fontWeight: '700',
  },
  textoActivo: {
    color: Colores.blanco,
  },
});
