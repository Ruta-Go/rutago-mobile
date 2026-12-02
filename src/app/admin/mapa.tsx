import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { MapaIntegrado, type PuntoMapa } from '@/components/mapa/MapaIntegrado';
import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import { useRealtime, type EventoTiempoReal } from '@/hooks/useRealtime';
import { listarRecurso, numero, objeto, texto } from '@/services/recursos';
import { textoDeError } from '@/utils/mensajes';

type VehiculoFlota = {
  id: number;
  placa: string;
  estado: string;
  latitud: number | null;
  longitud: number | null;
};

export default function MapaFlota() {
  const [vehiculos, setVehiculos] = useState<VehiculoFlota[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { items } = await listarRecurso('/vehiculos');
      setVehiculos(
        items
          .map((registro) => ({
            id: numero(registro, 'id') ?? 0,
            placa: texto(registro, 'placa'),
            estado: texto(objeto(registro, 'estado'), 'nombre'),
            latitud: numero(registro, 'latitud'),
            longitud: numero(registro, 'longitud'),
          }))
          .filter((vehiculo) => vehiculo.id > 0),
      );
      setError(null);
    } catch (err) {
      setError(textoDeError(err, 'No se pudo consultar la flota.'));
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(cargar);
    }, [cargar]),
  );

  const salas = useMemo(() => vehiculos.map((vehiculo) => `vehiculo:${vehiculo.id}`), [vehiculos]);

  const alRecibir = useCallback((evento: EventoTiempoReal) => {
    if (evento.tipo !== 'ubicacion' || !evento.payload) return;
    const vehiculoId = Number(evento.payload.vehiculoId);
    const latitud = Number(evento.payload.latitud);
    const longitud = Number(evento.payload.longitud);
    if (!vehiculoId || !Number.isFinite(latitud) || !Number.isFinite(longitud)) return;
    setVehiculos((actuales) =>
      actuales.map((vehiculo) =>
        vehiculo.id === vehiculoId ? { ...vehiculo, latitud, longitud } : vehiculo,
      ),
    );
  }, []);

  useRealtime(alRecibir, salas);

  const conUbicacion = vehiculos.filter((v) => v.latitud != null && v.longitud != null);
  const puntos: PuntoMapa[] = conUbicacion.map((vehiculo) => ({
    latitud: Number(vehiculo.latitud),
    longitud: Number(vehiculo.longitud),
    etiqueta: `${vehiculo.placa}${vehiculo.estado ? ` · ${vehiculo.estado}` : ''}`,
    tipo: 'vehiculo',
  }));

  return (
    <ScrollView
      style={styles.contenedor}
      contentContainerStyle={styles.contenido}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          onRefresh={() => {
            setRefrescando(true);
            void cargar();
          }}
          colors={[Colores.primario]}
        />
      }>
      <EncabezadoPestana
        titulo="Mapa de flota"
        subtitulo={`${conUbicacion.length} de ${vehiculos.length} vehículos con ubicación`}
      />

      {cargando ? (
        <ActivityIndicator size="large" color={Colores.primario} style={styles.carga} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <>
          <View style={styles.mapa}>
            <MapaIntegrado puntos={puntos} altura={360} />
          </View>
          {vehiculos.map((vehiculo) => (
            <View key={vehiculo.id} style={styles.fila} testID={`vehiculo-${vehiculo.id}`}>
              <Text style={styles.filaTitulo}>{vehiculo.placa || `Vehículo #${vehiculo.id}`}</Text>
              <Text style={styles.filaDato}>
                {vehiculo.estado || 'Sin estado'} ·{' '}
                {vehiculo.latitud != null && vehiculo.longitud != null
                  ? `${vehiculo.latitud.toFixed(5)}, ${vehiculo.longitud.toFixed(5)}`
                  : 'sin ubicación reportada'}
              </Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.blanco },
  contenido: { padding: Espacios.xxl, paddingTop: 52 },
  carga: { marginTop: Espacios.xxxl },
  error: { color: Colores.error, fontSize: Tipografia.cuerpo },
  mapa: { borderRadius: Radios.grande, overflow: 'hidden', marginBottom: Espacios.lg },
  fila: {
    borderWidth: 1,
    borderColor: Colores.bordeSuave,
    borderRadius: Radios.grande,
    padding: Espacios.md,
    marginBottom: Espacios.sm,
  },
  filaTitulo: { color: Colores.primario, fontSize: Tipografia.cuerpo, fontWeight: '700' },
  filaDato: { color: Colores.textoSecundario, fontSize: Tipografia.etiqueta, marginTop: 2 },
});
