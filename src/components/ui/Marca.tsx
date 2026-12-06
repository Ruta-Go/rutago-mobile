import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colores, Espacios } from '@/constants/tema';

export type TamanoMarca = 'pequeno' | 'grande';

export type MarcaProps = {
  tamano?: TamanoMarca;
  /** Logo arriba y texto debajo, centrados. */
  vertical?: boolean;
  subtitulo?: string;
  style?: StyleProp<ViewStyle>;
};

const MEDIDAS: Record<TamanoMarca, { logo: number; texto: number }> = {
  pequeno: { logo: 32, texto: 20 },
  grande: { logo: 52, texto: 24 },
};

const LOGO_VERTICAL = 84;

export function Marca({ tamano = 'pequeno', vertical = false, subtitulo, style }: MarcaProps) {
  const medidas = MEDIDAS[tamano];
  const ladoLogo = vertical ? LOGO_VERTICAL : medidas.logo;

  return (
    <View
      style={[vertical ? styles.vertical : styles.horizontal, style]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={subtitulo ? `RutaGo, ${subtitulo}` : 'RutaGo'}>
      <Image
        source={require('../../../assets/images/rutago-logo.png')}
        style={{ width: ladoLogo, height: ladoLogo }}
        resizeMode="contain"
      />
      <View style={vertical && styles.textoVertical}>
        <Text style={[styles.marca, { fontSize: vertical ? 27 : medidas.texto }]}>
          Ruta<Text style={styles.go}>Go</Text>
        </Text>
        {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  horizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espacios.sm,
  },
  vertical: {
    alignItems: 'center',
    gap: Espacios.sm,
  },
  textoVertical: {
    alignItems: 'center',
  },
  marca: {
    color: Colores.primario,
    fontWeight: '900',
  },
  go: {
    color: Colores.secundarioPresionado,
  },
  subtitulo: {
    color: Colores.secundarioPresionado,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
