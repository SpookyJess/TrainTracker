# Actividades, calendario y rachas: resumen de la noche

Rama: `feature/actividades-calendario` (sale de `feature/rediseno`). Nada fusionado en `develop` y nada subido a GitHub.

## Qué hay

- **Actividades** (voleibol, fútbol, pádel, baloncesto, boxeo, etc., más "Otra…" con nombre propio). Se apuntan en 3 toques: deporte, Guardar. La duración se rellena con la última que usaste para ese deporte.
- **Calendario**: todos los días se pueden pulsar, con hasta 12 meses hacia delante. Se abre la hoja del día:
  - Día pasado: entrenos y actividades de ese día, o "No entrenaste este día", y "Apuntar actividad".
  - Hoy o un día futuro: Planear (una rutina o un deporte), Cambiar, Mover a otro día, Quitar.
  - Planes: "Ya lo hice", "Hoy no" y "Deshacer". Los planes de deporte se confirman con "Apuntar". Si un día pasado tenía una rutina que ya borraste, aparece "Copiar rutina".
- **Inicio**:
  - Tarjeta "Hoy toca". Con rutina: Empezar entreno, Ya lo hice, Hoy no. Con deporte: Apuntar, Hoy no.
  - "2 de 3" esta semana, y debajo "Racha: N semanas".
  - La semana pinta los días de gimnasio, de actividad y los planeados.
  - Botón "Apuntar actividad".
- **Perfil**: "Días por semana" (de 1 a 7). La racha cuenta las semanas en que llegas a ese número.
- **Historial**, Resumen:
  - Días entrenados y tiempo de la semana, el mes y el año.
  - Racha actual y mejor racha.
  - Barra Gym / Otras del mes.

## Cómo se comprobó

- tsc y eslint sin errores; jest pasa 549 de 549 pruebas.
- `npx expo export --platform android` termina bien.
- Cada tarea tuvo su revisión independiente, más una revisión final de toda la rama. Lo que encontraron está corregido.
- **No se ha probado en un móvil.**

## Qué probar en el móvil

1. **El teclado en la hoja de actividad (Android)**: elige "Otra…", escribe un nombre y una nota. La hoja tiene que subir por encima del teclado, ni quedarse tapada ni subir el doble. Es lo más importante.
2. Las hojas de opciones que ya existían (por ejemplo el menú de una rutina): abrir, arrastrar para cerrar y elegir una opción.
3. "Hoy no" en Inicio: luego deshazlo desde el calendario. La tarjeta tiene que volver.
4. El selector de 7 opciones de Perfil: que quepa bien.
5. El calendario en modo oscuro: el borde del día de hoy y el punto de actividad.

## Pendiente menor

- `lookColors` está definido en `history/Calendar.tsx` y lo usa Inicio. Es un tema de orden del código.
- Durante los 150 ms del fundido de "Hoy no", el titular cambia antes que la tarjeta.
- Una copia de seguridad importada no valida los valores de los planes. Con valores raros, solo se ven como pendientes.
