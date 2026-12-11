<div align="center">

<img src="docs/readme/hero.png" alt="TrainTracker: la pantalla de inicio, el historial y las estadísticas de un ejercicio, en tema oscuro" width="100%">

<h3>Tu entreno del gimnasio, apuntado a toques.</h3>

<p>
<img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white">
<img alt="React Native 0.88" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black">
<img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
<img alt="SQLite" src="https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white">
<a href="https://github.com/SpookyJess/TrainTracker/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SpookyJess/TrainTracker/actions/workflows/ci.yml/badge.svg?branch=develop"></a>
<img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-C8F031">
</p>

</div>

---

**TrainTracker** es una app para apuntar lo que haces en el gimnasio sin pelearte con el móvil entre serie y serie. Abres la app, tocas **Empezar entreno**, y cada ejercicio ya aparece con el peso y las repeticiones de la última vez. Si repites, no tienes que hacer nada más. Si subes, lo ajustas con − / + y pasas al siguiente.

Todo se guarda **en tu móvil**: sin cuentas, sin servidores, sin anuncios y sin conexión.

## ✨ Qué hace

|                              |                                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🏋️ **Entreno sin teclado**   | Series precargadas con tu última marca o con una sugerencia de progreso. Peso y reps con − / +, y si quieres un número grande, tocas el número y lo escribes. |
| 🧠 **Sobrecarga progresiva** | Estudia tus últimas sesiones y te sugiere más peso, más repeticiones o mantener, según cómo te haya ido.                                                      |
| 📋 **Rutinas**               | Crea tus rutinas eligiendo ejercicios por grupo muscular. La que toca hoy aparece arriba y en grande.                                                         |
| 🔁 **Tipos de serie**        | Normal, calentamiento, drop set y superseries. Los calentamientos no cuentan para récords ni estadísticas.                                                    |
| 📅 **Historial**             | Calendario con los días entrenados. Abre cualquier sesión pasada para verla o corregirla.                                                                     |
| 📈 **Estadísticas**          | Por ejercicio: 1RM estimado, peso máximo, volumen, gráfica de evolución y tu mejor serie.                                                                     |
| 🏆 **Récords**               | Aviso discreto cuando superas tu mejor marca, y una lista de récords con buscador.                                                                            |
| 🧍 **Perfil**                | Peso, altura e IMC. Kilos o libras, español o inglés, tema claro u oscuro según el sistema.                                                                   |
| 💾 **Copia de seguridad**    | Exporta todo a un archivo y guárdalo donde quieras (Drive, iCloud, correo…). Se importa igual de fácil.                                                       |

## 🎨 Un icono para cada ejercicio

La biblioteca trae **245 ejercicios** con fotos e instrucciones, y cada uno tiene **su propio pictograma**: la postura dice el movimiento y el material (barra, mancuernas, polea, máquina, multipower…) dice la variante.

<img src="docs/readme/icons.png" alt="Iconos de ejercicio: press de banca, cruce de poleas, dominadas, jalón, remo, peso muerto, press militar, elevaciones laterales, curl, prensa, zancadas, hip thrust, plancha y cinta" width="100%">

Los iconos no son imágenes: se componen en código a partir de un vocabulario de posturas y material ([`src/ui/icons`](src/ui/icons)), así que se ven nítidos a cualquier tamaño, se adaptan al tema claro y oscuro, y añadir un ejercicio nuevo es una línea.

## 📲 Pruébala

**Android:** el APK estará en [Releases](https://github.com/SpookyJess/TrainTracker/releases). Al instalarlo, Android te pedirá permitir apps de origen desconocido.

**Desde el código**, con [Node.js](https://nodejs.org) 22 o superior y la app [Expo Go](https://expo.dev/go) en el móvil:

```bash
git clone https://github.com/SpookyJess/TrainTracker.git
cd TrainTracker
npm install
npm start
```

Escanea el código QR con Expo Go (Android) o con la cámara (iPhone).

## 🛠️ Cómo está hecha

- **[Expo](https://expo.dev) SDK 58 + React Native 0.88**, con **Expo Router** para la navegación.
- **TypeScript en modo estricto** en todo el proyecto.
- **SQLite** (`expo-sqlite`) como única base de datos, en el propio móvil.
- **react-native-svg** para los iconos y las gráficas, sin librerías de gráficas.

El código está separado en capas, y una regla de lint impide que se mezclen:

```
app/            Rutas de Expo Router: pantallas finas que solo montan la UI
src/
├── ui/         Pantallas, componentes, tema, iconos y textos (es / en)
├── services/   Casos de uso: empezar un entreno, guardar una serie, récords, estadísticas…
├── domain/     Lógica pura: 1RM, sobrecarga progresiva, récords, unidades
├── db/         Repositorios y migraciones de SQLite
├── backup/     Exportar e importar los datos
└── library/    Biblioteca de ejercicios (datos generados)
```

- La **UI nunca toca la base de datos**: habla con los servicios.
- La **lógica de dominio es pura** y se prueba sin móvil ni base de datos.
- Los **servicios se prueban contra SQLite real** (better-sqlite3) en Jest.
- Cada `push` pasa por **GitHub Actions**: tipos, lint, formato y tests.

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint, con las reglas de capas
npm test            # Jest
npm run format      # Prettier
```

## 🧮 La sobrecarga progresiva, explicada

La sugerencia de cada ejercicio sale de una función pura ([`src/domain/overload.ts`](src/domain/overload.ts)) que mira **tus últimas sesiones**, no solo la última:

Solo cuentan las series normales completadas (fuera calentamientos y bajadas de drop set). Después, la primera regla que se cumple gana:

1. **Descarga:** 3 sesiones seguidas por debajo del rango con el mismo peso → baja al 90 % del peso.
2. **Más peso:** 2 sesiones seguidas llegando al tope del rango con el mismo peso → sube un salto.
3. **Más repeticiones:** la última sesión quedó dentro del rango → una repetición más.
4. **Repetir:** mismo peso y mismas repeticiones.

La sugerencia aparece ya rellenada; si la ignoras, no insiste. En peso corporal propone más repeticiones (o más lastre si lo usas), y en ejercicios por tiempo, 5 segundos más.

El **1RM estimado** usa la fórmula de Epley: `peso × (1 + reps / 30)`.

## 🙌 Créditos

- Ejercicios, fotos e instrucciones: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (dominio público, Unlicense). Nombres e instrucciones traducidos al español.
- Tipografía: [Barlow y Barlow Condensed](https://github.com/jpt/barlow) (SIL Open Font License).

## 📄 Licencia

[MIT](LICENSE). Úsala, apréndete el código o mejórala.
