import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { Colores } from '@/constants/tema';
import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { ConfirmModal, Marca, SkeletonLista, useToast } from '@/components/ui';
import { volverSeguro } from '@/utils/navegacion';

import { RECURSOS, recursoPermitido } from '@/constants/gestion';
import { ROLES } from '@/constants/roles';
import { useListaPaginada } from '@/hooks/useListaPaginada';
import { useSesion } from '@/hooks/useSesion';
import { CLAVES } from '@/services/consultas';
import {
  eliminarRecurso,
  listarPagina,
  numero,
  type Registro,
} from '@/services/recursos';
import { mensajeDeError } from '@/utils/mensajes';

export default function ListaGestion({ recursoFijo }: { recursoFijo?: string }) {
  const params = useLocalSearchParams<{ recurso?: string }>();
  const { usuario } = useSesion();
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);
  const recurso = String(recursoFijo ?? params.recurso ?? '');
  const config = RECURSOS[recurso];

  const esAdmin = rolId === ROLES.ADMINISTRADOR;
  const [busqueda, setBusqueda] = useState('');
  const [termino, setTermino] = useState('');
  const [eliminando, setEliminando] = useState<number | null>(null);
  const [itemAEliminar, setItemAEliminar] = useState<Registro | null>(null);
  const { mostrar } = useToast();

  const {
    items,
    total,
    cargando,
    refrescando,
    cargandoMas,
    error,
    errorAlCargarMas,
    refrescar,
    cargarMas,
  } = useListaPaginada(
    CLAVES.gestion(recurso, termino),
    (pagina) => listarPagina(config.endpoint, pagina, termino ? { q: termino } : undefined),
    Boolean(config) && esAdmin,
  );

  useEffect(() => {
    if (!error) return;
    console.warn(`Error al listar ${recurso}:`, mensajeDeError(error));
    mostrar(mensajeDeError(error), { tipo: 'error' });
  }, [error, mostrar, recurso]);

  const yaEnfocada = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (yaEnfocada.current) void refrescar();
      yaEnfocada.current = true;
    }, [refrescar]),
  );

  const buscar = () => setTermino(busqueda.trim());

  if (!config || !esAdmin) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.container, styles.centro]}>
          <Text style={styles.titulo}>Recurso no disponible</Text>
          <Pressable style={styles.boton} onPress={() => volverSeguro()}>
            <Text style={styles.textoBoton}>Volver</Text>
          </Pressable>
        </View>
      </>
    );
  }

  const puedeCrear = recursoPermitido(config.crear, rolId);
  const puedeEditar = recursoPermitido(config.editar, rolId);
  const puedeEliminar = recursoPermitido(config.eliminar, rolId);

  const abrirDetalle = (id?: number) => {
    const url = id == null
      ? `/gestion-detalle?recurso=${recurso}`
      : `/gestion-detalle?recurso=${recurso}&id=${id}`;
    router.push(url as Parameters<typeof router.push>[0]);
  };

  const confirmarEliminacion = (item: Registro) => {
    if (numero(item, 'id') == null) return;
    setItemAEliminar(item);
  };

  const eliminarConfirmado = async () => {
    const item = itemAEliminar;
    const id = item ? numero(item, 'id') : null;
    if (!item || id == null) return;

    try {
      setEliminando(id);
      setItemAEliminar(null);
      await eliminarRecurso(config.endpoint, id);
      await refrescar();
      mostrar('El registro se eliminó.', { tipo: 'exito' });
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    } finally {
      setEliminando(null);
    }
  };

  const renderizar = ({ item }: { item: Registro }) => {
    const id = numero(item, 'id');
    return (
      <View style={styles.tarjeta}>
        <Text style={styles.registroId}>#{id ?? '—'}</Text>
        {config.columnas(item).filter(Boolean).map((valor, posicion) => (
          <Text style={styles.registroTexto} key={posicion}>
            {valor}
          </Text>
        ))}
        <View style={styles.acciones}>
          {puedeEditar && (
            <Pressable
              style={styles.botonAccion}
              onPress={() => id != null && abrirDetalle(id)}>
              <Text style={styles.textoAccion}>Editar</Text>
            </Pressable>
          )}
          {puedeEliminar && (
            <Pressable
              style={[styles.botonAccion, styles.botonEliminar]}
              onPress={() => confirmarEliminacion(item)}
              disabled={eliminando === id}>
              <Text style={styles.textoEliminar}>
                {eliminando === id ? 'Eliminando...' : 'Eliminar'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <FlatList
        style={styles.container}
        contentContainerStyle={styles.contenido}
        data={cargando ? [] : items}
        keyExtractor={(item, indice) => String(numero(item, 'id') ?? `sin-id-${indice}`)}
        renderItem={renderizar}
        onEndReached={cargarMas}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => void refrescar()}
            colors={[Colores.primario]}
          />
        }
        ListHeaderComponent={
          <>
            {recursoFijo ? (
              <EncabezadoPestana
                titulo={config.titulo}
                subtitulo={total != null ? `${total} registrados` : undefined}
              />
            ) : (
              <>
                <Pressable style={styles.volver} onPress={() => volverSeguro('/admin/panel')}>
                  <MaterialCommunityIcons name="arrow-left" size={18} color={Colores.primario} />
                  <Text style={styles.volverTexto}>Volver</Text>
                </Pressable>

                <Marca />
                <Text style={styles.titulo}>{config.titulo}</Text>
                <Text style={styles.descripcion}>
                  Datos consultados directamente a {config.endpoint}.
                </Text>
              </>
            )}

            <TextInput
              style={styles.busqueda}
              value={busqueda}
              onChangeText={setBusqueda}
              onSubmitEditing={buscar}
              placeholder={`Buscar ${config.singular}`}
              placeholderTextColor="#9CA3AF"
            />
            <Pressable style={styles.botonBuscar} onPress={buscar}>
              <Text style={styles.textoBotonBuscar}>Buscar</Text>
            </Pressable>

            {puedeCrear && (
              <Pressable style={styles.boton} onPress={() => abrirDetalle()}>
                <Text style={styles.textoBoton}>+ Nuevo {config.singular}</Text>
              </Pressable>
            )}

            {cargando && <SkeletonLista cantidad={3} separacion={14} />}

            {!cargando && items.length > 0 && (
              <Text style={styles.total}>
                {total ?? items.length} registro{(total ?? items.length) === 1 ? '' : 's'}
              </Text>
            )}
          </>
        }
        ListEmptyComponent={
          cargando ? undefined : (
            <View style={styles.vacio}>
              <Text style={styles.vacioTitulo}>No hay registros</Text>
              <Text style={styles.vacioTexto}>
                {termino
                  ? 'Prueba con otro término de búsqueda.'
                  : 'Los datos aparecerán aquí cuando existan en el backend.'}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          cargandoMas ? (
            <ActivityIndicator style={styles.pie} color={Colores.primario} />
          ) : errorAlCargarMas ? (
            <Pressable accessibilityRole="button" style={styles.pie} onPress={cargarMas}>
              <Text style={styles.reintentar}>No se pudieron cargar más registros. Reintentar</Text>
            </Pressable>
          ) : undefined
        }
      />

      <ConfirmModal
        visible={itemAEliminar != null}
        titulo={`Eliminar ${config.singular}`}
        mensaje={
          itemAEliminar
            ? `¿Eliminas el registro #${numero(itemAEliminar, 'id') ?? '—'}? Esta acción no se puede deshacer.`
            : ''
        }
        textoConfirmar="Eliminar"
        varianteConfirmar="peligro"
        cargando={eliminando != null}
        onCerrar={() => setItemAEliminar(null)}
        onConfirmar={() => void eliminarConfirmado()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 65, paddingBottom: 40 },
  centro: { justifyContent: 'center', padding: 30 },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginBottom: 22 },
  volverTexto: { color: '#087A35', fontSize: 15, fontWeight: '700' },
  titulo: { color: '#202936', fontSize: 27, fontWeight: '800', marginTop: 16 },
  descripcion: { color: '#687385', fontSize: 14, marginTop: 8, lineHeight: 20 },
  busqueda: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 22,
    color: '#202936',
  },
  botonBuscar: { alignSelf: 'flex-start', marginTop: 9 },
  textoBotonBuscar: { color: '#087A35', fontSize: 13, fontWeight: '700' },
  boton: {
    backgroundColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 12,
  },
  textoBoton: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  vacio: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 20,
    marginTop: 16,
  },
  vacioTitulo: { color: '#374151', fontWeight: '800', marginBottom: 6 },
  vacioTexto: { color: '#6B7280', fontSize: 13, lineHeight: 19 },
  total: { color: '#687385', fontSize: 13, marginTop: 14, marginBottom: 8 },
  tarjeta: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 13,
    padding: 15,
    marginBottom: 10,
  },
  registroId: { color: '#087A35', fontWeight: '800', marginBottom: 7 },
  registroTexto: { color: '#374151', fontSize: 14, marginBottom: 4 },
  acciones: { flexDirection: 'row', gap: 8, marginTop: 12 },
  botonAccion: {
    borderWidth: 1,
    borderColor: '#087A35',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  textoAccion: { color: '#087A35', fontSize: 13, fontWeight: '700' },
  botonEliminar: { borderColor: '#B91C1C' },
  textoEliminar: { color: '#B91C1C', fontSize: 13, fontWeight: '700' },
  pie: { paddingVertical: 16, alignItems: 'center' },
  reintentar: { color: Colores.primario, fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
