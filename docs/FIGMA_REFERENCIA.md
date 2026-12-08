# Referencia de diseño para Figma (espejo de la app)

Fuente de verdad: `src/constants/tema.ts`, `src/constants/navegacion.ts` y los
estilos de cada pantalla. Todo está extraído del código real: si Figma y la app
difieren, gana este documento.

> **Detalle pantalla por pantalla** (textos, botones, opciones, estados vacíos e
> iconos de las 26 pantallas): ver [`INVENTARIO_PANTALLAS.md`](INVENTARIO_PANTALLAS.md).

## 1. Color

| Token | Hex | Uso en la app |
| --- | --- | --- |
| `primario` | `#087A35` | Verde RutaGo: botones, íconos activos, acentos |
| `primarioPresionado` | `#065F28` | Verde al tocar un botón |
| `primarioSuave` | `#E7F4EC` | Fondos suaves verdes (campana, accesos) |
| `secundario` | `#FFD900` | Amarillo: borde de botón secundario, selección |
| `secundarioPresionado` | `#E6C200` | Amarillo al tocar / borde de chip seleccionado |
| `secundarioSuave` | `#FFF9CC` | Fondo amarillo suave (botón secundario) |
| `sobreSecundario` | `#1F2937` | Texto sobre amarillo |
| `carbon` | `#374151` | Texto de datos, pin de pasajero |
| `carbonPresionado` | `#1F2937` | Presionado |
| `texto` | `#1F2937` | Texto principal |
| `textoSecundario` | `#6B7280` | Texto secundario, íconos inactivos |
| `textoTerciario` | `#9CA3AF` | Texto de ayuda |
| `borde` | `#D1D5DB` | Bordes de controles |
| `bordeSuave` | `#E5E7EB` | Bordes de tarjetas, separadores, borde superior de la barra de pestañas |
| `fondo` / `blanco` | `#FFFFFF` | Fondo general |
| `exito` | `#087A35` | Éxito (mismo verde) |
| `exitoSuave` / `exitoTexto` | `#DCFCE7` / `#166534` | Pastilla de éxito |
| `error` | `#DC2626` | Errores, pin de fin de ruta |
| `errorSuave` | `#FEE2E2` | Fondo de error |
| `advertencia` / `advertenciaSuave` | `#FFD900` / `#FFF9CC` | Avisos |
| `alerta` / `alertaSuave` / `alertaTexto` | `#C2410C` / `#FFEDD5` / `#9A3412` | Aviso de sin conexión (naranja) |
| `info` / `infoSuave` / `infoTexto` | `#2563EB` / `#DBEAFE` / `#1D4ED8` | Información (azul) |
| `negro` | `#111827` | Fondo de modal oscuro / bus |
| Ruta en el mapa | `#F5B700` | Trazo de polylinea Leaflet |

## 2. Tipografía

| Rol | Tamaño | Peso habitual | Uso |
| --- | --- | --- | --- |
| Encabezado de pantalla | **24** (`titulo + 4`) | 800 | `EncabezadoPestana` |
| `titulo` | 20 | 700–800 | Títulos de tarjeta y modales |
| `subtitulo` | 18 | 700 | Subtítulos de sección |
| `boton` | 16 | 700 | Texto de botón |
| `cuerpo` | 15 | 400–700 | Texto corrido, datos |
| `etiqueta` | 13 | 400–700 | Etiquetas, subtitulo del encabezado, chips |
| `ayuda` | 12 | 400–600 | Ayuda, etiquetas de la barra de pestañas (600) |

Color de texto: principal `#1F2937`, secundario `#6B7280`, terciario `#9CA3AF`.

## 3. Espaciado, radios y alturas

**Espaciado (4-base):** `xs 4` · `sm 8` · `md 12` · `lg 16` · `xl 20` · `xxl 24` · `xxxl 30` · `enorme 32`.

**Radios:** `pequeño 6` · `medio 8` · `grande 12` · `extra 16` · `círculo 999`.
*(Las tarjetas de lista usan 15 y los chips 999.)*

**Alturas:** `input 44` · `botón pequeño 36` · `botón mediano 44` · `botón grande 52`.
*(El botón principal de búsqueda usa 50.)*

## 4. Sombras

| Elemento | Sombra |
| --- | --- |
| Tarjeta | offset `(0, 2)`, opacidad 0.08, radio 8, elevation 3 |
| Modal | offset `(0, 8)`, opacidad 0.2, radio 24, elevation 12 |

## 5. Barra de pestañas (menú inferior) por rol

Estilo común: fondo `#FFFFFF`, borde superior `#E5E7EB`, ícono activo `#087A35`,
ínactivo `#6B7280`, etiqueta 12 px peso 600.

**Pasajero** (ruta inicial `/pasajero/buscar`):

| Pestaña | Título | Ícono (MaterialCommunityIcons) |
| --- | --- | --- |
| `buscar` | Buscar | `magnify` |
| `viajes` | Mis viajes | `car-outline` |
| `mapa` | Mapa | `map-outline` |
| `perfil` | Perfil | `account-outline` |

**Conductor** (ruta inicial `/conductor/inicio`):

| Pestaña | Título | Ícono |
| --- | --- | --- |
| `inicio` | Inicio | `home-outline` |
| `viajes` | Viajes | `steering` |
| `mapa` | Mapa | `map-outline` |
| `perfil` | Perfil | `account-outline` |

**Administrador** (ruta inicial `/admin/panel`):

| Pestaña | Título | Ícono |
| --- | --- | --- |
| `panel` | Panel | `view-dashboard-outline` |
| `viajes` | Viajes | `car-multiple` |
| `mapa` | Mapa | `map-outline` |
| `usuarios` | Usuarios | `account-group-outline` |

## 6. Pantallas por rol (nombres sugeridos de frame en Figma)

**Comunes (sin rol):** Bienvenida (`index`), Iniciar sesión, Crear cuenta,
Recuperar contraseña, Notificaciones, Mi perfil, Detalle de viaje, Viajes
disponibles, Solicitar viaje (`crear-viaje`), Gestión, Detalle de gestión,
Panel (`dashboard`).

**Pasajero:** Buscar viajes (*"Buscar viajes" / "Encuentra un viaje que se
adapte a tu destino"*) · Mis viajes (*"Mis viajes" / "Viajes en los que
participas"*) · Mapa (*"Mapa" / "Tu ubicación y los vehículos de tus viajes"*)
· Perfil.

**Conductor:** Inicio · Viajes (*"Viajes" / "Solicitudes y recorridos
asignados"*) · Mapa (*"Mapa" / "Reporta la ubicación real del vehículo a tus
pasajeros"*) · Perfil.

**Administrador:** Panel de gestión (*subtítulo = nombre del rol*) · Viajes ·
Mapa de flota (*"Mapa de flota" / "N de M vehículos con ubicación"*) ·
Usuarios.

**Encabezado común de cada pestaña:** título 24/800 `#1F2937`, subtítulo 13
`#6B7280` debajo, y a la derecha un botón circular de 42 px con fondo
`#E7F4EC` e ícono de campana `bell-outline` 22 px en `#087A35`.

## 7. Componentes base

| Componente | Especificación |
| --- | --- |
| Botón primario | alto 50, radio 10, fondo `#087A35`, texto 16/700 blanco; presionado `#065F28`; deshabilitado opacidad 0.7 |
| Botón secundario | alto 46, radio 10, borde 1 `#FFD900`, fondo `#FFF9CC`, texto 14/800 `#1F2937` |
| Botón de acceso (inicios) | flex 1, padding vertical 12, radio 8, fondo `#E7F4EC`, texto 13/700 `#087A35` |
| Tarjeta | borde 1 `#E5E7EB`, radio 16, padding 20, fondo blanco |
| Tarjeta de resultado | borde 1 `#E5E7EB`, radio 15, padding 18 |
| Chip de origen/destino | radio 999, padding 14×10, borde 1 `#087A35`, texto 13/700; **seleccionado** fondo `#FFD900`, borde `#E6C200` |
| Estado vacío | fondo `#E6F4EC`, radio 15, título `#087A35` 800, texto `#687385` centrado |
| Separador | alto 1, `#E5E7EB`, margen vertical 14 |
| Fila de lista (tarjeta) | borde 1 `#E5E7EB`, radio 12, padding 12; título 15/700 `#087A35`, dato 14 `#374151` |

## 8. Mapa

Leaflet embebido (OpenStreetMap): trazo de ruta amarillo `#F5B700` grosor 5,
pines SVG (verde inicio `#087A35`, rojo fin `#DC2626`), vehiculo = ícono de
bus en círculo `#374151` con ícono `#FFD900`, zonas/polígonos con relleno
`#087A35` al 12 % de opacidad y borde de 2 px.

## 9. Cómo cotejar pantalla por pantalla

1. Abre la app en tu celular con Expo Go (link del túnel) o en el navegador.
2. Navega cada pestaña de cada rol y compara frame a frame con Figma.
3. Usa este documento para los valores exactos (color, tamaño, peso) que la
   captura no muestra.
