import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';

export type PuntoMapa = {
  latitud: number;
  longitud: number;
  etiqueta?: string;
  tipo?: 'conductor' | 'pasajero' | 'vehiculo' | 'ruta';
};

type Propiedades = {
  puntos?: PuntoMapa[];
  trazo?: PuntoMapa[];
  /** Nombres para los pines de inicio y fin del trazo. */
  inicio?: string;
  fin?: string;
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
  trazo: PuntoMapa[],
  inicio?: string,
  fin?: string,
): string {
  const datos = JSON.stringify({
    bus: { fondo: Colores.carbon, icono: Colores.secundario },
    extremos: {
      inicio: { etiqueta: textoSeguro(`Inicio: ${inicio ?? 'Origen'}`), color: Colores.primario },
      fin: { etiqueta: textoSeguro(`Fin: ${fin ?? 'Destino'}`), color: Colores.error },
    },
    puntos: puntos.map((punto) => ({
      lat: punto.latitud,
      lng: punto.longitud,
      etiqueta: textoSeguro(punto.etiqueta ?? 'Ubicación'),
      color: COLORES_MARCADOR[punto.tipo ?? 'vehiculo'],
      bus: (punto.tipo ?? 'vehiculo') === 'vehiculo',
    })),
    trazo: puntosValidos(trazo).map((punto) => [punto.latitud, punto.longitud]),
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

      function agregarPin(posicion, extremo) {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="38" viewBox="0 0 20 32">'
          + '<path d="M10 0C4.5 0 0 4.5 0 10c0 7.5 10 22 10 22s10-14.5 10-22C20 4.5 15.5 0 10 0Z" fill="'
          + extremo.color + '" stroke="#fff" stroke-width="1.2"/><circle cx="10" cy="10" r="4" fill="#fff"/></svg>';
        const icono = L.divIcon({ className: '', html: svg, iconSize: [24, 38], iconAnchor: [12, 38], popupAnchor: [0, -34] });
        L.marker(posicion, { icon: icono }).addTo(mapa).bindPopup(extremo.etiqueta);
      }

      const limites = [];
      if (datos.trazo.length > 1) {
        L.polyline(datos.trazo, { color: '#F5B700', weight: 5, opacity: 0.9 }).addTo(mapa);
        datos.trazo.forEach(function (p) { limites.push(p); });
        agregarPin(datos.trazo[0], datos.extremos.inicio);
        agregarPin(datos.trazo[datos.trazo.length - 1], datos.extremos.fin);
      }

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
export function MapaIntegrado({ puntos, trazo, inicio, fin, altura = 260 }: Propiedades) {
  const ubicaciones = useMemo(() => puntosValidos(puntos), [puntos]);
  const recorrido = useMemo(() => puntosValidos(trazo), [trazo]);
  const html = useMemo(
    () => construirHtml(ubicaciones, recorrido, inicio, fin),
    [ubicaciones, recorrido, inicio, fin],
  );
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState(false);

  if (ubicaciones.length === 0 && recorrido.length === 0) {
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
    </View>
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
