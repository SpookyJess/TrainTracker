<div align="center">

<img src="docs/readme/hero.png" alt="TrainTracker: la pantalla de inicio con el entreno de hoy, el historial con el calendario y un entreno en curso, en tema oscuro" width="100%">

<h3>Tu entreno del gimnasio, apuntado a toques.</h3>

<p>
<img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white">
<img alt="React Native 0.88" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black">
<img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
<img alt="SQLite" src="https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white">
<a href="https://github.com/SpookyJess/TrainTracker/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SpookyJess/TrainTracker/actions/workflows/ci.yml/badge.svg?branch=develop"></a>
<img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-D3342F">
</p>

<p><b>Español</b> · <a href="README.en.md">English</a> · <a href="https://spookyjess.github.io/TrainTracker/">Web</a></p>

</div>

---

**TrainTracker** es una app para apuntar lo que haces en el gimnasio sin pelearte con el móvil entre serie y serie. Abres la app, tocas **Empezar entreno**, y cada ejercicio ya aparece con el peso y las repeticiones de la última vez. Si repites, no tienes que hacer nada más. Si subes, lo ajustas con − / + y pasas al siguiente.

Todo se guarda **en tu móvil**: sin cuentas, sin servidores, sin anuncios y sin conexión.

## 📱 Así se ve

<table>
  <tr>
    <td align="center"><img src="docs/readme/screens/inicio.png" width="200" alt="Inicio: hoy toca pierna, la semana y la racha"><br><sub><b>Inicio</b><br>Lo que toca hoy, tu semana y tu racha</sub></td>
    <td align="center"><img src="docs/readme/screens/entreno.png" width="200" alt="Entreno en curso con series precargadas y los discos que cargar"><br><sub><b>Entreno</b><br>Series precargadas y discos por lado</sub></td>
    <td align="center"><img src="docs/readme/screens/historial.png" width="200" alt="Historial: resumen de semana, mes y año y el calendario"><br><sub><b>Historial</b><br>Resumen, rachas y calendario</sub></td>
    <td align="center"><img src="docs/readme/screens/rutinas.png" width="200" alt="Lista de rutinas con el color de su familia"><br><sub><b>Rutinas</b><br>Cada una con el color de su familia</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/screens/editar-rutina.png" width="200" alt="Editor de rutina con series y rango de repeticiones"><br><sub><b>Editar rutina</b><br>Series y rango de repeticiones</sub></td>
    <td align="center"><img src="docs/readme/screens/elegir-ejercicios.png" width="200" alt="Selector de ejercicios con filtros por grupo muscular"><br><sub><b>Ejercicios</b><br>245, con filtro por músculo</sub></td>
    <td align="center"><img src="docs/readme/screens/perfil.png" width="200" alt="Perfil con peso, altura, IMC y días por semana"><br><sub><b>Perfil</b><br>Tus datos y tu objetivo semanal</sub></td>
    <td align="center"><img src="docs/readme/screens/mi-gimnasio.png" width="200" alt="Discos disponibles y peso de la barra"><br><sub><b>Mi gimnasio</b><br>Los discos y la barra que tienes</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/screens/estadisticas.png" width="200" alt="Estadísticas del curl con barra: 1RM estimado, gráfica y últimas sesiones"><br><sub><b>Estadísticas</b><br>1RM, gráfica y últimas sesiones</sub></td>
    <td align="center"><img src="docs/readme/screens/records.png" width="200" alt="Lista de récords con buscador"><br><sub><b>Récords</b><br>Tu mejor serie de cada ejercicio</sub></td>
    <td align="center"><img src="docs/readme/screens/ficha-ejercicio.png" width="200" alt="Ficha del press de banca con fotos, músculos y pasos"><br><sub><b>Ficha del ejercicio</b><br>Fotos, músculos y cómo se hace</sub></td>
    <td></td>
  </tr>
</table>

## ✨ Qué hace

|                              |                                                                                                                                                                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🏋️ **Entreno sin teclado**   | Series precargadas con tu última marca o con una sugerencia de progreso. Peso y reps con − / +, y si quieres un número grande, tocas el número y lo escribes.     |
| 🧠 **Sobrecarga progresiva** | Estudia tus últimas sesiones y te sugiere más peso, más repeticiones o mantener, según cómo te haya ido.                                                          |
| 🔩 **Discos por lado**       | Mientras entrenas te dice qué discos poner en cada lado de la barra, con los discos que tienes en tu gimnasio.                                                    |
| 📋 **Rutinas**               | Crea tus rutinas eligiendo ejercicios por grupo muscular. Cada rutina toma el color de su familia: empuje, tirón, pierna o core.                                  |
| 🗓️ **Planes**                | Planea una rutina o un deporte para cualquier día. Ese día, Inicio te dice **Hoy toca** y lo confirmas con un toque: Empezar entreno, Ya lo hice u Hoy no.        |
| ⚽ **Otras actividades**     | ¿Hoy fue pádel, fútbol o boxeo? Apúntalo en dos toques: deporte y Guardar. Trae 13 deportes con su pictograma, y puedes añadir los tuyos.                         |
| 🔥 **Rachas**                | Eliges cuántos días por semana quieres entrenar (de 1 a 7) y la racha cuenta las semanas en que llegas.                                                           |
| 📅 **Historial**             | Resumen de la semana, el mes y el año: días entrenados, tiempo, racha y gym frente a otras actividades. Toca cualquier día del calendario para verlo o planearlo. |
| 📈 **Estadísticas**          | Por ejercicio: 1RM estimado, peso máximo, volumen, gráfica de evolución y tu mejor serie.                                                                         |
| 🏆 **Récords**               | Aviso discreto cuando superas tu mejor marca, y una lista de récords con buscador.                                                                                |
| 🧍 **Perfil**                | Peso, altura e IMC. Kilos o libras, español o inglés, tema claro u oscuro según el sistema.                                                                       |
| 💾 **Copia de seguridad**    | Exporta todo a un archivo y guárdalo donde quieras (Drive, iCloud, correo…). Se importa igual de fácil.                                                           |

## 🎨 El diseño: un cuaderno de hierro

Los colores salen de los **discos de competición**: rojo para empuje, azul para tirón, amarillo para pierna y verde para core. Cada ejercicio, rutina y día del calendario lleva el color de su familia, así que sabes qué entrenaste de un vistazo. Los números van en **Barlow Condensed**, grandes y fáciles de leer con el móvil en el banco.

La biblioteca trae **245 ejercicios** con fotos e instrucciones, y cada uno tiene **su propio pictograma**: la postura dice el movimiento y el material (barra, mancuernas, polea, máquina, multipower…) dice la variante.

<img src="docs/readme/icons.png" alt="Iconos de ejercicio con el color de su familia: press de banca, cruce de poleas, dominadas, jalón, remo, peso muerto, press militar, elevaciones laterales, curl, prensa, zancadas, hip thrust, plancha y cinta" width="100%">

Los iconos no son imágenes: se componen en código a partir de un vocabulario de posturas y material ([`src/ui/icons`](src/ui/icons)), así que se ven nítidos a cualquier tamaño, se adaptan al tema claro y oscuro, y añadir un ejercicio nuevo es una línea.

Las animaciones son cortas y tienen un motivo: los botones se hunden al pulsarlos, las hojas inferiores se cierran arrastrándolas y la serie hecha se marca con una vibración. Si el móvil tiene activado reducir movimiento, se respeta.

## 📲 Pruébala

Hay tres formas. **No hace falta descargar mi APK:** si prefieres no instalar un archivo de otra persona, clona el repositorio y compílala tú.

### 1. Descargar el APK (Android)

El APK está en [Releases](https://github.com/SpookyJess/TrainTracker/releases). Al instalarlo, Android te pedirá permitir apps de origen desconocido.

### 2. Abrirla con Expo Go, sin compilar nada

Con [Node.js](https://nodejs.org) 22 o superior en el PC y la app [Expo Go](https://expo.dev/go) en el móvil:

```bash
git clone https://github.com/SpookyJess/TrainTracker.git
cd TrainTracker
npm install
npm start
```

Escanea el código QR con Expo Go (Android) o con la cámara (iPhone). El móvil y el PC tienen que estar en la misma red; si no, usa `npm start -- --tunnel`. La app se ejecuta desde tu PC mientras `npm start` siga abierto.

### 3. Compilar tu propio APK

Para tener la app instalada de verdad, compilada desde el código que tú has revisado:

- **En tu PC**, con [Android Studio](https://developer.android.com/studio) instalado (trae el SDK y el emulador). Conecta el móvil por USB con la depuración USB activada, o abre un emulador, y ejecuta:

  ```bash
  npx expo run:android --variant release
  ```

  Compila la app y la instala en el móvil o el emulador. La primera vez tarda unos minutos.

- **En la nube de Expo**, sin instalar Android Studio. Necesitas una cuenta gratuita de [Expo](https://expo.dev):

  ```bash
  npx eas-cli login
  npx eas-cli init --force
  npx eas-cli build --platform android --profile preview
  ```

  `eas-cli init --force` vincula el proyecto a tu cuenta: cambia el `projectId` de `app.json` por el tuyo. No subas ese cambio en una pull request.

  Al terminar te da un enlace para descargar tu APK.

## 🛠️ Cómo está hecha

- **[Expo](https://expo.dev) SDK 58 + React Native 0.88**, con **Expo Router** para la navegación.
- **TypeScript en modo estricto** en todo el proyecto.
- **SQLite** (`expo-sqlite`) como única base de datos, en el propio móvil.
- **Reanimated 4 y Gesture Handler** para las animaciones y los gestos, en el hilo de la interfaz.
- **react-native-svg** para los iconos y las gráficas, sin librerías de gráficas.

El código está separado en capas, y una regla de lint impide que se mezclen:

```
app/            Rutas de Expo Router: pantallas finas que solo montan la UI
src/
├── ui/         Pantallas, componentes, tema, iconos, animaciones y textos (es / en)
├── services/   Casos de uso: entrenos, planes, actividades, rachas, récords, estadísticas…
├── domain/     Lógica pura: 1RM, sobrecarga progresiva, rachas, discos, unidades
├── db/         Repositorios y migraciones de SQLite
├── backup/     Exportar e importar los datos
└── library/    Biblioteca de ejercicios (datos generados)
```

- La **UI nunca toca la base de datos**: habla con los servicios.
- La **lógica de dominio es pura** y se prueba sin móvil ni base de datos.
- Los **servicios se prueban contra SQLite real** (better-sqlite3) en Jest: más de 500 tests.
- Cada `push` pasa por **GitHub Actions**: tipos, lint, formato y tests.

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint, con las reglas de capas
npm test            # Jest
npm run format      # Prettier
```

## 🤝 Cómo contribuir

Cualquiera puede mejorar TrainTracker, y no hace falta programar para ayudar:

- **¿Tienes una idea?** [Proponla](https://github.com/SpookyJess/TrainTracker/issues/new?labels=enhancement&title=Idea%3A%20): un ejercicio que falta, una función nueva o algo que harías distinto.
- **¿Algo falla?** [Avisa del fallo](https://github.com/SpookyJess/TrainTracker/issues/new?labels=bug&title=Fallo%3A%20) con los pasos para repetirlo y, si puedes, una captura.
- **¿Quieres tocar el código?** Haz un fork, prueba tu cambio con la app compilada en tu PC ([ver arriba](#-pruébala)) y abre una pull request contra `develop`.

Los pasos y las reglas del proyecto están en [CONTRIBUTING.md](CONTRIBUTING.md).

## 🧮 La sobrecarga progresiva, explicada

La sugerencia de cada ejercicio sale de una función pura ([`src/domain/overload.ts`](src/domain/overload.ts)) que mira **tus últimas sesiones**, no solo la última:

Solo cuentan las series normales completadas (fuera calentamientos y bajadas de drop set). Después, la primera regla que se cumple gana:

1. **Descarga:** 3 sesiones seguidas por debajo del rango con el mismo peso → baja al 90 % del peso.
2. **Más peso:** 2 sesiones seguidas llegando al tope del rango con el mismo peso → sube un salto.
3. **Más repeticiones:** la última sesión quedó dentro del rango → una repetición más.
4. **Repetir:** mismo peso y mismas repeticiones.

La sugerencia aparece ya rellenada; si la ignoras, no insiste. En peso corporal propone más repeticiones (o más lastre si lo usas), y en ejercicios por tiempo, 5 segundos más.

El **1RM estimado** usa la fórmula de Epley: `peso × (1 + reps / 30)`.

## 🔥 Las rachas, explicadas

Una semana va de lunes a domingo y **cuenta si llegas a tu objetivo** de días: cualquier día con un entreno o una actividad suma uno, y dos cosas el mismo día siguen siendo un día. La racha son las semanas seguidas que cumplen. La semana en curso nunca la rompe: si todavía puedes llegar, la racha sigue viva.

Un plan no cuenta por sí solo: un día planeado solo suma si entrenas. Si lo marcas como **Hoy no** y luego entrenas igualmente, ese día cuenta.

## 🙌 Créditos

- Ejercicios, fotos e instrucciones: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (dominio público, Unlicense). Nombres e instrucciones traducidos al español.
- Tipografía: [Barlow y Barlow Condensed](https://github.com/jpt/barlow) (SIL Open Font License).

## 📄 Licencia

[MIT](LICENSE). Úsala, apréndete el código o mejórala.
