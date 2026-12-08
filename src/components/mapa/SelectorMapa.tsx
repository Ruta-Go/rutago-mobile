import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import { trazarRuta, type Coordenada, type TrazadoRuta } from '@/services/rutas';
import { mensajeDeError } from '@/utils/mensajes';
import { trazoDeRuta } from '@/utils/viajes';

type Propiedades =
  | { modo: 'punto'; punto: Coordenada | null; alCambiar: (punto: Coordenada | null) => void }
  | { modo: 'trazado'; geometria: string; alCambiar: (trazado: TrazadoRuta | null) => void };

const CENTRO_INICIAL: [number, number] = [3.8808, -77.0311];

function construirHtml(): string {
  const datos = JSON.stringify({
    centro: CENTRO_INICIAL,
    linea: Colores.secundarioPresionado,
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>html, body, #mapa { height: 100%; width: 100%; margin: 0; padding: 0; }</style>
</head>
<body>
  <div id="mapa"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      const datos = ${datos};
      const mapa = L.map('mapa', { zoomControl: true }).setView(datos.centro, 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(mapa);
      const capa = L.layerGroup().addTo(mapa);

      function pin(posicion, color) {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="40" viewBox="0 0 20 32">'
          + '<path d="M10 0C4.5 0 0 4.5 0 10c0 7.5 10 22 10 22s10-14.5 10-22C20 4.5 15.5 0 10 0Z" fill="'
          + color + '" stroke="#fff" stroke-width="1.2"/><circle cx="10" cy="10" r="4" fill="#fff"/></svg>';
        const icono = L.divIcon({ className: '', html: svg, iconSize: [26, 40], iconAnchor: [13, 40] });
        L.marker(posicion, { icon: icono }).addTo(capa);
      }

      window.dibujar = function (estado) {
        capa.clearLayers();
        if (estado.linea.length > 1) {
          L.polyline(estado.linea, { color: datos.linea, weight: 5, opacity: 0.9 }).addTo(capa);
        }
        estado.puntos.forEach(function (punto, indice) {
          pin(punto, estado.colores[indice] || estado.colores[0]);
        });
        if (!estado.encuadrar) return;
        const limites = estado.linea.length > 1 ? estado.linea : estado.puntos;
        if (limites.length === 1) mapa.setView(limites[0], 16);
        else if (limites.length > 1) mapa.fitBounds(limites, { padding: [30, 30], maxZoom: 16 });
      };

      mapa.on('click', function (evento) {
        window.ReactNativeWebView.postMessage(
          JSON.stringify({ latitud: evento.latlng.lat, longitud: evento.latlng.lng })
        );
      });
      setTimeout(function () { mapa.invalidateSize(); }, 250);
    })();
  </script>
</body>
</html>`;
}

function leerToque(evento: WebViewMessageEvent): Coordenada | null {
  try {
    const { latitud, longitud } = JSON.parse(evento.nativeEvent.data) as Partial<Coordenada>;
    if (Number.isFinite(latitud) && Number.isFinite(longitud)) {
      return { latitud: Number(latitud), longitud: Number(longitud) };
    }
  } catch {
    return null;
  }
  return null;
}

function estadoInicial(propiedades: Propiedades): { puntos: Coordenada[]; linea: [number, number][] } {
  if (propiedades.modo === 'punto') {
    return { puntos: propiedades.punto ? [propiedades.punto] : [], linea: [] };
  }
  const trazo = trazoDeRuta(propiedades.geometria);
  if (trazo.length < 2) return { puntos: [], linea: [] };
  return {
    puntos: [trazo[0], trazo[trazo.length - 1]],
    linea: trazo.map((punto) => [punto.latitud, punto.longitud]),
  };
}

export function SelectorMapa(propiedades: Propiedades) {
  const [inicial] = useState(() => estadoInicial(propiedades));
  const [html] = useState(construirHtml);
  const [puntos, setPuntos] = useState<Coordenada[]>(inicial.puntos);
  const [linea, setLinea] = useState<[number, number][]>(inicial.linea);
  const [calculando, setCalculando] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);
  const webview = useRef<ComponentRef<typeof WebView>>(null);
  const encuadrar = useRef(true);
  const turno = useRef(0);
  const { modo } = propiedades;

  useEffect(() => {
    if (!listo) return;
    const colores = modo === 'punto' ? [Colores.primario] : [Colores.primario, Colores.error];
    const estado = JSON.stringify({
      puntos: puntos.map((punto) => [punto.latitud, punto.longitud]),
      linea,
      colores,
      encuadrar: encuadrar.current,
    });
    encuadrar.current = false;
    webview.current?.injectJavaScript(`window.dibujar(${estado}); true;`);
  }, [listo, puntos, linea, modo]);

  const calcular = (origen: Coordenada, destino: Coordenada, alCambiar: (t: TrazadoRuta | null) => void) => {
    const actual = ++turno.current;
    setCalculando(true);
    trazarRuta(origen, destino)
      .then((trazado) => {
        if (actual !== turno.current) return;
        const [primero] = trazado.coordenadas;
        const ultimo = trazado.coordenadas[trazado.coordenadas.length - 1];
        encuadrar.current = true;
        setLinea(trazado.coordenadas);
        setPuntos([
          { latitud: primero[0], longitud: primero[1] },
          { latitud: ultimo[0], longitud: ultimo[1] },
        ]);
        alCambiar(trazado);
      })
      .catch((causa: unknown) => {
        if (actual !== turno.current) return;
        setError(mensajeDeError(causa, 'No se pudo trazar la ruta.'));
        alCambiar(null);
      })
      .finally(() => {
        if (actual === turno.current) setCalculando(false);
      });
  };

  const tocar = (evento: WebViewMessageEvent) => {
    const toque = leerToque(evento);
    if (!toque || calculando) return;
    setError('');
    if (propiedades.modo === 'punto') {
      setPuntos([toque]);
      propiedades.alCambiar(toque);
      return;
    }
    if (puntos.length === 1) {
      setPuntos([puntos[0], toque]);
      calcular(puntos[0], toque, propiedades.alCambiar);
      return;
    }
    setPuntos([toque]);
    setLinea([]);
    propiedades.alCambiar(null);
  };

  const borrar = () => {
    turno.current += 1;
    setCalculando(false);
    setError('');
    setPuntos([]);
    setLinea([]);
    propiedades.alCambiar(null);
  };

  let ayuda: string;
  if (modo === 'punto') {
    ayuda = puntos.length ? 'Toca otro lugar para mover la ubicación.' : 'Toca el mapa para marcar la ubicación.';
  } else if (calculando) {
    ayuda = 'Calculando la ruta...';
  } else if (puntos.length === 0) {
    ayuda = 'Toca el mapa para marcar el origen.';
  } else if (puntos.length === 1) {
    ayuda = 'Ahora toca el mapa para marcar el destino.';
  } else {
    ayuda = 'Ruta trazada. Toca el mapa para empezar una nueva.';
  }

  return (
    <View>
      <View style={styles.mapa}>
        <WebView
          ref={webview}
          source={{ html }}
          style={styles.webview}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          nestedScrollEnabled
          onMessage={tocar}
          onLoadEnd={() => setListo(true)}
        />
        {!listo ? (
          <View style={styles.superpuesto}>
            <ActivityIndicator size="large" color={Colores.primario} />
          </View>
        ) : null}
      </View>
      <View style={styles.pie}>
        <View style={styles.ayudaFila}>
          {calculando ? <ActivityIndicator size="small" color={Colores.primario} /> : null}
          <Text style={styles.ayuda}>{ayuda}</Text>
        </View>
        {puntos.length > 0 ? (
          <Pressable
            style={styles.borrar}
            onPress={borrar}
            accessibilityRole="button"
            accessibilityLabel="Borrar puntos del mapa"
            hitSlop={8}>
            <MaterialCommunityIcons name="eraser" size={16} color={Colores.error} />
            <Text style={styles.borrarTexto}>Borrar</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  mapa: {
    height: 300,
    borderRadius: Radios.medio,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colores.borde,
    backgroundColor: Colores.fondoAlterno,
  },
  webview: { flex: 1, backgroundColor: Colores.fondoAlterno },
  superpuesto: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colores.fondo,
  },
  pie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Espacios.sm,
    gap: Espacios.sm,
  },
  ayudaFila: { flexDirection: 'row', alignItems: 'center', gap: Espacios.xs, flex: 1 },
  ayuda: { color: Colores.textoSecundario, fontSize: Tipografia.ayuda, flexShrink: 1 },
  borrar: { flexDirection: 'row', alignItems: 'center', gap: Espacios.xs },
  borrarTexto: { color: Colores.error, fontSize: Tipografia.ayuda, fontWeight: '700' },
  error: { color: Colores.error, fontSize: Tipografia.ayuda, marginTop: Espacios.xs },
});
