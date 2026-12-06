import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ConfirmModal, Marca, SkeletonLista, useToast } from "@/components/ui";
import { Colores } from "@/constants/tema";
import { volverSeguro } from "@/utils/navegacion";

import { useUnirseViaje } from "@/hooks/useUnirseViaje";
import { useDisponiblesPasajero } from "@/hooks/useViajes";
import { useUnionesStore } from "@/store/unionesStore";
import type { Viaje } from "@/types/rutago";
import {
  cuposLibres,
  nombreEstado,
  sePuedeUnir,
  tituloRuta,
} from "@/utils/viajes";
import { mensajeDeError } from '@/utils/mensajes';

export default function ViajesDisponiblesScreen() {
  const consulta = useDisponiblesPasajero();
  const { cargando, refrescando, error, refrescar } = consulta;
  const { mostrar } = useToast();
  const [porUnirse, setPorUnirse] = useState<Viaje | null>(null);
  const viajes = useMemo(
    () => consulta.viajes.filter(sePuedeUnir),
    [consulta.viajes],
  );

  // Acciones optimistas: el store decide qué viajes se ocultan mientras la
  // solicitud está en curso o esperando conexión.
  const uniones = useUnionesStore((estado) => estado.uniones);
  const quitarUnion = useUnionesStore((estado) => estado.quitar);

  useEffect(() => {
    if (error) mostrar(mensajeDeError(error), { tipo: "error" });
  }, [error, mostrar]);

  const {
    mutate,
    isPending,
    variables: viajeEnCurso,
  } = useUnirseViaje({
    onExito: (resultado) => {
      mostrar(
        resultado.offline ? `Guardado sin conexión: ${resultado.mensaje}` : resultado.mensaje,
        { tipo: resultado.offline ? "info" : "exito" },
      );
    },
    onFallo: (mensaje) => {
      mostrar(`No se pudo unir al viaje: ${mensaje}`, { tipo: "error" });
    },
  });

  const unirse = (viaje: Viaje) => {
    const union = uniones[viaje.id];
    if (union && union.estado !== "fallida") return;

    setPorUnirse(viaje);
  };

  const visibles = viajes.filter((viaje) => {
    const union = uniones[viaje.id];
    return !union || union.estado === "fallida";
  });
  const pendientes = Object.values(uniones).filter(
    (union) => union.estado === "pendiente",
  );
  const fallidas = Object.values(uniones).filter(
    (union) => union.estado === "fallida",
  );
  const procesando = isPending ? viajeEnCurso?.id : undefined;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contenido}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => void refrescar()}
            colors={["#087A35"]}
          />
        }
      >
        <Pressable style={styles.volver} onPress={() => volverSeguro()}>
          <MaterialCommunityIcons name="arrow-left" size={18} color={Colores.primario} />
          <Text style={styles.volverTexto}>Volver</Text>
        </Pressable>

        <Marca />
        <Text style={styles.titulo}>Viajes disponibles</Text>
        <Text style={styles.descripcion}>
          Viajes con conductor, vehículo y cupos libres a los que todavía no te
          has unido.
        </Text>

        <Pressable
          style={styles.botonPrimario}
          onPress={() =>
            router.push("/crear-viaje" as Parameters<typeof router.push>[0])
          }
        >
          <Text style={styles.textoBoton}>Solicitar un viaje nuevo</Text>
        </Pressable>

        {pendientes.length > 0 && (
          <View style={styles.avisoPendiente} testID="aviso-uniones-pendientes">
            <Text style={styles.avisoTitulo}>
              {pendientes.length === 1
                ? "1 solicitud esperando conexión"
                : `${pendientes.length} solicitudes esperando conexión`}
            </Text>
            <Text style={styles.avisoTexto}>
              Las guardamos en el dispositivo y se enviarán solas al recuperar
              la red.
            </Text>
          </View>
        )}

        {fallidas.map((union) => (
          <View
            key={`fallida-${union.viajeId}`}
            style={styles.avisoError}
            testID={`union-fallida-${union.viajeId}`}
          >
            <Text style={styles.avisoTituloError}>No se pudo sincronizar</Text>
            <Text style={styles.avisoTexto}>
              {union.titulo ?? `Viaje #${union.viajeId}`}
              {union.mensaje ? `: ${union.mensaje}` : "."}
            </Text>
            <Pressable
              style={styles.descartar}
              onPress={() => quitarUnion(union.viajeId)}
            >
              <Text style={styles.descartarTexto}>Descartar</Text>
            </Pressable>
          </View>
        ))}

        {cargando && (
          <SkeletonLista variante="tarjeta" cantidad={3} separacion={20} />
        )}

        {!cargando && visibles.length === 0 && (
          <View style={styles.vacio}>
            <MaterialCommunityIcons name="bus" size={38} color={Colores.primario} />
            <Text style={styles.vacioTitulo}>No hay viajes disponibles</Text>
            <Text style={styles.vacioTexto}>
              Cuando un conductor acepte un viaje con cupos libres, aparecerá
              aquí.
            </Text>
          </View>
        )}

        {!cargando &&
          visibles.map((viaje) => (
            <View key={viaje.id} style={styles.tarjeta}>
              <View style={styles.cabecera}>
                <Text style={styles.nombreRuta}>{tituloRuta(viaje)}</Text>
                <Text style={styles.estadoChip}>{nombreEstado(viaje)}</Text>
              </View>
              <Text style={styles.dato}>Viaje #{viaje.id}</Text>
              <Text style={styles.dato}>
                Horario: {viaje.horario?.horaSalida ?? "No disponible"}
              </Text>
              <Text style={styles.dato}>
                Conductor:{" "}
                {[viaje.conductor?.nombres, viaje.conductor?.apellidos]
                  .filter(Boolean)
                  .join(" ") || "Asignado"}
              </Text>
              <Text style={styles.dato}>
                Vehículo: {viaje.vehiculo?.placa ?? "Asignado"}
              </Text>
              <Text style={styles.dato}>
                Cupos libres: {cuposLibres(viaje)} de{" "}
                {viaje.vehiculo?.capacidadPasajeros}
              </Text>
              <Pressable
                style={[
                  styles.boton,
                  procesando === viaje.id && styles.botonDeshabilitado,
                ]}
                onPress={() => unirse(viaje)}
                disabled={isPending}
              >
                {procesando === viaje.id ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.textoBoton}>Unirme a este viaje</Text>
                )}
              </Pressable>
            </View>
          ))}
      </ScrollView>

      <ConfirmModal
        visible={porUnirse != null}
        titulo="¿Te unes a este viaje?"
        mensaje={porUnirse ? `Viaje #${porUnirse.id}. Ocuparás un cupo del vehículo.` : undefined}
        textoConfirmar="Unirme"
        onCerrar={() => setPorUnirse(null)}
        onConfirmar={() => {
          if (porUnirse) mutate(porUnirse);
          setPorUnirse(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  contenido: { padding: 24, paddingTop: 65, paddingBottom: 40 },
  volver: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", marginBottom: 22 },
  volverTexto: { color: "#087A35", fontSize: 15, fontWeight: "700" },
  titulo: { color: "#202936", fontSize: 27, fontWeight: "800", marginTop: 16 },
  descripcion: { color: "#687385", fontSize: 14, marginTop: 8, lineHeight: 20 },
  botonPrimario: {
    backgroundColor: "#087A35",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 22,
  },
  textoBoton: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  vacio: {
    alignItems: "center",
    padding: 25,
    marginTop: 28,
    backgroundColor: "#E6F4EC",
    borderRadius: 15,
  },
  vacioTitulo: {
    color: "#087A35",
    fontWeight: "800",
    fontSize: 16,
    marginTop: 12,
  },
  vacioTexto: {
    color: "#687385",
    textAlign: "center",
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },
  avisoPendiente: {
    backgroundColor: "#FFF7E6",
    borderWidth: 1,
    borderColor: "#F0C36D",
    borderRadius: 12,
    padding: 14,
    marginTop: 18,
  },
  avisoError: {
    backgroundColor: "#FDECEC",
    borderWidth: 1,
    borderColor: "#E7A3A3",
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  avisoTitulo: {
    color: "#8A5A00",
    fontWeight: "800",
    fontSize: 14,
  },
  avisoTituloError: {
    color: "#9B1C1C",
    fontWeight: "800",
    fontSize: 14,
  },
  avisoTexto: {
    color: "#4B5563",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  descartar: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingVertical: 4,
  },
  descartarTexto: {
    color: "#9B1C1C",
    fontSize: 13,
    fontWeight: "800",
  },
  tarjeta: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 15,
    padding: 18,
    marginTop: 20,
  },
  cabecera: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  nombreRuta: {
    color: "#087A35",
    fontSize: 17,
    fontWeight: "800",
    flex: 1,
    marginRight: 8,
  },
  estadoChip: {
    color: "#202936",
    fontSize: 11,
    fontWeight: "700",
    backgroundColor: "#E6F4EC",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  dato: { color: "#374151", fontSize: 14, marginBottom: 7 },
  boton: {
    backgroundColor: "#087A35",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 14,
  },
  botonDeshabilitado: { opacity: 0.7 },
});
