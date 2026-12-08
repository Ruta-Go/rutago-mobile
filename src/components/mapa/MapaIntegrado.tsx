import { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';

export type PuntoMapa = {
  latitud: number;
  longitud: number;
  etiqueta?: string;
  tipo?: 'conductor' | 'pasajero' | 'vehiculo' | 'ruta';
};

export type TrazoMapa = {
  puntos: PuntoMapa[];
  /** Nombres para los pines de inicio y fin del trazo. */
  inicio?: string;
  fin?: string;
};

export type PoligonoMapa = {
  /** Primer anillo = contorno exterior; los siguientes = huecos. */
  anillos: PuntoMapa[][];
  /** Texto del popup al tocar la zona. */
  etiqueta?: string;
  /** Color de borde y relleno; por defecto el primario de la app. */
  color?: string;
};

type Propiedades = {
  puntos?: PuntoMapa[];
  trazo?: PuntoMapa[];
  inicio?: string;
  fin?: string;
  /** Varias rutas a la vez; se dibujan junto con `trazo` si también viene. */
  trazos?: TrazoMapa[];
  /** Zonas cerradas (GeoJSON, coberturas, radios de búsqueda). */
  poligonos?: PoligonoMapa[];
  altura?: number;
};

const COLORES_MARCADOR: Record<NonNullable<PuntoMapa['tipo']>, string> = {
  conductor: Colores.primario,
  vehiculo: Colores.secundario,
  pasajero: Colores.carbon,
  ruta: Colores.textoSecundario,
};

function puntosValidos(puntos: PuntoMapa[] = []): PuntoMapa[] {
  return puntos.filter(
    (punto) =>
      Number.isFinite(punto.latitud) &&
      Number.isFinite(punto.longitud) &&
      Math.abs(punto.latitud) <= 90 &&
      Math.abs(punto.longitud) <= 180,
  );
}

const ENTIDADES_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Leaflet interpreta el contenido del popup como HTML; los textos vienen del backend. */
function textoSeguro(texto: string): string {
  return texto.slice(0, 80).replace(/[&<>"']/g, (caracter) => ENTIDADES_HTML[caracter]);
}

function construirHtml(
  puntos: PuntoMapa[],
  trazos: TrazoMapa[],
  poligonos: PoligonoMapa[],
): string {
  const datos = JSON.stringify({
    bus: { fondo: Colores.carbon, icono: Colores.secundario },
    colores: { inicio: Colores.primario, fin: Colores.error, zona: Colores.primario },
    puntos: puntos.map((punto) => ({
      lat: punto.latitud,
      lng: punto.longitud,
      etiqueta: textoSeguro(punto.etiqueta ?? 'Ubicación'),
      color: COLORES_MARCADOR[punto.tipo ?? 'vehiculo'],
      bus: (punto.tipo ?? 'vehiculo') === 'vehiculo',
    })),
    trazos: trazos.map((trazo) => ({
      coordenadas: trazo.puntos.map((punto) => [punto.latitud, punto.longitud]),
      inicio: textoSeguro(`Inicio: ${trazo.inicio ?? 'Origen'}`),
      fin: textoSeguro(`Fin: ${trazo.fin ?? 'Destino'}`),
    })),
    poligonos: poligonos.map((poligono) => ({
      anillos: poligono.anillos.map((anillo) =>
        anillo.map((punto) => [punto.latitud, punto.longitud]),
      ),
      etiqueta: textoSeguro(poligono.etiqueta ?? 'Zona'),
      color: poligono.color ?? Colores.primario,
    })),
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #mapa { height: 100%; width: 100%; margin: 0; padding: 0; }
    #mapa { background: #E6F4FE; }
    .leyenda { font: 600 12px Arial, sans-serif; color: #1F2937; }
  </style>
</head>
<body>
  <div id="mapa"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      const datos = ${datos};
      const mapa = L.map('mapa', { zoomControl: true, attributionControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(mapa);

      function agregarPin(posicion, color, etiqueta) {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="38" viewBox="0 0 20 32">'
          + '<path d="M10 0C4.5 0 0 4.5 0 10c0 7.5 10 22 10 22s10-14.5 10-22C20 4.5 15.5 0 10 0Z" fill="'
          + color + '" stroke="#fff" stroke-width="1.2"/><circle cx="10" cy="10" r="4" fill="#fff"/></svg>';
        const icono = L.divIcon({ className: '', html: svg, iconSize: [24, 38], iconAnchor: [12, 38], popupAnchor: [0, -34] });
        L.marker(posicion, { icon: icono }).addTo(mapa).bindPopup(etiqueta);
      }

      const limites = [];
      datos.trazos.forEach(function (trazo) {
        const coordenadas = trazo.coordenadas;
        L.polyline(coordenadas, { color: '#F5B700', weight: 5, opacity: 0.9 }).addTo(mapa);
        coordenadas.forEach(function (p) { limites.push(p); });
        agregarPin(coordenadas[0], datos.colores.inicio, trazo.inicio);
        agregarPin(coordenadas[coordenadas.length - 1], datos.colores.fin, trazo.fin);
      });

      datos.poligonos.forEach(function (poligono) {
        if (!poligono.anillos.length) return;
        L.polygon(poligono.anillos, {
          color: poligono.color,
          weight: 2,
          fillColor: poligono.color,
          fillOpacity: 0.12
        }).addTo(mapa).bindPopup(poligono.etiqueta);
        poligono.anillos[0].forEach(function (p) { limites.push(p); });
      });

      // Trazado del ícono "bus" de Material Design Icons.
      const TRAZO_BUS = 'M18,11H6V6H18M16.5,17A1.5,1.5 0 0,1 15,15.5A1.5,1.5 0 0,1 16.5,14A1.5,1.5 0 0,1 18,15.5A1.5,1.5 0 0,1 16.5,17M7.5,17A1.5,1.5 0 0,1 6,15.5A1.5,1.5 0 0,1 7.5,14A1.5,1.5 0 0,1 9,15.5A1.5,1.5 0 0,1 7.5,17M4,16C4,16.88 4.39,17.67 5,18.22V20A1,1 0 0,0 6,21H7A1,1 0 0,0 8,20V19H16V20A1,1 0 0,0 17,21H18A1,1 0 0,0 19,20V18.22C19.61,17.67 20,16.88 20,16V6C20,2.5 16.42,2 12,2C7.58,2 4,2.5 4,6V16Z';

      datos.puntos.forEach(function (punto) {
        if (punto.bus) {
          const iconoBus = L.divIcon({
            className: '',
            html: '<div style="width:32px;height:32px;border-radius:50%;background:' + datos.bus.fondo
              + ';border:3px solid white;box-shadow:0 1px 6px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center">'
              + '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"><path fill="'
              + datos.bus.icono + '" d="' + TRAZO_BUS + '"/></svg></div>',
            iconSize: [32, 32],
            iconAnchor: [16, 16],
            popupAnchor: [0, -16]
          });
          L.marker([punto.lat, punto.lng], { icon: iconoBus, zIndexOffset: 1000 })
            .addTo(mapa)
            .bindPopup(punto.etiqueta);
          limites.push([punto.lat, punto.lng]);
          return;
        }
        const icono = L.divIcon({
          className: '',
          html: '<div style="width:18px;height:18px;border-radius:50%;background:'
            + punto.color + ';border:3px solid white;box-shadow:0 1px 6px rgba(0,0,0,.4)"></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        });
        L.marker([punto.lat, punto.lng], { icon: icono })
          .addTo(mapa)
          .bindPopup(punto.etiqueta);
        limites.push([punto.lat, punto.lng]);
      });

      if (limites.length === 1) {
        mapa.setView([datos.puntos[0].lat, datos.puntos[0].lng], 15);
      } else if (limites.length > 1) {
        mapa.fitBounds(limites, { padding: [36, 36], maxZoom: 16 });
      }
      setTimeout(function () { mapa.invalidateSize(); }, 250);
    })();
  </script>
</body>
</html>`;
}

/** Mapa embebido con OpenStreetMap; no abre navegador externo ni requiere API key. */
export function MapaIntegrado({
  puntos,
  trazo,
  inicio,
  fin,
  trazos,
  poligonos,
  altura = 260,
}: Propiedades) {
  const ubicaciones = useMemo(() => puntosValidos(puntos), [puntos]);
  const recorridos = useMemo(
    () =>
      [...(trazo ? [{ puntos: trazo, inicio, fin }] : []), ...(trazos ?? [])]
        .map((recorrido) => ({ ...recorrido, puntos: puntosValidos(recorrido.puntos) }))
        .filter((recorrido) => recorrido.puntos.length > 1),
    [trazo, inicio, fin, trazos],
  );
  const zonas = useMemo(
    () =>
      (poligonos ?? [])
        .map((poligono) => ({
          ...poligono,
          anillos: poligono.anillos
            .map((anillo) => puntosValidos(anillo))
            .filter((anillo) => anillo.length >= 3),
        }))
        .filter((poligono) => poligono.anillos.length > 0),
    [poligonos],
  );
  const html = useMemo(
    () => construirHtml(ubicaciones, recorridos, zonas),
    [ubicaciones, recorridos, zonas],
  );
  const [completo, setCompleto] = useState(false);

  if (ubicaciones.length === 0 && recorridos.length === 0 && zonas.length === 0) {
    return (
      <View style={[styles.contenedor, { height: altura }, styles.vacio]}>
        <Text style={styles.vacioTitulo}>Ubicación no disponible todavía</Text>
        <Text style={styles.vacioTexto}>
          El mapa aparecerá cuando el backend reporte coordenadas reales del viaje.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.contenedor, { height: altura }]}>
      <VistaMapa html={html} />
      <Pressable
        style={styles.botonFlotante}
        onPress={() => setCompleto(true)}
        accessibilityRole="button"
        accessibilityLabel="Ver mapa en pantalla completa"
        hitSlop={8}>
        <MaterialCommunityIcons name="fullscreen" size={22} color={Colores.texto} />
      </Pressable>

      <Modal
        visible={completo}
        animationType="slide"
        onRequestClose={() => setCompleto(false)}
        statusBarTranslucent>
        <SafeAreaView style={styles.pantallaCompleta}>
          {completo ? <VistaMapa html={html} /> : null}
          <Pressable
            style={[styles.botonFlotante, styles.botonCerrar]}
            onPress={() => setCompleto(false)}
            accessibilityRole="button"
            accessibilityLabel="Cerrar mapa"
            hitSlop={8}>
            <MaterialCommunityIcons name="close" size={24} color={Colores.texto} />
          </Pressable>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function VistaMapa({ html }: { html: string }) {
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState(false);

  return (
    <>
      <WebView
        source={{ html }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setCargando(false)}
        onError={() => {
          setCargando(false);
          setFallo(true);
        }}
      />
      {cargando ? (
        <View style={styles.superpuesto}>
          <ActivityIndicator size="large" color={Colores.primario} />
          <Text style={styles.superpuestoTexto}>Cargando mapa...</Text>
        </View>
      ) : null}
      {fallo ? (
        <View style={styles.superpuesto}>
          <Text style={styles.superpuestoTexto}>
            No se pudo cargar el mapa. Revisa tu conexión e inténtalo de nuevo.
          </Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    borderRadius: Radios.medio,
    overflow: 'hidden',
    backgroundColor: Colores.fondoAlterno,
    borderWidth: 1,
    borderColor: Colores.borde,
  },
  webview: { flex: 1, backgroundColor: Colores.fondoAlterno },
  botonFlotante: {
    position: 'absolute',
    top: Espacios.sm,
    right: Espacios.sm,
    width: 38,
    height: 38,
    borderRadius: Radios.medio,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colores.blanco,
    borderWidth: 1,
    borderColor: Colores.borde,
  },
  pantallaCompleta: { flex: 1, backgroundColor: Colores.fondoAlterno },
  botonCerrar: { top: Espacios.xl, right: Espacios.md, width: 44, height: 44 },
  superpuesto: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.88)',
    gap: Espacios.sm,
  },
  superpuestoTexto: {
    color: Colores.textoSecundario,
    fontSize: Tipografia.ayuda,
    textAlign: 'center',
    paddingHorizontal: Espacios.lg,
  },
  vacio: { alignItems: 'center', justifyContent: 'center', padding: Espacios.xl },
  vacioTitulo: {
    color: Colores.texto,
    fontSize: Tipografia.cuerpo,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: Espacios.sm,
  },
  vacioTexto: {
    color: Colores.textoSecundario,
    fontSize: Tipografia.ayuda,
    textAlign: 'center',
  },
});
