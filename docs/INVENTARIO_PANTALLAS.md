# Inventario de pantallas RutaGo (especificación para Figma)

Inventario completo extraído del código real de `rutago-mobile`: rutas Expo
Router bajo `src/app`. Todas las rutas usan `headerShown: false`; cada pantalla
dibuja su propio encabezado. Complementa [`FIGMA_REFERENCIA.md`](FIGMA_REFERENCIA.md)
(tokens y menús) con el detalle pantalla por pantalla.

---

## 0. SECCIÓN COMPARTIDA (diseño y componentes)

### 0.1 Tokens (`src/constants/tema.ts`)

- **Marca oficial**: verde `#087A35`, amarillo `#FFD900`, blanco.
- **Colores clave**: primario `#087A35`, primarioPresionado `#065F28`, primarioSuave `#E7F4EC`, secundario `#FFD900`, secundarioPresionado `#E6C200`, secundarioSuave `#FFF9CC`, carbon `#374151`, texto `#1F2937`, textoSecundario `#6B7280`, textoTerciario `#9CA3AF`, borde `#D1D5DB`, bordeSuave `#E5E7EB`, error `#DC2626` (suave `#FEE2E2`), éxito `#087A35` (suave `#DCFCE7`), alerta `#C2410C` (suave `#FFEDD5`), info `#2563EB` (suave `#DBEAFE`), negro `#111827`.
- **Radios**: 6 / 8 / 12 / 16 / 999 (círculo).
- **Espacios**: 4, 8, 12, 16, 20, 24, 30, 32.
- **Alturas**: input 44, botón pequeño 36, mediano 44, grande 52.
- **Tipografía**: título 20, subtítulo 18, cuerpo 15, etiqueta 13, ayuda 12, botón 16.
- **Sombras**: tarjeta (0/2, op 0.08, r 8, elev 3); modal (0/8, op 0.2, r 24, elev 12).
- **Hex hardcodeados recurrentes**: `#202936` (títulos), `#687385` (descripciones), `#E6F4EC` (selección/vacíos), `#F3F4F6` (fondo gris), `#F9FAFB`, `#F3F8F5` (bloques de ubicación).

### 0.2 Estructura global (`src/app/_layout.tsx`)

- Franja de identidad superior: **4 px `#FFD900`** en toda la app.
- `AvisoConexion` (franja global): "Sin conexión / Los datos mostrados pueden estar desactualizados." (naranja `#FFEDD5`), "Sincronizando / Enviando N operaciones pendientes…" (azul `#DBEAFE`), "Todo sincronizado / La información está al día." (verde `#DCFCE7`); punto de 8 px + títulos 13 px/700.
- `Toast` flotante arriba (máx. 420 px, radio 12): tipos éxito `#087A35` icono `check`, error `#DC2626` `exclamation-thick`, advertencia `#FFD900` texto negro, info `#2563EB` `information-variant`; mensaje 15 px/600.
- `BloqueoBiometrico` (overlay): círculo 84 px verde con icono `fingerprint`/`face-recognition` (42 px blanco), título **"RutaGo está bloqueada"** (20 px/800), texto **"Confirma tu identidad para continuar con tu sesión."**, botón **"Desbloquear con biometría"** / "Verificando..." (verde, 44+), link rojo **"Cerrar sesión"**.

### 0.3 Componentes compartidos

- **`EncabezadoPestana`**: fila con `titulo` (24 px / weight 800 / `#1F2937`), `subtitulo` opcional (13 px / `#6B7280`) y botón circular derecha de 42×42, radio 999, fondo `#E7F4EC` con icono **`bell-outline`** (22 px, `#087A35`) → navega a `/notificaciones`.
- **`FiltroSegmentado`**: chips horizontales. Opción inactiva: fondo blanco, borde 1 px `#D1D5DB`, radio 999, padding 16×8, texto 13 px/700 `#6B7280`. Activa: fondo y borde `#087A35`, texto blanco. Gap 8.
- **`ConfirmModal`/`Modal`**: overlay `rgba(17,24,39,0.55)`, tarjeta ancho máx. 400, radio 16, padding 30, sombra modal. Título 18 px/800 centrado, mensaje 15 px `#6B7280` centrado (lh 22). Acciones en fila (gap 12, flex 1): izquierda **contorno** ("Cancelar"), derecha **primario** (verde) o **peligro** (rojo `#DC2626`) para destructivas.
- **`Button`**: alturas 36/44/52, radio 8, texto weight 700 (16 px mediano). Variantes: primario (verde/blanco), secundario (amarillo/`#1F2937`), contorno (blanco/texto/borde `#D1D5DB`), texto (transparente/verde), peligro (rojo/blanco). Presionado opacidad 0.85; inactivo 0.5.
- **`Input`**: etiqueta 13 px/700 `#1F2937` + asterisco rojo, caja min-height 44, radio 8, borde 1 px (`#D1D5DB`; foco `#087A35`; error `#DC2626`), placeholder `#9CA3AF`, texto 15 px. Ojo de contraseña (Ionicons `eye-outline`/`eye-off-outline`, 22 px verde). Error 12 px rojo; ayuda 12 px `#6B7280`.
- **`Card`**: radio 16, fondo blanco, variantes elevada (sombra tarjeta) / plana / contorno (borde `#E5E7EB`), padding por defecto 30.
- **`Marca`**: logo `rutago-logo.png` + texto "**Ruta**" verde 900 + "**Go**" `#E6C200`; tamaños pequeño (logo 32 / texto 20) y grande (logo 52 / texto 24; vertical logo 84 / texto 27); subtítulo opcional 13 px/800 letterSpacing 1 `#E6C200`.
- **`SkeletonLista`** (3 variantes): tarjeta blanca radio 12, borde `#E5E7EB`, padding 16, barras `#D1D5DB` (pulso 0.6↔1). Líneas: lista 80%/65%, tarjeta 70%/45%/85%/45%, detalle 75%/50%/90%/60%/90%.
- **`PestanasRol`** (tab bar inferior): fondo blanco, borde superior `#E5E7EB`, activo `#087A35`, inactivo `#6B7280`, label 12 px/600. Ver iconos por rol en `FIGMA_REFERENCIA.md` §5.
- **`RefreshControl`** pull-to-refresh: `#087A35` en pantallas de lista.
- **Bloques vacíos estándar**: tarjeta `#E6F4EC`, radio 15, padding 25, icono 38 px verde, título 16 px/800 `#087A35`, texto 13 px `#687385` centrado lh 20.
- **Estándar de "pantalla con Marca"**: fondo blanco, contenido padding 24 / paddingTop 65 / paddingBottom 40; enlace **"Volver"/"Volver al inicio"** (`arrow-left` 18 px verde + texto 15 px/700 `#087A35`); título 27 px/800 `#202936` (marginTop 16); descripción 14 px `#687385` lh 20; botón primario verde radio 10 paddingVertical 13–14, texto blanco 15 px/700.

---

## PANTALLAS RAÍZ (`src/app`)

### 1. `index.tsx` → `/` (Bienvenida / selección de rol)

- **Header**: banner amarillo `#FFD900` radio 8, texto **"RutaGo · Elige tu rol"** (13 px/900 verde, letterSpacing 0.5).
- **Layout**: `Marca` grande vertical con subtítulo **"Transporte"** → foto (`unipacifico-buenaventura.jpg`, alto 210, radio 16) con overlay inferior `rgba(8,122,53,0.82)` y textos **"Universidad del Pacífico"** (18/800 blanco) y **"Buenaventura · Colombia"** (12 px amarillo) → crédito **"Foto: Albert Torres Bonilla / Wikimedia Commons · CC BY-SA 4.0"** (10 px, derecha, `#9CA3AF`) → título **"Selecciona tu rol"** (26 px/900) → subtítulo **"Elige cómo quieres usar RutaGo. Tu cuenta real se validará al entrar."** (15 px, lh 21) → 2 tarjetas de rol → botón **"Continuar"** → link **"¿Eres administrador? Entrar sin elegir rol"** → pie **"Movilidad real entre los barrios de Buenaventura y la Universidad"**.
- **Opciones de rol** (tarjeta fila: radio 12, borde 2 px `#087A35` con borde izquierdo 6 px `#FFD900`; seleccionada: fondo `#FFD900`, borde `#E6C200`): icono en caja 44×44 radio 8 (verde, o blanco si activa) + título 18 px/800 + descripción 12 px:
  - `account-outline` **"Pasajero"** / "Busca y toma tu viaje"
  - `steering` **"Conductor"** / "Conduce y reporta tu ruta"
  - Si activa aparece **`check-circle`** (22 px verde) a la derecha.
- **Botones**: "Continuar" (min-height 54, verde, radio 8, texto 16/800 blanco + `arrow-right` 20 px; deshabilitado opacidad 0.45); link de acceso directo (verde 13/700 subrayado).

### 2. `iniciar-sesion.tsx` → `/iniciar-sesion`

- **Header**: `Marca` vertical + lema **"Tu camino, más fácil"** (14 px `#6B7280`).
- **Card** (padding 30): título **"¡Bienvenido!"** (27 px/800) → subtítulo **"Ingresa a tu cuenta para continuar"** o **"Ingresa con tu cuenta de {Pasajero|Conductor} para continuar"** (15 px) → `Input` **"Correo electrónico"** * (placeholder `tucorreo@ejemplo.com`) → `Input` **"Contraseña"** * (placeholder "Ingresa tu contraseña", con ojo) → link derecho **"¿Olvidaste tu contraseña?"** (verde 13/600) → `Button` **"Iniciar sesión"** (primario) → fila centrada **"¿No tienes una cuenta? "** + **"Regístrate"** (verde 13/800).
- **Pie**: **"RUTA GO · Movilidad para todos"** (12 px `#9CA3AF`).
- Errores inline: "Ingresa tu correo electrónico" / "Ingresa un correo electrónico válido" / "Ingresa tu contraseña". Toast éxito: "Sesión iniciada correctamente".

### 3. `registro.tsx` → `/registro`

- Link superior **"Volver al inicio"** (`arrow-left` 18 verde, texto 13/700).
- **Card**: `Marca` → título **"Crea tu cuenta"** (25 px/800) → subtítulo **"El registro público crea una cuenta de Pasajero. Los otros roles los asigna el administrador."** (15 px lh 21).
- **Inputs** (todos con `*` excepto teléfono): **Nombres** ("Tus nombres"), **Apellidos** ("Tus apellidos"), **Correo electrónico** ("tucorreo@ejemplo.com"), **Teléfono (opcional)** ("300 000 0000"), **Contraseña** ("Mínimo 8 caracteres, letra y número"), **Confirmar contraseña** ("Repite la contraseña"). Margen entre campos 16.
- **Botón**: **"Crear cuenta"** (primario). Fila: **"¿Ya tienes cuenta? "** + **"Inicia sesión"** (verde 13/800).
- Errores: "Escribe tus nombres." / "Escribe tus apellidos." / "Ingresa un correo válido." / "Las contraseñas no coinciden."

### 4. `recuperar-password.tsx` → `/recuperar-password` (4 estados en una pantalla)

- **"Volver al inicio"** + Card. Título **"Recuperar contraseña"** (24 px/800) o **"Restablecer contraseña"** (con `?token=`).
- Subtítulo sin token: **"Te enviaremos un enlace para restablecer tu contraseña con el proveedor configurado en el servidor."**; con token: **"Elige una nueva contraseña para tu cuenta RutaGo."**
- **Estado solicitud**: `Input` **"Correo electrónico"** * + botón **"Enviar instrucciones"**.
- **Estado verificación**: spinner grande verde + **"Validando el enlace con el servidor..."**.
- **Token inválido**: texto rojo **"El enlace no es válido o ya expiró. Solicita uno nuevo para continuar."** + botón **"Solicitar nuevo enlace"**.
- **Estado restablecer**: aviso **"Enlace vigente hasta: {fecha}"** (12 px) + `Input` **"Nueva contraseña"** * (ayuda "8 caracteres mínimo, con al menos una letra y un número.") + **"Confirmar contraseña"** * + botón **"Guardar contraseña"**.
- **Estado listo**: mensaje centrado (caja radio 8, padding 12) **"Revisa tu correo para continuar con el enlace de recuperación."** o **"Tu contraseña fue actualizada. Ya puedes iniciar sesión."** + botón **"Ir al inicio"**.

### 5. `dashboard.tsx` → `/dashboard`

- Solo redirección: `<Redirect>` a `/pasajero/buscar`, `/conductor/inicio` o `/admin/panel` según rol (o `/` si no hay sesión). Sin UI propia.

### 6. `gestion.tsx` → `/gestion?recurso=<clave>` (re-exporta `src/components/gestion/ListaGestion.tsx`)

- **Admin-only** (si no, estado centrado **"Recurso no disponible"** + botón **"Volver"**).
- **Header** (sin `recursoFijo`): link **"Volver"** (a `/admin/panel`) + `Marca` + título = `config.titulo` (**Usuarios / Conductores / Pasajeros / Vehículos / Rutas / Horarios / Viajes / Comunas / Barrios**, 27 px/800 `#202936`) + descripción **"Datos consultados directamente a {endpoint}."** (14 px `#687385`).
- **Buscador**: `TextInput` radio 10 borde `#D1D5DB` (placeholder **"Buscar {singular}"** color `#9CA3AF`) + botón texto **"Buscar"** (verde 13/700).
- **Botón primario**: **"+ Nuevo {singular}"** (verde radio 10, paddingY 13).
- **Contador**: **"N registros"** (13 px `#687385`).
- **Tarjetas de registro** (borde 1 px `#E5E7EB`, radio 13, padding 15, marginBottom 10): **"#id"** (verde 800) + columnas de texto (14 px `#374151`) + acciones en fila: **"Editar"** (contorno verde radio 8, 13/700) y **"Eliminar"** (contorno `#B91C1C`; "Eliminando..." durante carga).
- **Empty state**: caja `#F3F4F6` radio 12 padding 20 → **"No hay registros"** (800 `#374151`) + **"Prueba con otro término de búsqueda."** o **"Los datos aparecerán aquí cuando existan en el backend."** (13 px `#6B7280`).
- **Modal**: **"Eliminar {singular}"** / **"¿Eliminas el registro #id? Esta acción no se puede deshacer."** / botones "Cancelar" + **"Eliminar"** (peligro).
- Skeleton: 3 tarjetas.

### 7. `gestion-detalle.tsx` → `/gestion-detalle?recurso=&id=` (Formulario CRUD admin)

- **Header**: **"Volver"** + `Marca` + título **"Nuevo {singular}"** o **"Editar {singular}"** (27/800) + descripción **"Los datos se envían a {endpoint}."**.
- **Formulario**: campos dinámicos (etiqueta 14 px/700 `#374151` + " *" si requerido). `TextInput` radio 10 borde `#D1D5DB`, padding 14×12, placeholder `#9CA3AF`; campos de opciones son **chips** (radio 8, borde `#D1D5DB`, padding 8×12; seleccionados borde `#087A35` fondo `#E6F4EC` texto `#065F33`/700). Vacío de opciones: **"No hay opciones disponibles para este campo."** (rojo `#B91C1C` 13 px).
- **Botón**: **"Guardar {singular}"** (verde radio 10 paddingY 14, texto blanco 15/700; spinner blanco al guardar).
- **Estados**: centrados **"Formulario no disponible"** y **"Acceso restringido"** + **"Tu rol no puede modificar este recurso."** + botón **"Volver"**.
- Errores: "Este campo es obligatorio." / "Ingresa un correo válido." / "Debe ser un número válido." / "Selecciona una opción disponible." / "Usa una fecha válida (AAAA-MM-DD)." / "Usa una hora válida (HH:mm)." / "Máximo N caracteres."

### 8. `viajes-disponibles.tsx` → `/viajes-disponibles` (Pasajero)

- **Header**: **"Volver"** + `Marca` + título **"Viajes disponibles"** (27/800) + descripción **"Viajes con conductor, vehículo y cupos libres a los que todavía no te has unido."** (14 px).
- **Botón primario**: **"Solicitar un viaje nuevo"** → `/crear-viaje`.
- **Aviso pendiente offline** (si hay): caja `#FFF7E6` borde `#F0C36D` radio 12 → título **"N solicitudes esperando conexión"** (`#8A5A00` 14/800) + **"Las guardamos en el dispositivo y se enviarán solas al recuperar la red."** (`#4B5563` 13 px).
- **Avisos de error**: caja `#FDECEC` borde `#E7A3A3` → **"No se pudo sincronizar"** (`#9B1C1C` 14/800) + detalle + botón texto **"Descartar"** (`#9B1C1C` 13/800).
- **Tarjeta de viaje** (borde `#E5E7EB`, radio 15, padding 18, marginTop 20): cabecera con nombre de ruta (verde 17/800) + **chip de estado** (fondo `#E6F4EC`, radio 10, 11 px/700 `#202936`); líneas 14 px `#374151`: **"Viaje #id"**, **"Horario: hh:mm"**, **"Conductor: …"**, **"Vehículo: placa"**, **"Cupos libres: N de M"**; botón **"Unirme a este viaje"** (verde radio 10 paddingY 12; spinner blanco).
- **Empty**: `bus` 38 px verde + **"No hay viajes disponibles"** + **"Cuando un conductor acepte un viaje con cupos libres, aparecerá aquí."**
- **Modal**: **"¿Te unes a este viaje?"** / "Viaje #id. Ocuparás un cupo del vehículo." / "Cancelar" + **"Unirme"**.

### 9. `crear-viaje.tsx` → `/crear-viaje` (Solicitar viaje, pasajero)

- **Header**: **"Volver"** + `Marca` + título **"Solicitar viaje"** + descripción **"Elige una ruta y un horario reales del sistema."**
- **Sección "1. Ruta"** (17 px/800 `#202936`): chips-radio de rutas (borde `#E5E7EB` radio 12, padding 14; seleccionada borde `#087A35` fondo `#E6F4EC` texto `#065F33`/700). Vacío: **"No hay rutas registradas. Un administrador debe crearlas primero."**
- **Sección "2. Horario"**: opciones **"Salida hh:mm · cada N min"**. Vacíos: **"Selecciona primero una ruta."** / **"Esta ruta no tiene horarios registrados."** Error: **"Selecciona una ruta y un horario."**
- **Sección "3. Precio estimado (opcional)"**: `Input` placeholder **"Ej. 8500"**. Error: **"Ingresa un precio positivo o deja el campo vacío."**
- **Caja Resumen** (`#F9FAFB` radio 12 padding 14): **"Resumen"** (800) + etiqueta de ruta + **"Horario: hh:mm | sin seleccionar"**.
- **Botón**: **"Enviar solicitud"** (verde radio 10 paddingY 14; spinner). Éxito → `/pasajero/viajes`.

### 10. `aceptar-viaje.tsx` → `/aceptar-viaje?viajeId=` (Conductor)

- **Header**: **"Volver"** + `Marca` + título **"Aceptar viaje"** + descripción **"Selecciona un vehículo real para que los pasajeros puedan seguir tu ubicación."**
- **Tarjeta de solicitud** (borde `#E5E7EB` radio 15 padding 18): nombre de ruta (verde 17/800) + **"Solicitud #id"**, **"Horario: …"**, **"Pasajeros: N"** (14 px `#374151`).
- **Subtítulo "Vehículos registrados"** (17/800): opciones apiladas (borde `#E5E7EB` radio 12 padding 14; seleccionada `#087A35`/`#E6F4EC`, título `#065F33`): **placa** (15/800) + **"marca · modelo · color"** + **"Estado: …"** (13 px `#687385`). Vacío: **"No hay vehículos registrados. Pide a un administrador o entidad que los cree antes de aceptar."** Error: **"Selecciona el vehículo que usarás."**
- **Botón**: **"Confirmar aceptación"** (verde radio 10 paddingY 14; deshabilitado si no hay vehículos). Éxito → `/conductor/viajes`.

### 11. `detalle-viaje.tsx` → `/detalle-viaje?viajeId=`

- **Header propio** (fila, fondo blanco, paddingTop 52): back **"‹"** (30 px `#1F2937`) + título **"Viaje #id"** (20/800). Vuelve a `/notificaciones`.
- **Cuerpo** con fondo `#F3F4F6`, padding 20:
  - **Chip de estado**: fondo `#E7F4EC`, texto `#087A35` 12/800, radio 999, padding 10×4.
  - **Campos** (etiqueta 11 px/600 `#6B7280` uppercase letterSpacing 0.5 + valor 15 px `#1F2937`, marginBottom 14): **RUTA** ("origen → destino"), **SALIDA**, **CONDUCTOR**, **VEHÍCULO**, **PASAJEROS** ("N de M"), **PRECIO** ("$ 8.500" o "Por definir").
  - **Barra de estado** (radio 10, padding 14; activa `#E7F4EC` borde `#CBE7D5`): punto de 8 px (`#9CA3AF` → `#087A35`) + texto **"Viaje en curso · ubicación en vivo en Mis viajes"** / **"Conductor asignado · esperando la salida"** / etiqueta de estado (13 px).
  - **Botón verde** **"Unirse al viaje"** (o **"Solicitud guardada · se enviará con conexión"** si pendiente offline).
  - Aviso **"Este viaje ya no tiene cupos disponibles."** (13 px centrado).
  - **Botón rojo** **"Salir del viaje"** o **"Cancelar viaje"** (`#EF4444` radio 10 paddingY 14, texto blanco 15/700).
- **Modales** (3): "¿Cancelar el viaje?" / "Esta acción no se puede deshacer." / **"Conservar"** + **"Cancelar viaje"** (peligro); "Salir del viaje" / "Eres el único pasajero… se cancelará la solicitud." o "Los demás pasajeros seguirán en el viaje." / **"Volver"** + **"Salir del viaje"** (peligro); "¿Te unes a este viaje?" / **"Unirme"**.
- Error: caja `#FEE2E2` radio 12 con texto `#DC2626` 14 px.

### 12. `notificaciones.tsx` → `/notificaciones`

- **Header** (fila): título **"Notificaciones"** (22/800 `#1F2937`) + link **"Marcar todas como leídas"** (verde 13/600, solo si hay no leídas; spinner verde).
- **Cuerpo** fondo `#F3F4F6`, padding 16 / paddingTop 56.
- **Tarjeta de aviso** (fila, blanco, radio 10, padding 14×12, sombra 0/1 op .05; **no leída**: fondo `#E7F4EC`): círculo de color 36 px (según tipo) + título (15/700 `#1F2937`, 1 línea) + mensaje (13 px `#4B5563`, 2 líneas) + tiempo relativo (11 px `#9CA3AF`) + punto verde de 8 px "Sin leer". Título fallback **"Aviso de RutaGo"**, mensaje **"Sin detalle"**. Toca → marca leída y abre `/detalle-viaje`.
- **Empty**: tarjeta blanca radio 12 → **"No hay notificaciones"** (16/800) + **"Los cambios de estado de tus viajes aparecerán aquí automáticamente."** (13 px centrado).

### 13. `mi-perfil.tsx` → `/mi-perfil` (re-exporta `src/components/perfil/PerfilUsuario.tsx`)

### 14. `crear-notificacion.tsx` → `/crear-notificacion` (Solo admin)

- Si no es admin: estado centrado **"Acceso restringido"** + **"Sólo un administrador puede enviar notificaciones internas."** + botón **"Volver"**.
- **Header**: **"Volver"** + `Marca` + título **"Enviar notificación"** + descripción **"La notificación se guarda en la base de datos y se difunde por WebSocket al usuario seleccionado."**
- **Campo "Usuario destinatario *"**: `TextInput` radio 10 (placeholder **"Buscar por correo o nombre"**) + lista radio de destinatarios (borde `#E5E7EB` radio 10 padding 10×12; seleccionada borde verde fondo `#E6F4EC`): correo (14/700 `#1F2937`) + **"nombre · rol"** (12 px `#6B7280`). Vacío: **"Ningún usuario coincide con la búsqueda."** Error: **"Selecciona un usuario."**
- **"Viaje relacionado (opcional)"**: chips incl. **"Sin viaje"** + viajes remotos.
- **"Tipo *"**: chips **`sistema` · `viaje` · `administracion`** (seleccionado verde/800).
- **"Título *"** (máx. 150) y **"Mensaje *"** (multiline, minHeight 100, máx. 1000).
- **Botón**: **"Enviar notificación"** (verde radio 10). Errores: "Escribe un título de 2 a 150 caracteres." / "Escribe un mensaje de 2 a 1000 caracteres." Éxito → `/admin/panel`.

---

## `src/app/admin`

### 15. `admin/panel.tsx` → `/admin/panel`

- **Header**: `EncabezadoPestana` título **"Panel de gestión"**, subtítulo = nombre del rol (p. ej. "Administrador").
- **Rejilla de módulos** (lista vertical; tarjeta borde `#E5E7EB` radio 15 padding 17 marginBottom 12, icono 26 px verde, título 17/800 `#202936`, descripción 13 px `#687385`, conteo **"N registrados"** verde 13/700):

  | Icono | Título | Descripción | Ruta |
  |---|---|---|---|
  | `account-group` | Usuarios | Cuentas, roles y estado | `/admin/usuarios` |
  | `card-account-details` | Conductores | Licencias y estados | `/gestion?recurso=conductores` |
  | `ticket-account` | Pasajeros | Datos y documentos | `/gestion?recurso=pasajeros` |
  | `bus` | Vehículos | Placas, estados y GPS | `/gestion?recurso=vehiculos` |
  | `map-marker-path` | Rutas | Orígenes y destinos reales | `/gestion?recurso=rutas` |
  | `clock-outline` | Horarios | Salidas y frecuencias | `/gestion?recurso=horarios` |
  | `car` | Viajes | Estados y asignaciones | `/gestion?recurso=viajes` |
  | `map-marker` | Comunas | Catálogo de ubicación | `/gestion?recurso=comunas` |
  | `home-group` | Barrios | Catálogo de ubicación | `/gestion?recurso=barrios` |
  | `bell-outline` | Enviar notificación | Aviso interno real por usuario | `/crear-notificacion` |
  | `account` | Mi perfil | Datos de tu cuenta y contraseña | `/mi-perfil` |

- **Botón inferior**: **"Cerrar sesión"** (contorno rojo radio 8, texto `#DC2626` 16/700).

### 16. `admin/viajes.tsx` → `/admin/viajes`

- **Header**: `EncabezadoPestana` **"Viajes"**, subtítulo **"N viajes registrados"** o **"Seguimiento general"**.
- **`FiltroSegmentado`**: **Todos · En vivo · Sin conductor · Reportes**.
- **Sólo en "Reportes"**: fila de 3 indicadores (fondo `#E7F4EC` radio 12, flex 1): valor verde 18/800 + etiqueta 12 px → **"Finalizados"**, **"Cancelados"**, **"Ingresos estimados"** ("$ …").
- **Sólo en "En vivo"**: mapa `MapaIntegrado` alto 240 con puntos "Viaje #id · placa".
- **Tarjetas** (borde `#E5E7EB` radio 12 padding 16, presionado op .8): nombre de ruta (verde 15/800) + **chip de estado** (fondo `#E7F4EC`, radio 8, 12 px/700) + **"Viaje #id · fecha"**, **"Conductor: … | Sin asignar"**, **"Pasajeros: N/M"** (13 px `#374151`). Toca → `/detalle-viaje`.
- **Empty**: **"No hay viajes en esta vista."** (centrado, `#6B7280`). Error: **"No se pudieron consultar los viajes."** Nota: **"Se muestran los N viajes más recientes de M."**

### 17. `admin/usuarios.tsx` → `/admin/usuarios`

- Re-exporta `ListaGestion` con `recursoFijo="usuarios"` → **header con `EncabezadoPestana`** título **"Usuarios"**, subtítulo **"N registrados"** (sin bloque "Volver"/Marca), seguido de buscador ("Buscar usuario" + **"Buscar"**), botón **"+ Nuevo usuario"**, contador, tarjetas con columnas y acciones **Editar/Eliminar**, vacío y modal igual al punto 6.

### 18. `admin/mapa.tsx` → `/admin/mapa`

- **Header**: `EncabezadoPestana` **"Mapa de flota"**, subtítulo **"N de M vehículos con ubicación"**.
- Spinner grande verde mientras carga; error **"No se pudo consultar la flota."**
- **Mapa** `MapaIntegrado` alto **360**, radio 12, puntos etiquetados **"placa · estado"** (tipo vehículo).
- **Filas de lista** (borde `#E5E7EB` radio 12 padding 12 marginBottom 8): título **placa** (verde 15/700) + **"estado · lat, lng"** o **"sin ubicación reportada"** (13 px `#6B7280`).

---

## `src/app/conductor`

### 19. `conductor/inicio.tsx` → `/conductor/inicio`

- **Header centrado**: `Marca` → línea decorativa **"━━━━━━━━"** amarilla `#FFD900` → **"¡Hola, {Nombres}!"** (27/800 `#202936`) → rol en verde 17/700 → **"Bienvenido a tu espacio en RutaGo."** (15 px `#687385`).
- Si rol inválido: caja `#FFF4E5` borde `#FFD900` radio 12 → **"Tu cuenta no tiene un rol válido. Cierra sesión y contacta al administrador."** (`#8A5A00` 13 px).
- **Título de sección "Mi espacio"** (20/800).
- **Opciones** (tarjeta fila borde `#E5E7EB` radio 14 padding 16; presionada `#E6F4EC`): caja de icono 48×48 radio 12 fondo `#E6F4EC` con icono 24 px verde + título 16/700 + descripción 12 px `#687385` + flecha **"›"** (28 px verde):
  1. `steering` **"Solicitudes y viajes"** — "Acepta solicitudes y administra tus recorridos" → `/conductor/viajes`
  2. `map-marker-radius` **"Reportar ubicación"** — "Envía tu GPS real del vehículo asignado" → `/conductor/mapa`
  3. `bell-outline` **"Notificaciones"** — "Avisos de tus viajes" → `/notificaciones` (con **badge** amarillo `#FFD900`, radio 10, min 20 px, texto `#1F2937` 11/900, "9+" si >9)
  4. `account` **"Mi perfil"** — "Consulta y actualiza tus datos" → `/conductor/perfil`
- **"Cerrar sesión"** (contorno `#FCA5A5`, texto `#B91C1C` 15/700) + pie **"RUTA GO · Movilidad para todos"** (12 px `#9CA3AF`).

### 20. `conductor/viajes.tsx` → `/conductor/viajes`

- **Header**: `EncabezadoPestana` **"Viajes"** / **"Solicitudes y recorridos asignados"** + `FiltroSegmentado`: **Disponibles · En curso · Historial**.
- **"Disponibles"** → `SolicitudesConductor`: tarjeta (borde `#E5E7EB` radio 15 padding 18) con nombre de ruta (verde 17/800) + chip de estado (`#E6F4EC`, radio 10, 11/700) + **"Solicitud #id"**, **"Horario: …"**, **"Fecha: …"**, **"Ocupación: N / M"** (14 px `#374151`) + botón **"Aceptar viaje"** (verde radio 10 paddingY 12). Vacío: icono `clipboard-text-outline` 38 px + **"No hay solicitudes pendientes"** + **"Cuando haya viajes esperando conductor, aparecerán aquí."**
- **"En curso"** / **"Historial"** → `ListaMisViajes` con estados filtrados; vacíos: **"Sin viajes en curso"** + **"Acepta una solicitud en "Disponibles" para empezar un recorrido."**; **"Sin viajes anteriores"** + **"Los viajes finalizados o cancelados aparecerán aquí."**

### 21. `conductor/mapa.tsx` → `/conductor/mapa`

- **Header**: `EncabezadoPestana` **"Mapa"** / **"Reporta la ubicación real del vehículo a tus pasajeros"**.
- **Estados vacíos** (caja `#E6F4EC` radio 15): `lock-outline` + **"Acceso de conductor"** + **"El reporte de GPS está disponible únicamente para conductores con un viaje activo."** (no conductor); `map-marker-off-outline` + **"No tienes viajes con vehículo asignado"** + **"Acepta una solicitud y selecciona un vehículo para habilitar el GPS."**
- **Sección "Viaje activo"** (17/800): chips-radio de viajes activos (borde `#E5E7EB` radio 12 padding 14; seleccionado verde/`#E6F4EC`): título ruta (15/800) + **"#id · estado · Vehículo placa"** (13 px `#687385`).
- **Tarjeta de control** (borde `#E5E7EB` radio 15 padding 18): **"Vehículo: placa"**, **"Estado del viaje: …"** (14 px) + 3 botones:
  - **"Enviar mi ubicación actual"** (verde radio 10 paddingY 13)
  - **"Reportar cada 10 segundos"** / **"Detener reporte automático"** (contorno verde)
  - **"Activar GPS en segundo plano"** / **"Detener GPS en segundo plano"** (contorno verde)
- **Tarjeta de reporte** (fondo `#F3F8F5` radio 15 padding 18): **"Último reporte real"** (verde 800) + **"Latitud:"**, **"Longitud:"**, **"Velocidad: N km/h"**, **"Hora:"** + mapa alto **220** con trazo de ruta. Alternativa: **"Recorrido de la ruta"** con mapa 220.

### 22. `conductor/perfil.tsx` → `/conductor/perfil`

- Re-exporta `PerfilUsuario` (ver punto 27).

---

## `src/app/pasajero`

### 23. `pasajero/buscar.tsx` → `/pasajero/buscar` (Home pasajero)

- **Header**: `EncabezadoPestana` **"Buscar viajes"** / **"Encuentra un viaje que se adapte a tu destino"**.
- **Accesos rápidos** (fila, 2 botones flex 1, fondo `#E7F4EC` radio 8, texto verde 13/700): **"Viajes disponibles"** → `/viajes-disponibles`; **"Solicitar viaje"** → `/crear-viaje`.
- **Tarjeta de búsqueda** (borde `#E5E7EB` radio 16, padding 20): etiquetas **"Barrio o punto de origen"** y **"Barrio, Universidad o destino"** (15/700 `#202936`); **chips horizontales** (radio 999, borde `#087A35`, fondo blanco, 13/700 `#1F2937`; **seleccionado**: fondo `#FFD900` borde `#E6C200` texto `#111827`) con "Universidad del Pacífico" + barrios reales del catálogo. Error: **"Elige el destino."**
  - Botón **"Buscar viajes"** (verde, alto 50, radio 10, texto 16/700; presionado `#065F28`).
  - Botón **"Buscar rutas cerca de mí"** (alto 46, borde 1 px `#FFD900`, fondo `#FFF9CC`, texto `#1F2937` 14/800).
- **Tras buscar cerca**: tarjeta **"Tu ubicación real"** + "Latitud/Longitud" + **"Cálculo del backend: PostGIS | JavaScript"** + mapa alto **200** (punto "Tu ubicación actual", trazos de rutas, **polígono verde del radio de búsqueda** — nuevo).
- **Título "Viajes disponibles"** (19/800) + resultados: tarjeta (borde `#E5E7EB` radio 15 padding 18 marginBottom 18) con nombre de ruta (verde 18/800) y datos: **"Origen:"**, **"Destino:"**, **"Paradas:"**, **"Descripción:"**, **"Distancia: N km"**, **"Cerca de ti: N m"**, **"Tiempo estimado: N minutos"**, **"Costo: $N"**; botón **"Solicitar este viaje"** (verde alto 50) → `/crear-viaje?rutaId=`; separador de 1 px `#E5E7EB`; **"Horarios disponibles"** (16/800) con caja `#F9FAFB` radio 12 (**"Salida 1: hh:mm"**) o **"No hay horarios registrados para esta ruta."**
- **Empty**: icono `bus-alert` 38 px + **"No encontramos rutas"** + **"No hay rutas registradas dentro de N km de tu ubicación real."** o **"No hay recorridos configurados entre {origen} y {destino}. Prueba con otro barrio o con la Universidad del Pacífico."**
- **Modal**: **"Permiso de ubicación bloqueado"** / "Actívalo desde los ajustes del teléfono para buscar rutas cercanas." / **"Ahora no"** + **"Abrir ajustes"**.

### 24. `pasajero/viajes.tsx` → `/pasajero/viajes`

- **Header**: `EncabezadoPestana` **"Mis viajes"** / **"Viajes en los que participas"** + `FiltroSegmentado`: **Mis viajes · Historial**.
- **`ListaMisViajes`**, fondo blanco padding 24/52:
  - **Tarjeta** (borde `#E5E7EB` radio 15 padding 18 marginTop 20): cabecera = nombre ruta (verde 17/800) + **chip estado** (`#E6F4EC`, radio 10, 11/700); datos **"Viaje #id"**, **"Horario:"**, **"Fecha:"**, **"Vehículo:"**, **"Conductor:"**, **"Precio estimado: $N"** (14 px `#374151`).
  - **Bloque de ubicación** (fondo `#F3F8F5` radio 12 padding 14): icono **`map-marker`** 16 px verde + **"Ubicación en vivo"** / **"Última ubicación reportada"** (verde 13/800) + **"Latitud:"**, **"Longitud:"**, **"Actualizado:"** (13 px) + mapa alto **220** (o **"El conductor todavía no ha reportado coordenadas."** + mapa 180).
  - **Acciones** (fila wrap): **"Ver detalle"** (contorno `#D1D5DB` radio 10, texto `#374151` 14/700); para conductor: **"Reportar GPS"**, **"Iniciar"**, **"Finalizar"**, **"Cancelar"** (verde sólido / contorno); para pasajero: **"Salir del viaje"** (contorno).
  - **Empty** (icono `car-off` 38 px verde): **"No tienes viajes activos"** + **"Busca una ruta o únete a un viaje disponible para verlo aquí."**; historial: **"Sin viajes anteriores"** + **"Los viajes finalizados o cancelados aparecerán aquí."**
  - **Modales**: "Iniciar viaje" / "¿Confirmas que el viaje está iniciando?" / **"Volver"**+**"Iniciar"**; "Finalizar viaje" / **"Finalizar"**; "¿Cancelar el viaje?" / **"Conservar"**+**"Cancelar viaje"** (peligro); "Salir del viaje" / **"Volver"**+**"Salir del viaje"** (peligro).

### 25. `pasajero/mapa.tsx` → `/pasajero/mapa`

- **Header**: `EncabezadoPestana` **"Mapa"** / **"Tu ubicación y los vehículos de tus viajes"**.
- Spinner grande verde al cargar.
- **Aviso de permisos** (fondo `#FFF9CC` radio 12 padding 12): mensajes: **"Permite el acceso a tu ubicación para verte en el mapa."**, **"Negaste el permiso de ubicación. Actívalo desde los ajustes del teléfono."** (+ link verde **"Abrir ajustes"**), **"Activa el GPS del dispositivo para verte en el mapa."**, **"No se pudo obtener tu ubicación en este momento."**
- **Mapa** alto **360** radio 12: puntos "Tu ubicación" (pasajero) y vehículos "ruta · placa" + trazos de ruta en vivo (WebSocket).
- **Nota** sin viajes: **"Cuando tengas un viaje aceptado o en curso, verás aquí el vehículo en vivo."** (13 px centrado).
- **Filas de viaje** (borde `#E5E7EB` radio 12): título ruta (verde 15/700) + **"Vehículo PLACA con ubicación reportada"** / **"El conductor aún no ha reportado su ubicación"**.

### 26. `pasajero/perfil.tsx` → `/pasajero/perfil`

- Re-exporta `PerfilUsuario`.

---

## PANTALLA COMPARTIDA DE PERFIL (`src/components/perfil/PerfilUsuario.tsx`)

Usada por `/mi-perfil`, `/conductor/perfil`, `/pasajero/perfil`.

- **Header**: `EncabezadoPestana` **"Mi perfil"** / **"Datos reales de tu cuenta de RutaGo"**. Contenido padding 24 / paddingTop 52, fondo blanco.
- **Tarjeta resumen** (borde `#E5E7EB` radio 15 padding 18 marginTop 24): pares etiqueta/valor (`#202936`/800 y `#374151` 15 px): **Rol**, y condicionales **Documento**, **Teléfono**, **Dirección**, **Licencia**, **Entidad**.
- **Sección "Datos personales"** (19/800 `#202936`, marginTop 30): `Input` **Nombres***, **Apellidos***, **Correo*** + botón **"Guardar cambios"** (verde radio 10 paddingY 13).
- **Sección "Datos de pasajero"** (solo rol pasajero): **Teléfono**, **Dirección**, **Número de documento**, **Fecha de nacimiento (AAAA-MM-DD)** (placeholder `1995-05-20`) + botón **"Guardar datos de pasajero"**.
- **Sección "Datos de conductor"** (solo rol conductor): **Licencia de conducción** + botón **"Guardar licencia"**; **"Estado actual"** + chips de estado (borde `#D1D5DB` radio 10; seleccionado `#087A35`/`#E6F4EC`, texto 14/600).
- **Sección "Contraseña"**: **Contraseña actual**, **Nueva contraseña** (ayuda "Mínimo 8 caracteres, con al menos una letra y un número."), **Confirmar nueva contraseña** + botón **"Cambiar contraseña"**.
- **Botón final**: **"Cerrar sesión"** (contorno rojo radio 8, texto `#DC2626` 16/700) → **Modal "¿Cerrar sesión?"** / "Volverás a la pantalla de inicio de sesión." / "Cancelar" + **"Salir"**.

---

## Iconos MaterialCommunityIcons por pantalla

| Pantalla | Iconos |
|---|---|
| EncabezadoPestana (común) | `bell-outline` |
| index | `account-outline`, `steering`, `check-circle`, `arrow-right` |
| registro / recuperar-password / "con Marca" | `arrow-left` |
| viajes-disponibles | `bus` |
| gestión / gestión-detalle | `arrow-left` |
| admin/panel | `account-group`, `card-account-details`, `ticket-account`, `bus`, `map-marker-path`, `clock-outline`, `car`, `map-marker`, `home-group`, `bell-outline`, `account` |
| conductor/inicio | `steering`, `map-marker-radius`, `bell-outline`, `account` |
| SolicitudesConductor (vacío) | `clipboard-text-outline` |
| ListaMisViajes | `car-off` (vacío), `map-marker` |
| conductor/mapa (vacíos) | `lock-outline`, `map-marker-off-outline` |
| pasajero/buscar (vacío) | `bus-alert` |
| BloqueoBiometrico | `fingerprint` / `face-recognition` |
| Input (ojo) | Ionicons `eye-outline` / `eye-off-outline` |

**Notas de rutas**: `/dashboard` solo redirige; `/gestion`, `/gestion-detalle`, `/mi-perfil`, `/crear-notificacion` son exclusivas de administrador (guard en `_layout.tsx`); `/crear-viaje` y `/viajes-disponibles` solo pasajero; `/aceptar-viaje` solo conductor.
