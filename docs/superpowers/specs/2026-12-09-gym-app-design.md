# App de entrenamiento: documento de diseño

Fecha: 2026-12-09
Estado: aprobado por el autor (2026-12-09)

> Las partes marcadas como **[propuesta]** son decisiones que tomé yo (Claude) para completar el diseño; el autor puede corregirlas. Lo demás lo decidió el autor en la conversación.

## 1. Intención y por qué

Una app de móvil (Android e iPhone) para registrar entrenamientos de gimnasio, guardar rutinas y consultar estadísticas.

- **Para quién:** cualquier persona que entrena en el gimnasio. La app se publicará en las tiendas.
- **Por qué la hace el autor:** para ampliar su CV. Será **open-source** y **sin ánimo de lucro**: nada de anuncios, suscripciones ni compras dentro de la app. Por eso la calidad del código y del repositorio (estructura, pruebas, README con capturas) importa tanto como la app.
- **Qué la diferencia:** que **es muy rápida**. Esa es la frase que el autor quiere que digan los usuarios. Lo que más le frena al apuntar entrenos es **tener que escribir**.
- **Base 100% local:** sin cuentas ni servidor; los datos viven en el móvil. Más adelante podrían añadirse funciones con internet, siempre opcionales.

## 2. Objetivos, no-objetivos y anti-objetivos

**Objetivos (primera versión)**
- Apuntar una serie con el mínimo de toques posible y **sin usar el teclado durante el entreno**.
- Funcionar al completo sin conexión a internet.
- Abrir al instante y empezar un entreno en 1-2 toques.

**No-objetivos (primera versión)**
- Cuentas de usuario, sincronización en la nube y funciones sociales.
- Contador de pasos / integración con Salud (iOS) o Health Connect (Android) → **segunda versión** [propuesta].
- GIFs o vídeos animados de ejercicios (la primera versión usa fotos fijas; ver §5.6).
- Monetización de cualquier tipo.

**Anti-objetivos (fracaso aunque funcione)**
- Que apuntar una serie lleve más toques que en Strong o Hevy.
- Que la app tarde en abrir o que algo bloquee la pantalla durante el entreno (pantallas de bienvenida, popups, menús profundos).
- Que un usuario pierda su historial sin haber tenido forma de salvarlo.
- Usar imágenes o contenido con derechos de autor sin permiso.

## 3. Restricciones

- El autor desarrolla en **Windows, sin Mac**.
- Publicación en tiendas: cuenta de Google Play (25 $, pago único) y, si se publica en iPhone, Apple Developer (99 $/año). Se puede empezar solo con Android [propuesta].
- Las imágenes de ejercicios deben tener una licencia que permita usarlas en una app publicada.
- Tamaño razonable de la app: imágenes de ejercicios en torno a 10-15 MB.

## 4. Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **React Native + Expo (TypeScript)** ✅ elegido | Un código para Android e iOS; TypeScript/React muy demandados (sirven también para web); compila iOS en la nube sin Mac | Algo menos fino que nativo en animaciones complejas (no aplica aquí) |
| Flutter (Dart) | Un código para ambas, muy fluido | Dart se usa poco fuera de Flutter → menos valor de CV |
| Android nativo (Kotlin) | Lo más "puro" para Android | Solo Android; iOS exigiría otra app en Swift y un Mac |

Se descartó hacer una web porque el autor quiere una app de teléfono.

**Elegido por el autor:** React Native + Expo con TypeScript, por velocidad, funcionamiento local, ambas plataformas, desarrollo desde Windows y valor de mercado.

## 5. Funcionalidades (primera versión)

### 5.1 Entreno (sesión)
- Iniciar un entreno vacío o desde una rutina guardada.
- Registrar los ejercicios realizados y, en cada uno, sus series.
- **Tipos de ejercicio** (decidido por el autor; cada ejercicio tiene uno, y eso decide qué campos tiene la serie):
  - **Peso × repeticiones** (press banca, sentadilla…).
  - **Peso corporal**: repeticiones, con lastre opcional (dominadas, fondos).
  - **Por tiempo**: duración (plancha).
  - **Cardio**: tiempo y distancia (cinta, bici).
- **Tipos de serie** (decidido por el autor): **normal** (por defecto), **calentamiento**, **drop set** y **superseries** (dos o más ejercicios alternados, agrupados en el entreno y en la rutina).
  - Las series de calentamiento no cuentan para récords, estadísticas ni sobrecarga progresiva.
  - Marcar el tipo de serie no debe añadir toques a una serie normal: el tipo se cambia con un toque largo o un menú pequeño de la serie [propuesta].
  - En un drop set, cada bajada de peso se guarda como una sub-serie del mismo drop set [propuesta].
- Nota: el autor dijo "los 2 tipos me gustan" ante la lista calentamiento / drop sets / superseries. Se interpreta que van todos, junto con la serie normal; pendiente de confirmar.
- **Precarga:** cada ejercicio aparece con el peso y las repeticiones de la última vez que se hizo (o con la sugerencia de sobrecarga progresiva, §5.5).
- **Marcar una serie = un toque** si se repite lo precargado.
- Ajustar peso/repeticiones con botones **+ / −** (saltos configurables, por ejemplo 2,5 kg) o con una **rueda selectora**. Nunca con el teclado.
  - Decidido por el autor (2026-12-10): tocar un número permite escribirlo con el teclado numérico, como alternativa opcional a − / + (para valores grandes); − / + siguen igual.
- **Temporizador de descanso automático** al marcar una serie, con duración configurable.
  - Con la app abierta: cuenta atrás visible y vibración al terminar.
  - Con el móvil bloqueado o la app en segundo plano: **notificación local** con vibración/sonido cuando acaba el descanso [propuesta].
  - El permiso de notificaciones se pide **la primera vez que arranca un temporizador**, nunca al abrir la app. Si el usuario lo deniega, el temporizador sigue funcionando dentro de la app [propuesta].
  - La pantalla no se apaga mientras haya un entreno en curso (opción en ajustes, activada por defecto) [propuesta].
- Añadir, quitar o reordenar ejercicios durante el entreno.
- Notas por ejercicio o sesión: opcionales y ocultas por defecto (aquí sí se permite el teclado).
- El entreno en curso no debe perderse si se cierra la app o el sistema la mata [propuesta].

### 5.2 Rutinas
- Crear, editar, duplicar y borrar rutinas: lista ordenada de ejercicios con series y rango de repeticiones objetivo.
- Los ejercicios se eligen de la biblioteca (§5.6) **sin escribir**: navegando por grupo muscular, con búsqueda opcional.
- Iniciar un entreno desde una rutina con un toque desde la pantalla principal.

### 5.3 Registro / calendario
- Calendario con los días entrenados marcados.
- Abrir cualquier sesión pasada para verla o corregirla.

### 5.4 Estadísticas
- Por ejercicio: peso máximo, **1RM estimado**, volumen, gráfica de evolución y récords personales.
- Las métricas dependen del tipo de ejercicio [propuesta]: 1RM y volumen solo en los de peso; máximo de repeticiones (y lastre) en peso corporal; mejor tiempo en los de tiempo; distancia, tiempo y ritmo en cardio.
- Fórmula de 1RM: Epley [propuesta].
- Aviso discreto de récord personal al terminar una serie [propuesta].

### 5.5 Cálculos y ayudas
- **IMC** a partir de peso y altura (el usuario los introduce en su perfil local).
- **Fuerza:** 1RM estimado (§5.4).
- **Sobrecarga progresiva** (decidido por el autor: puede sugerir más peso, más repeticiones o ambas cosas, **siempre a partir del estudio de las marcas anteriores**, no solo de la última sesión).
  - Se analizan las últimas sesiones del ejercicio (series efectivas, sin calentamientos): si va cumpliendo con margen el rango objetivo, se sugiere **más peso** (el salto configurado); si está dentro del rango, **más repeticiones**; si ha fallado varias veces seguidas, mantener el peso o bajarlo un poco [propuesta para las reglas concretas y el número de sesiones analizadas].
  - La sugerencia aparece ya rellenada y se acepta con un toque. Si el usuario la ignora, no insiste.
  - Peso corporal: más repeticiones o más lastre. Por tiempo: unos segundos más. Cardio: sin sugerencias en la primera versión [propuesta].
  - La lógica debe ser una función pura con pruebas, para poder explicarla en el README.
- **Rangos de repeticiones de referencia:** texto que explica rangos típicos por objetivo (por ejemplo fuerza 1-5, hipertrofia 6-12, resistencia 12+), visible en la ficha de cada ejercicio y al crear rutinas.

### 5.6 Biblioteca de ejercicios
- Fuente: **free-exercise-db** (unos 800 ejercicios, fotos de la posición inicial y final, instrucciones). **Hay que verificar su licencia** antes de usarla.
- Se incluye una selección de los **200-250 ejercicios más comunes**, con las imágenes redimensionadas y comprimidas (por ejemplo WebP) para quedarse en unos 10-15 MB.
- Ficha de ejercicio: fotos, instrucciones, músculos trabajados y rangos de repeticiones de referencia.
- El usuario puede crear **ejercicios personalizados** (nombre y grupo muscular, sin foto).
- Las instrucciones de free-exercise-db están en inglés; la traducción de nombres e instrucciones queda abierta (ver §7).

### 5.7 Copia de seguridad
- **Exportar e importar** todos los datos en un archivo que el usuario guarda donde quiera (Drive, iCloud, correo…) con el menú de compartir del sistema.
- Recordatorio ocasional y no intrusivo para hacer copia [propuesta].

### 5.8 Ajustes
- Unidades kg / lb (por defecto kg) [propuesta].
- Saltos de peso para + / −, y duración del descanso por defecto.
- Tema claro/oscuro según el sistema [propuesta].

## 6. Decisiones técnicas

**Decididas por el autor:** Expo + React Native con TypeScript; datos solo en el dispositivo.

**[propuesta] Mis decisiones, corregibles:**
- **Interfaz separada de la lógica** (decidido por el autor): debe poder rehacerse la interfaz entera sin tocar la lógica. Por capas:
  - `src/domain/`: reglas y cálculos puros.
  - `src/db/` y `src/backup/`: datos.
  - `src/services/`: casos de uso que la interfaz llama, como "empezar entreno" o "marcar serie".
  - `src/ui/`: pantallas, componentes y tema.

  La interfaz solo habla con `src/services/` (a través de hooks), nunca con la base de datos ni con SQL. La lógica no importa nada de React ni de `src/ui/`. Colores, tipografías y espaciados van en un tema central, para poder cambiar el aspecto desde un solo sitio.
- **Base de datos:** SQLite (`expo-sqlite`), con migraciones versionadas desde el principio para no romper los datos de los usuarios al actualizar.
- **Navegación:** Expo Router.
- **Idiomas:** interfaz en español e inglés desde el principio (hace el proyecto más visible y valioso en un CV internacional). Los **nombres** de los 200-250 ejercicios se traducen al español antes del lanzamiento, porque el usuario navega la biblioteca por nombre. Las **instrucciones** también se traducen, con traducción automática revisada; si eso retrasa el lanzamiento, pueden salir en inglés en la primera versión.
- **Calidad del repositorio:** TypeScript estricto, linter y formateador, pruebas unitarias de la lógica (cálculos, sobrecarga progresiva, importar/exportar), integración continua en GitHub Actions y un README con capturas y una explicación de la arquitectura.
- **Licencia del código:** MIT.
- **Publicación** (decidido por el autor): primero el código y la app en **GitHub** (con APK descargable desde Releases [propuesta]). Si va bien, después **Google Play**. iPhone, más adelante y con compilación en la nube de Expo (EAS) [propuesta].
- **Web de la app:** la hará el autor, pero **solo cuando la app esté terminada**. Queda fuera de este proyecto.

## 7. Lo que queda para el constructor (o abierto)

- **Aspecto visual:** el autor quiere algo **minimalista y cómodo**. Los detalles (colores, tipografía, pantallas) se decidirán con él mediante maquetas antes de programar las pantallas.
- **Nombre de la app:** lo está pensando el autor. Mientras tanto se usa un nombre provisional en el código, fácil de cambiar.
- Estructura exacta de pantallas y navegación, siempre que se cumpla lo de "1-2 toques para empezar a entrenar" y "sin teclado durante el entreno".
- Qué ejercicios exactos entran en la selección de 200-250.
- Verificar la licencia de free-exercise-db (se cree que es Unlicense, dominio público) antes de incluir nada.
- Formato exacto del archivo de copia de seguridad (con versión del formato para poder importar copias antiguas).

## 8. Diseño visual (aprobado por el autor el 2026-12-09)

Estilo elegido: **A · Grafito y lima**. Es neutro y casi monocromo, con un único acento lima reservado para lo activo y lo completado. Tiene modo claro y modo oscuro (por defecto, el del sistema).

- Lienzo con las maquetas: https://claude.ai/artifact/E8DDSRS6D9m8MHkVQSCowC
- Copia versionada: `docs/design/canvas/` (fuentes de las pantallas), `docs/design/screenshots/` (capturas) y los scripts `gen.js`, `gen2.js` y `render-screenshots.js`.
- Pantallas aprobadas:
  - Entreno en curso
  - Inicio
  - Rutinas
  - Editar rutina
  - Elegir ejercicios
  - Historial
  - Estadísticas de un ejercicio
  - Ficha de ejercicio

### Tema (tokens)

Todo el código de interfaz usa estos nombres, nunca colores sueltos. Cambiar un color es cambiar una sola línea del tema.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` | `#F4F4F2` | `#0E0E0F` | Fondo de pantalla |
| `surface` | `#FFFFFF` | `#19191B` | Tarjetas y barras |
| `surface2` | `#ECECE8` | `#232326` | Controles, rellenos secundarios |
| `text` | `#111111` | `#F2F2F0` | Texto principal |
| `muted` | `#5C5C58` | `#A1A19C` | Texto secundario (contraste ≥ 4.5:1) |
| `border` | `#E2E2DD` | `#2C2C30` | Bordes y separadores |
| `accent` | `#C8F031` | `#C8F031` | Lima: serie activa, completado, acción principal |
| `onAccent` | `#111111` | `#111111` | Texto sobre el lima |
| `tint` | `#EEF9C8` | `#2A3312` | Fondo suave de completado y sugerencias |

- **Tipografía:** Inter (400, 500, 600 y 700), con números tabulares en pesos, repeticiones y tiempos. Escala orientativa:
  - 28 px: título de pantalla
  - 20–24 px: títulos de tarjeta
  - 15–18 px: cuerpo y números de serie
  - 12–13 px: etiquetas en mayúsculas
- **Forma:** radio de 14 px en tarjetas, 12 px en botones y 999 px en píldoras. Los elementos táctiles miden 44 px como mínimo.
- **El lima nunca es color de texto sobre fondo claro**, porque no se leería: se usa solo como relleno, con `onAccent` encima.
- **Iconos:** de trazo (2 px), sin emojis.
- **Navegación:** una barra inferior con Inicio, Rutinas, Historial y Perfil. Se oculta durante el entreno en curso.
- Las fotos de los ejercicios llegan en la fase 3. Hasta entonces, y para los ejercicios propios, se muestra un icono de mancuerna.
