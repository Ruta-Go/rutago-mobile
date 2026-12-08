# RutaGo · App móvil

Cliente móvil de RutaGo construido con **Expo SDK 58**, React Native, Expo Router y TypeScript. Comparte el backend con la versión web (`rutago-backend`).

## Configuración

1. Instala dependencias:

```bash
npm install
```

2. Copia el ejemplo de entorno y ajusta la URL del backend:

```bash
cp .env.example .env
```

```env
EXPO_PUBLIC_API_URL=https://rutago-backend-a303.onrender.com
```

`EXPO_PUBLIC_API_URL` se incrusta en el bundle (Expo sólo expone variables `EXPO_PUBLIC_`). **Nunca pongas secretos aquí.** El cliente añade `/api` a esta URL.

`EXPO_PUBLIC_OSRM_URL` es opcional: servidor OSRM con el que el formulario de rutas traza el recorrido en el mapa. Sin la variable usa `https://router.project-osrm.org`, igual que la web.

3. Inicia la app:

```bash
npm start
```

## Rutas y sesión

Estructura de `src/app/`:

```
_layout.tsx            Stack raíz: protección por sesión y por rol + bloqueo biométrico
index.tsx              bienvenida; iniciar-sesion, registro y recuperar-password en la raíz
pasajero/              pestañas: buscar · viajes · mapa · perfil
conductor/             pestañas: inicio · viajes · mapa · perfil
admin/                 pestañas: panel · viajes · mapa · usuarios
*.tsx                  pantallas compartidas sobre las pestañas (detalle, notificaciones, formularios)
```

Rutas por rol, lógica por tema: cada rol tiene su carpeta en `app/` con su `_layout.tsx` de pestañas (definidas en `src/constants/navegacion.ts` y dibujadas por `components/navegacion/PestanasRol.tsx` con `expo-router/js-tabs`). Lo que comparten varias rutas vive en `components/<tema>/` (`viajes/`, `perfil/`, `gestion/`).

| Ruta | Acceso | Descripción |
| --- | --- | --- |
| `/` | Público | Bienvenida y selección de rol; enlace "Entrar sin elegir rol" para el administrador. |
| `/iniciar-sesion` | Público | Login con correo y contraseña; valida el rol real contra la selección. |
| `/recuperar-password` | Público | Solicitud de enlace y restablecimiento con `?token=`. |
| `/dashboard` | Autenticado | Redirige al inicio del rol (`/pasajero/buscar`, `/conductor/inicio` o `/admin/panel`). |
| `/pasajero/buscar` | Pasajero | Búsqueda real de rutas, accesos a viajes disponibles y a solicitar viaje. |
| `/pasajero/viajes` | Pasajero | Filtros Mis viajes / Historial sobre `/viajes/me/mis-viajes`; cancelar, bajarse y ubicación en vivo (`viaje:<id>`). |
| `/pasajero/mapa` | Pasajero | Ubicación propia y vehículos de sus viajes activos en vivo. |
| `/conductor/inicio` | Conductor | Inicio con accesos y contador de avisos. |
| `/conductor/viajes` | Conductor | Filtros Disponibles (`/viajes/disponibles`) / En curso / Historial; iniciar, finalizar y cancelar. |
| `/conductor/mapa` | Conductor | GPS real con `expo-location` hacia `/vehiculos/:id/ubicacion`; acepta `?viajeId=`. |
| `/admin/panel` | Administrador | Módulos y conteos de los endpoints reales; cerrar sesión. |
| `/admin/viajes` | Administrador | Filtros Todos / En vivo / Sin conductor / Reportes sobre los 100 viajes más recientes. |
| `/admin/mapa` | Administrador | Flota con ubicación en vivo por sala `vehiculo:<id>`. |
| `/admin/usuarios` | Administrador | Gestión de usuarios (listado, edición y cambio de rol). |
| `/pasajero/perfil`, `/conductor/perfil`, `/mi-perfil` | Autenticado | Datos de la cuenta, cambio de contraseña y cierre de sesión. |
| `/crear-viaje`, `/viajes-disponibles` | Pasajero | Solicitud real y unión a viajes en estado BUSCANDO. |
| `/aceptar-viaje` | Conductor | Aceptación con `vehiculoId` real desde `/vehiculos`. |
| `/gestion`, `/gestion-detalle`, `/crear-notificacion` | Administrador | CRUD por recurso y notificación interna. |
| `/detalle-viaje` | Autenticado | Detalle; el pasajero puede unirse desde aquí. |
| `/notificaciones` | Autenticado | Lista persistida, marca de leído y refresco por WebSocket. |

La sesión se guarda en `expo-secure-store` (`token`, `refreshToken`, `rutago_user`). El interceptor de Axios renueva el access token con `/api/auth/refresh`; si falla, borra **las tres** claves y redirige al login. `Stack.Protected` impide entrar a `(app)` sin sesión y a las carpetas de otro rol. El perfil se toma del backend (no se confía en un rol escrito en el cliente).

**Bloqueo biométrico:** si el dispositivo tiene huella o Face ID, la app pide verificación al abrirse con una sesión guardada y al volver de segundo plano tras 30 s (`components/seguridad/BloqueoBiometrico.tsx`). "Cerrar sesión" borra la sesión completa.

### Deep link de recuperación

El esquema configurado en `app.json` es `rutagomobile`. Para que el correo abra la app directamente, configura en el backend:

```env
PASSWORD_RESET_URL=rutagomobile://recuperar-password
```

Enlace resultante: `rutagomobile://recuperar-password?token=<token>`. Sin esa variable, el backend usa `FRONTEND_URL/recuperar-password` (versión web).

## Contrato de API

- Las respuestas exitosas usan `{ success: true, data: ... }`. Los helpers `extraerDatos` y `extraerLista` (`src/services/api.ts`) hacen el unwrap.
- `GET /api/rutas/destino/:destino` devuelve rutas con `horarios: string[]` (sólo horas). El DTO del backend **no incluye** placa, empresa ni estado del vehículo, por lo que la app no inventa esos datos.
- Un `404` en la búsqueda se trata como “sin resultados”, no como error de red.
- `GET /viajes/me/mis-viajes`, `GET /viajes/disponibles`, `GET /notificaciones`, `GET/PUT /usuarios/me/perfil` y `PUT /usuarios/me/contrasena` son las fuentes reales de las nuevas pantallas. Ninguna usa datos de ejemplo.
- El canal en tiempo real escucha `ws(s)://<backend>/ws?token=<accessToken>` con el token de la sesión. Los eventos `notificacion` y `notificacion_leida` refrescan la lista; si el socket no conecta, la pantalla sigue funcionando con el REST y **no simula** eventos.
- Para el seguimiento, el cliente se suscribe a `viaje:<id>` (validado en backend por propiedad real) y aplica los eventos `ubicacion`. El botón “Abrir mapa” abre OpenStreetMap con las coordenadas reportadas; no se dibuja un bus inventado cuando no hay datos.

## Sin conexión

La app sigue funcionando cuando la red cae y no pierde el trabajo hecho en campo:

- **Lecturas:** `obtenerConCache` (`src/services/offline.ts`) intenta la red primero y, si falla, devuelve la última respuesta real guardada en `SecureStore`. Sin caché propaga el error original; nunca inventa registros.
- **Escrituras:** `mutarConCola` (`src/services/colaOffline.ts`) envía el cambio si hay red y, si no, lo guarda en la cola `rutago_cola_offline` para reenviarlo después.
- **Optimismo:** unirse a un viaje usa `useMutation` (`src/hooks/useMutation.ts`) con `onMutate`/`onError`/`onSettled`: el viaje desaparece de la lista al instante, vuelve si el servidor lo rechaza y queda marcado como pendiente si se guardó sin red. `src/hooks/useSincronizacionUniones.ts` aplica el resultado real de la cola al reconectar.
- **Detección:** `src/services/conexion.ts` escucha el estado del dispositivo con `@react-native-community/netinfo` y dispara la sincronización al recuperar la conexión. También se intenta al arrancar la app, por si quedó trabajo de una sesión anterior.
- **Conflictos:** al encolar, un `PUT` o `PATCH` sobre el mismo recurso reemplaza al pendiente (último en ganar), de modo que sólo se reenvía la posición o el estado más reciente. Al sincronizar se conserva el orden original, se descartan los `4xx` del servidor (validación o conflicto) y se limitan los reintentos a 5 por cambio.
- **Sesión:** `cerrarSesion` vacía la cola para no reenviar cambios de otra cuenta.

Están conectados a la cola el reporte de ubicación del conductor, el marcado de notificaciones como leídas y la unión a un viaje. Las decisiones con efecto inmediato y no repetibles (bajarse o cancelar un viaje) siguen exigiendo red: reenviarlas horas después aplicaría una decisión que ya no es la del usuario.

## Verificación

```bash
npx tsc --noEmit
npm run lint
npm test
npx expo export --platform web --output-dir <ruta-temporal>
```

Todos los comandos pasan sin errores: `npx tsc --noEmit` y `npm run lint` sin hallazgos; `npm test` ejecuta **54 pruebas en 11 suites** (cola offline, conexión, sesión, GPS, notificaciones, biometría y accesibilidad); `npx expo export --platform web` compila **21 bundles** y genera **19 rutas estáticas**. No se generan artefactos dentro del repositorio: la exportación se hace en una ruta temporal.

`.github/workflows/ci.yml` repite `npm ci`, `npx tsc --noEmit`, `npm run lint`, `npm test` y la exportación del bundle web en pushes y PRs de `feature-ASEG1999`, `dev` y `main`. El build/submit con EAS queda pendiente de credenciales de Expo.

## Publicación con EAS

El proyecto ya está enlazado a Expo (`owner` y `extra.eas.projectId` en `app.json`). `eas.json` define tres perfiles, todos contra el backend de Render:

| Perfil | Para qué | Resultado |
|---|---|---|
| `development` | Probar push y GPS en segundo plano | APK/IPA con cliente de desarrollo |
| `preview` | Repartir al equipo | APK instalable (Android) |
| `production` | Tiendas | AAB (Play Store) / IPA (App Store) |

**Versiones:** `version` de `app.json` es la versión visible (1.0.0). El número de compilación (`versionCode` / `buildNumber`) lo lleva EAS (`appVersionSource: "remote"`) y el perfil `production` lo sube solo en cada build; no se escribe en `app.json`.

**Certificados y firma (una sola vez, con la cuenta de Expo del proyecto):**

```bash
npx eas-cli@latest login
npx eas-cli@latest credentials
```

- **Android:** EAS genera y guarda el keystore en el primer `build`. No lo borres: Play Store solo acepta actualizaciones firmadas con la misma clave.
- **iOS:** requiere una cuenta de Apple Developer de pago; EAS crea el certificado de distribución y el perfil de aprovisionamiento al iniciar sesión con ella. `ios.config.usesNonExemptEncryption: false` evita el trámite de cifrado en cada envío.

**Antes de compilar:**

- `development`: reinstala el cliente de desarrollo (`npx expo install expo-dev-client`); se quitó para seguir usando Expo Go.
- Push en Android: falta `google-services.json` de Firebase (`android.googleServicesFile` en `app.json`) y la clave FCM V1 subida a EAS.
- Confirma `EXPO_PUBLIC_API_URL` en el perfil y `PASSWORD_RESET_URL` en el backend con la URL elegida.

```bash
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile production --platform android
npx eas-cli@latest submit --profile production --platform android
```

## Sprints y cierre

Consulta [`SPRINTS.md`](SPRINTS.md) para el resumen cross-repo, commits, evidencia de pruebas y riesgos pendientes.

## Funciones pendientes (sin simular éxito)

- Publicación de nuevos viajes y panel administrativo desde la app: siguen en la versión web; el móvil ya gestiona viajes propios, solicitudes, perfil y notificaciones internas con datos reales.
- Mapa embebido dentro de la app y push del sistema operativo: las coordenadas en vivo y la apertura del mapa externo ya funcionan con datos reales; el mapa nativo integrado requiere una dependencia adicional y el push requiere proveedor externo.
- CI/CD con EAS build/submit (requiere cuenta y credenciales de Expo).
