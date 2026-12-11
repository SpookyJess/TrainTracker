# How to contribute

[Español](CONTRIBUTING.md) · **English**

Thanks for wanting to make TrainTracker better. There are three ways to help, and none of them requires knowing how to code.

## Suggest an idea

Is an exercise, a feature or something you'd do differently missing? [Open an issue](https://github.com/SpookyJess/TrainTracker/issues/new?labels=enhancement&title=Idea%3A%20) and tell us. It helps a lot to explain **why** you want it, not just what: that makes it easier to find the best way to do it.

## Report a bug

[Open an issue](https://github.com/SpookyJess/TrainTracker/issues/new?labels=bug&title=Bug%3A%20) with:

- what you did, step by step;
- what you expected to happen and what happened instead;
- your phone and its Android or iOS version;
- a screenshot, if you can.

## Try the app without downloading the APK

You don't need the published APK to try the app or check a bug. You can clone the repository and run it from your computer:

- **With Expo Go**, no build needed: `npm install` and `npm start`, then scan the QR code with the Expo Go app.
- **Building it yourself**, with Android Studio installed and a phone over USB or an emulator: `npx expo run:android --variant release`.
- **In the Expo cloud**, with a free account: `npx eas-cli init --force` to link it to your account, then `npx eas-cli build --platform android --profile preview`. Don't include the `app.json` change in your pull request.

The details are in the [Try it](README.en.md#-try-it) section of the README.

## Improve the code

1. Fork the repository and create a branch from `develop`, with a name like `feature/my-change` or `fix/my-fix`.
2. Install and start the app:

   ```bash
   npm install
   npm start
   ```

   Open it with Expo Go or, if your change touches something native, build it with `npx expo run:android`.

3. Make your change. Before pushing it, check that everything passes:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run format:check
   ```

4. Open a pull request against `develop` explaining what changes and why.

### Project rules

- **Separate layers.** The UI (`src/ui`) doesn't touch the database: it uses the services (`src/services`). Pure logic goes in `src/domain`. ESLint checks this.
- **Translated strings.** Every visible string goes through `t()` and has a Spanish and an English version (`src/ui/strings.ts`). A test checks that none is missing.
- **With tests.** New logic comes with tests: domain tests without a database, and service tests against real SQLite.
- **Everything on the phone.** The app uses no servers or accounts and collects no data. Changes must respect that.
- **Design.** Colors come from the theme (`src/ui/theme`), never hard-coded. Each movement family has its own.

By contributing, you agree that your code is published under the project's [MIT License](LICENSE).
