# Cómo contribuir

**Español** · [English](CONTRIBUTING.en.md)

Gracias por querer mejorar TrainTracker. Hay tres formas de ayudar, y ninguna exige saber programar.

## Propón una idea

¿Falta un ejercicio, una función o algo que harías distinto? [Abre una issue](https://github.com/SpookyJess/TrainTracker/issues/new?labels=enhancement&title=Idea%3A%20) y cuéntalo. Ayuda mucho explicar **para qué** lo quieres, no solo qué: así es más fácil encontrar la mejor forma de hacerlo.

## Avisa de un fallo

[Abre una issue](https://github.com/SpookyJess/TrainTracker/issues/new?labels=bug&title=Fallo%3A%20) con:

- qué hiciste, paso a paso;
- qué esperabas que pasara y qué pasó;
- tu móvil y su versión de Android o iOS;
- una captura, si puedes.

## Prueba la app sin descargar el APK

No necesitas el APK publicado para probarla o para comprobar un fallo. Puedes clonar el repositorio y ejecutarla desde tu PC:

- **Con Expo Go**, sin compilar: `npm install` y `npm start`, y escanea el QR con la app Expo Go.
- **Compilándola tú**, con Android Studio instalado y un móvil por USB o un emulador: `npx expo run:android --variant release`.
- **En la nube de Expo**, con una cuenta gratuita: `npx eas-cli init --force` para vincularla a tu cuenta y `npx eas-cli build --platform android --profile preview`. No incluyas el cambio de `app.json` en tu pull request.

Los detalles están en el apartado [Pruébala](README.md#-pruébala) del README.

## Mejora el código

1. Haz un fork del repositorio y crea una rama desde `develop`, con un nombre como `feature/mi-cambio` o `fix/mi-arreglo`.
2. Instala y arranca la app:

   ```bash
   npm install
   npm start
   ```

   Ábrela con Expo Go o, si tu cambio toca algo nativo, compílala con `npx expo run:android`.

3. Haz tu cambio. Antes de subirlo, comprueba que todo pasa:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run format:check
   ```

4. Abre una pull request contra `develop` explicando qué cambia y por qué.

### Reglas del proyecto

- **Capas separadas.** La UI (`src/ui`) no toca la base de datos: usa los servicios (`src/services`). La lógica pura va en `src/domain`. ESLint lo comprueba.
- **Textos traducidos.** Todo texto visible pasa por `t()` y tiene su versión en español y en inglés (`src/ui/strings.ts`). Un test comprueba que no falte ninguna.
- **Con tests.** La lógica nueva lleva tests: los de dominio sin base de datos, y los de servicios contra SQLite real.
- **Todo en el móvil.** La app no usa servidores ni cuentas, y no recoge datos. Los cambios deben respetarlo.
- **Diseño.** Los colores salen del tema (`src/ui/theme`), nunca escritos a mano. Cada familia de movimiento tiene el suyo.

Al contribuir aceptas que tu código se publique con la [licencia MIT](LICENSE) del proyecto.
