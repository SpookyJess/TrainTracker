<div align="center">

<img src="docs/readme/hero-en.png" alt="TrainTracker: the home screen with today's workout, history with the calendar and a workout in progress, in dark theme" width="100%">

<h3>Log your gym workouts in a few taps.</h3>

<p>
<img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white">
<img alt="React Native 0.88" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black">
<img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
<img alt="SQLite" src="https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white">
<a href="https://github.com/SpookyJess/TrainTracker/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/SpookyJess/TrainTracker/actions/workflows/ci.yml/badge.svg?branch=develop"></a>
<img alt="MIT License" src="https://img.shields.io/badge/license-MIT-D3342F">
</p>

<p><a href="README.md">Español</a> · <b>English</b> · <a href="https://spookyjess.github.io/TrainTracker/en/">Website</a></p>

</div>

---

**TrainTracker** is an app for logging what you do at the gym without fighting your phone between sets. Open the app, tap **Start workout**, and every exercise already shows the weight and reps from last time. If you repeat them, there's nothing else to do. If you go up, adjust with − / + and move on to the next one.

Everything is saved **on your phone**: no accounts, no servers, no ads and no internet needed.

## 📱 What it looks like

<table>
  <tr>
    <td align="center"><img src="docs/readme/screens-en/inicio.png" width="200" alt="Home: today is legs, the week and the streak"><br><sub><b>Home</b><br>What's on today, your week and your streak</sub></td>
    <td align="center"><img src="docs/readme/screens-en/entreno.png" width="200" alt="Workout in progress with sets filled in and the plates to load"><br><sub><b>Workout</b><br>Sets filled in and plates per side</sub></td>
    <td align="center"><img src="docs/readme/screens-en/historial.png" width="200" alt="History: week, month and year summary and the calendar"><br><sub><b>History</b><br>Summary, streaks and calendar</sub></td>
    <td align="center"><img src="docs/readme/screens-en/rutinas.png" width="200" alt="Routine list in the color of each family"><br><sub><b>Routines</b><br>Each in the color of its family</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/screens-en/editar-rutina.png" width="200" alt="Routine editor with sets and rep ranges"><br><sub><b>Edit routine</b><br>Sets and rep ranges</sub></td>
    <td align="center"><img src="docs/readme/screens-en/elegir-ejercicios.png" width="200" alt="Exercise picker with muscle group filters"><br><sub><b>Exercises</b><br>245, filtered by muscle</sub></td>
    <td align="center"><img src="docs/readme/screens-en/perfil.png" width="200" alt="Profile with weight, height, BMI and days per week"><br><sub><b>Profile</b><br>Your data and weekly goal</sub></td>
    <td align="center"><img src="docs/readme/screens-en/mi-gimnasio.png" width="200" alt="Available plates and bar weight"><br><sub><b>My gym</b><br>The plates and bar you have</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/screens-en/estadisticas.png" width="200" alt="Barbell curl stats: estimated 1RM, chart and recent sessions"><br><sub><b>Statistics</b><br>1RM, chart and recent sessions</sub></td>
    <td align="center"><img src="docs/readme/screens-en/records.png" width="200" alt="Searchable list of records"><br><sub><b>Records</b><br>Your best set for every exercise</sub></td>
    <td align="center"><img src="docs/readme/screens-en/ficha-ejercicio.png" width="200" alt="Bench press page with photos, muscles and steps"><br><sub><b>Exercise details</b><br>Photos, muscles and how to do it</sub></td>
    <td></td>
  </tr>
</table>

## ✨ What it does

|                             |                                                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 🏋️ **No-typing workouts**   | Sets filled in with your last numbers or a progression suggestion. Weight and reps with − / +, and for a big jump you tap the number and type it.      |
| 🧠 **Progressive overload** | Looks at your recent sessions and suggests more weight, more reps or holding steady, depending on how they went.                                       |
| 🔩 **Plates per side**      | While you train it tells you which plates to put on each side of the bar, using the plates your gym has.                                               |
| 📋 **Routines**             | Build routines by picking exercises by muscle group. Each routine takes the color of its family: push, pull, legs or core.                             |
| 🗓️ **Plans**                | Plan a routine or a sport for any day. On that day, Home shows **Today** and you confirm it with one tap: Start workout, I did it or Not today.        |
| ⚽ **Other activities**     | Padel, football or boxing today? Log it in two taps: the sport, then Save. It comes with 13 sports, each with its pictogram, and you can add your own. |
| 🔥 **Streaks**              | Choose how many days a week you want to train (1 to 7) and the streak counts the weeks you hit it.                                                     |
| 📅 **History**              | Week, month and year summary: days trained, time, streak and gym versus other activities. Tap any day on the calendar to see it or plan it.            |
| 📈 **Statistics**           | Per exercise: estimated 1RM, max weight, volume, a chart over time and your best set.                                                                  |
| 🏆 **Records**              | A quiet heads-up when you beat your best set, and a searchable list of records.                                                                        |
| 🧍 **Profile**              | Weight, height and BMI. Kilos or pounds, Spanish or English, light or dark theme following the system.                                                 |
| 💾 **Backup**               | Export everything to a file and keep it wherever you like (Drive, iCloud, email…). Importing it is just as easy.                                       |

## 🎨 The design: an iron notebook

The colors come from **competition plates**: red for push, blue for pull, yellow for legs and green for core. Every exercise, routine and calendar day wears the color of its family, so you can tell what you trained at a glance. Numbers are set in **Barlow Condensed**, big and easy to read with your phone on the bench.

The library has **245 exercises** with photos and instructions, and each one has **its own pictogram**: the pose shows the movement and the equipment (barbell, dumbbells, cable, machine, Smith machine…) shows the variant.

<img src="docs/readme/icons.png" alt="Exercise icons in the color of their family: bench press, cable crossover, pull-ups, lat pulldown, row, deadlift, military press, lateral raises, curl, leg press, lunges, hip thrust, plank and treadmill" width="100%">

The icons aren't images: they're composed in code from a vocabulary of poses and equipment ([`src/ui/icons`](src/ui/icons)), so they stay sharp at any size, adapt to light and dark themes, and adding a new exercise takes one line.

Animations are short and have a reason: buttons sink when pressed, bottom sheets close when you drag them, and a finished set is marked with a vibration. If the phone has reduce motion turned on, it's respected.

## 📲 Try it

There are three ways. **You don't need to download my APK:** if you'd rather not install someone else's file, clone the repository and build it yourself.

### 1. Download the APK (Android)

The APK is in [Releases](https://github.com/SpookyJess/TrainTracker/releases). When you install it, Android will ask you to allow apps from unknown sources.

### 2. Open it with Expo Go, no build needed

With [Node.js](https://nodejs.org) 22 or later on your computer and the [Expo Go](https://expo.dev/go) app on your phone:

```bash
git clone https://github.com/SpookyJess/TrainTracker.git
cd TrainTracker
npm install
npm start
```

Scan the QR code with Expo Go (Android) or the camera (iPhone). Your phone and computer must be on the same network; if they aren't, use `npm start -- --tunnel`. The app runs from your computer for as long as `npm start` stays open.

### 3. Build your own APK

To have the app really installed, built from code you've reviewed:

- **On your computer**, with [Android Studio](https://developer.android.com/studio) installed (it includes the SDK and the emulator). Connect your phone over USB with USB debugging on, or open an emulator, and run:

  ```bash
  npx expo run:android --variant release
  ```

  It builds the app and installs it on the phone or emulator. The first build takes a few minutes.

- **In the Expo cloud**, without installing Android Studio. You need a free [Expo](https://expo.dev) account:

  ```bash
  npx eas-cli login
  npx eas-cli init --force
  npx eas-cli build --platform android --profile preview
  ```

  `eas-cli init --force` links the project to your account: it replaces the `projectId` in `app.json` with yours. Don't include that change in a pull request.

  When it finishes, it gives you a link to download your APK.

## 🛠️ How it's built

- **[Expo](https://expo.dev) SDK 58 + React Native 0.88**, with **Expo Router** for navigation.
- **Strict TypeScript** across the whole project.
- **SQLite** (`expo-sqlite`) as the only database, on the phone itself.
- **Reanimated 4 and Gesture Handler** for animations and gestures, on the UI thread.
- **react-native-svg** for icons and charts, with no chart libraries.

The code is split into layers, and a lint rule keeps them from mixing:

```
app/            Expo Router routes: thin screens that only mount the UI
src/
├── ui/         Screens, components, theme, icons, animations and strings (es / en)
├── services/   Use cases: workouts, plans, activities, streaks, records, stats…
├── domain/     Pure logic: 1RM, progressive overload, streaks, plates, units
├── db/         SQLite repositories and migrations
├── backup/     Exporting and importing data
└── library/    Exercise library (generated data)
```

- The **UI never touches the database**: it talks to the services.
- **Domain logic is pure** and is tested without a phone or a database.
- **Services are tested against real SQLite** (better-sqlite3) in Jest: more than 500 tests.
- Every `push` goes through **GitHub Actions**: types, lint, formatting and tests.

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint, with the layer rules
npm test            # Jest
npm run format      # Prettier
```

## 🤝 How to contribute

Anyone can improve TrainTracker, and you don't need to code to help:

- **Got an idea?** [Suggest it](https://github.com/SpookyJess/TrainTracker/issues/new?labels=enhancement&title=Idea%3A%20): a missing exercise, a new feature or something you'd do differently.
- **Something broken?** [Report the bug](https://github.com/SpookyJess/TrainTracker/issues/new?labels=bug&title=Bug%3A%20) with the steps to reproduce it and, if you can, a screenshot.
- **Want to work on the code?** Fork the repo, test your change with the app built on your computer ([see above](#-try-it)) and open a pull request against `develop`.

The steps and project rules are in [CONTRIBUTING.en.md](CONTRIBUTING.en.md).

## 🧮 Progressive overload, explained

The suggestion for each exercise comes from a pure function ([`src/domain/overload.ts`](src/domain/overload.ts)) that looks at **your recent sessions**, not just the last one.

Only completed normal sets count (no warm-ups and no drop set steps). Then the first rule that matches wins:

1. **Deload:** 3 sessions in a row below the range at the same weight → drop to 90 % of the weight.
2. **More weight:** 2 sessions in a row hitting the top of the range at the same weight → go up one step.
3. **More reps:** the last session was within the range → one more rep.
4. **Repeat:** same weight and same reps.

The suggestion shows up already filled in; if you ignore it, it doesn't insist. For bodyweight exercises it suggests more reps (or more added weight if you use it), and for timed exercises, 5 more seconds.

The **estimated 1RM** uses the Epley formula: `weight × (1 + reps / 30)`.

## 🔥 Streaks, explained

A week runs Monday to Sunday and **counts if you hit your goal** of days: any day with a workout or an activity adds one, and two things on the same day are still one day. The streak is the number of weeks in a row that count. The current week never breaks it: if you can still get there, the streak stays alive.

A plan doesn't count on its own: a planned day only adds up if you train. If you mark it as **Not today** and then train anyway, the day counts.

## 🙌 Credits

- Exercises, photos and instructions: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (public domain, Unlicense). Names and instructions translated into Spanish.
- Typeface: [Barlow and Barlow Condensed](https://github.com/jpt/barlow) (SIL Open Font License).

## 📄 License

[MIT](LICENSE). Use it, learn from the code or make it better.
