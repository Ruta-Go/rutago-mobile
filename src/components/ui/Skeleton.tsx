import { useEffect, useState } from 'react';
import {
  Animated,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Colores, Espacios, Radios } from '@/constants/tema';

export type SkeletonProps = {
  ancho?: number | `${number}%`;
  alto?: number;
  radio?: number;
  etiqueta?: string;
  estilo?: StyleProp<ViewStyle>;
};

/** Bloque de carga anunciado como ocupado, sin fingir datos reales. */
export function Skeleton({
  ancho = '100%',
  alto = 14,
  radio = Radios.pequeno,
  etiqueta = 'Cargando contenido',
  estilo,
}: SkeletonProps) {
  const [opacidad] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const pulso = Animated.loop(
      Animated.sequence([
        Animated.timing(opacidad, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(opacidad, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ]),
    );
    pulso.start();
    return () => pulso.stop();
  }, [opacidad]);

  return (
    <View
      testID="skeleton"
      accessible
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessibilityLabel={etiqueta}
      style={[
        styles.bloque,
        { width: ancho, height: alto, borderRadius: radio },
        estilo,
      ]}>
      <Animated.View
        style={[styles.relleno, { borderRadius: radio, opacity: opacidad }]}
      />
    </View>
  );
}

export type VarianteSkeleton = 'lista' | 'tarjeta' | 'detalle';

/** Anchos de cada línea según los "Esqueletos de carga" del Figma. */
const LINEAS: Record<VarianteSkeleton, `${number}%`[]> = {
  lista: ['80%', '65%'],
  tarjeta: ['70%', '45%', '85%', '45%'],
  detalle: ['75%', '50%', '90%', '60%', '90%'],
};

/** Tarjeta blanca con barras grises mientras llega el contenido real. */
export function SkeletonTarjeta({ variante = 'lista' }: { variante?: VarianteSkeleton }) {
  return (
    <View
      testID={`skeleton-${variante}`}
      style={[styles.tarjeta, variante === 'detalle' && styles.tarjetaDetalle]}>
      {LINEAS[variante].map((ancho, indice) => (
        <Skeleton
          key={indice}
          ancho={ancho}
          alto={indice === 0 ? 14 : 10}
          etiqueta={indice === 0 ? 'Cargando título' : 'Cargando detalle'}
        />
      ))}
    </View>
  );
}

/** Varias tarjetas de carga: útiles para listas sin datos previos. */
export function SkeletonLista({
  cantidad = 3,
  variante = 'lista',
}: {
  cantidad?: number;
  variante?: VarianteSkeleton;
}) {
  return (
    <View testID="skeleton-lista" style={styles.lista}>
      {Array.from({ length: cantidad }, (_, indice) => (
        <SkeletonTarjeta key={indice} variante={variante} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bloque: {
    overflow: 'hidden',
  },
  relleno: {
    flex: 1,
    backgroundColor: Colores.bordeSuave,
  },
  lista: {
    gap: Espacios.md,
  },
  tarjeta: {
    gap: Espacios.md,
    padding: Espacios.lg,
    borderRadius: Radios.grande,
    borderWidth: 1,
    borderColor: Colores.bordeSuave,
    backgroundColor: Colores.fondo,
  },
  tarjetaDetalle: {
    minHeight: 140,
  },
});