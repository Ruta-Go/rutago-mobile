import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';

import type { Pestana } from '@/constants/navegacion';
import { Colores, Tipografia } from '@/constants/tema';

export function PestanasRol({ pestanas }: { pestanas: Pestana[] }) {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colores.primario,
        tabBarInactiveTintColor: Colores.textoSecundario,
        tabBarLabelStyle: { fontSize: Tipografia.ayuda, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: Colores.blanco,
          borderTopColor: Colores.bordeSuave,
        },
      }}>
      {pestanas.map((pestana) => (
        <Tabs.Screen
          key={pestana.nombre}
          name={pestana.nombre}
          options={{
            title: pestana.titulo,
            tabBarButtonTestID: `tab-${pestana.nombre}`,
            tabBarIcon: ({ focused, size }) => (
              <MaterialCommunityIcons
                name={pestana.icono}
                size={size}
                color={focused ? Colores.primario : Colores.textoSecundario}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
