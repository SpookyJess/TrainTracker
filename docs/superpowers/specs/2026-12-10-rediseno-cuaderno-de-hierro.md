# Rediseño "Cuaderno de hierro" (propuesta, 2026-12-10)

Esta propuesta está pendiente de que el autor la apruebe. Se trabaja en la rama `feature/rediseno`, en su propia carpeta (worktree `TrainTracker-rediseno`). `develop` sigue con "Grafito y lima" hasta que el autor diga que se aplica.

## Por qué cambiar

"Grafito y lima" funciona, pero es el aspecto por defecto de muchas apps generadas: casi negro con un único verde ácido, etiquetas en mayúsculas encima de cada bloque ("HOY TOCA", "ESTA SEMANA"), datos unidos con puntos medios ("6 ejercicios · 55 min") y todas las tarjetas con el mismo radio. Nada en él dice "gimnasio".

## La idea

La identidad sale de tres objetos que cualquiera que entrena reconoce:

- **Los discos de competición.** Rojo 25, azul 20, amarillo 15, verde 10. Sus colores se convierten en el código de la app: cada familia de movimiento tiene su disco.
- **Los números grabados en las placas.** Cifras condensadas y contundentes. En una app de pesas, el número es el protagonista.
- **El cuaderno de entreno.** Las series se escriben como en papel, "80 kg × 8", en filas.

## Tokens

### Color

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` (tiza) | `#EDEFEE` | `#15191C` | Fondo |
| `surface` (papel) | `#FFFFFF` | `#1D2226` | Bloques |
| `sunk` (bandeja) | `#E2E6E6` | `#262C31` | Controles, fila activa, fondo de icono |
| `ink` (hierro) | `#1C2126` | `#ECEFEF` | Texto y acción principal |
| `muted` (acero) | `#58616A` | `#9AA4AC` | Texto secundario (≥ 4.5:1) |
| `line` | `#D3D9DB` | `#30373D` | Bordes |
| `push` (disco rojo) | `#D3342F` | `#F0544E` | Empuje: pecho, hombro, tríceps |
| `pull` (disco azul) | `#2457C5` | `#5E8FEF` | Tirón: espalda, bíceps |
| `legs` (disco amarillo) | `#E3AE00` | `#F2BF1F` | Pierna. También marca los récords |
| `core` (disco verde) | `#1E8E55` | `#3CB879` | Core y cardio |
| `up` | `#1B7A49` | `#5FD394` | Texto de progreso |

Reglas de color:

- **La acción principal es hierro**, no un color de marca: un botón negro sobre papel en claro, y claro sobre hierro en oscuro. El color se reserva para dar información.
- **Los colores de disco siempre significan algo:** la familia del ejercicio o un récord. Nunca son decoración.
- **El texto nunca va en color de disco**, salvo `up`, que pasa el contraste.

### Tipografía

- **Barlow Condensed** (600 y 700) para títulos, nombres de ejercicio y todos los números (pesos, repeticiones, tiempos, 1RM), con cifras tabulares.
- **Barlow** (400 a 700) para el texto y los botones.
- Nada en mayúsculas. Los títulos de bloque van en minúscula normal ("Esta semana") y en condensada.

Escala:

| Tamaño | Uso |
|---|---|
| 76 | Cifra principal de estadística |
| 48 | Valor del stepper |
| 40 | Titular de inicio |
| 26–32 | Nombre del ejercicio |
| 22–24 | Títulos de bloque y filas del cuaderno |
| 15–16 | Texto |
| 13–14 | Notas |

### Forma

- Bloques de 16 px.
- Filas, botones y controles de 10–12 px.
- Lo redondo solo es redondo cuando es un disco: el récord y la leyenda de discos.
- La marca de familia es una barra de 6 px a la izquierda, como el canto de un disco.

## Pantallas

### Inicio

- **Titular:** "Hoy toca pecho y tríceps".
- **Bloque de la rutina de hoy:** canto rojo a la izquierda, los iconos de sus primeros ejercicios y "Empezar entreno".
- **Esta semana:** un rack de 7 días con el color de lo entrenado cada día.
- **Otras rutinas:** cada una con el canto de su familia.

### Entreno

- **Cabecera:** el cronómetro y "Terminar".
- **Progreso:** una barra segmentada, "Ejercicio 2 de 6".
- **El cuaderno de series:** la serie actual va resaltada con el color del ejercicio.
- **Steppers:** uno por fila, a todo el ancho, con el número en grande.
- **Discos a cargar:** en los ejercicios con barra se muestran los discos de cada lado. Es una función nueva y opcional, que el autor tiene que aprobar.

### Estadísticas

- **La cifra principal en 76 px.**
- **La gráfica:** un solo trazo de hierro y el último punto en el color de la familia.
- **La mejor serie**, marcada con el disco amarillo.
- **Las últimas sesiones**, escritas como en el cuaderno.

## Maquetas

- Lienzo: https://claude.ai/artifact/E8DDSRS6D9m8MHkVQSCowC, en los tableros R-Inicio, R-Entreno y R-Estadisticas.
- Fuentes: `docs/design/canvas/R-*.dc.html`, generadas con `docs/design/rediseno/gen.mjs`.
- Capturas: `docs/design/rediseno/shots/`.

## Si se aprueba

1. Cambiar `src/ui/theme/tokens.ts`.
2. Cargar las fuentes Barlow y Barlow Condensed.
3. Añadir el mapa grupo → familia → color.
4. Rehacer los componentes base: Button, Card, Stepper, TabBar, SectionLabel (sin mayúsculas) y ListRow.
5. Repasar las 10 pantallas.
6. Pasar el color del icono de ejercicio de lima a la familia.

La calculadora de discos se plantea aparte, como una función nueva.
