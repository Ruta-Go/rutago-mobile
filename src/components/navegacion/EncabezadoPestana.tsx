import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';

type Propiedades = {
  titulo: string;
  subtitulo?: string;
};

export function EncabezadoPestana({ titulo, subtitulo }: Propiedades) {
  return (
    <View style={styles.contenedor}>
      <View style={styles.textos}>
        <Text style={styles.titulo} accessibilityRole="header">
          {titulo}
        </Text>
        {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
      </View>
      <Pressable
        testID="boton-avisos"
        accessibilityRole="button"
        accessibilityLabel="Ver notificaciones"
        hitSlop={8}
        onPress={() => router.push('/notificaciones')}
        style={({ pressed }) => [styles.avisos, pressed && styles.presionado]}>
        <MaterialCommunityIcons name="bell-outline" size={22} color={Colores.primario} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espacios.md,
    marginBottom: Espacios.lg,
  },
  textos: {
    flex: 1,
  },
  titulo: {
    color: Colores.texto,
    fontSize: Tipografia.titulo + 4,
    fontWeight: '800',
  },
  subtitulo: {
    color: Colores.textoSecundario,
    fontSize: Tipografia.etiqueta,
    marginTop: 2,
  },
  avisos: {
    width: 42,
    height: 42,
    borderRadius: Radios.circulo,
    backgroundColor: Colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: {
    opacity: 0.75,
  },
});
