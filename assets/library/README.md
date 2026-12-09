# Biblioteca de ejercicios

Las fotos y los datos de origen (nombres en inglés, músculos, equipamiento e instrucciones) vienen de
[free-exercise-db](https://github.com/yuhonas/free-exercise-db), publicado bajo la
[Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md), es decir, en dominio público.
Gracias a sus autores.

- Aquí solo se incluye una selección de ejercicios: la lista está en `scripts/library/selection.txt`, con sus nombres en español.
- Las fotos están reducidas a 480 px de ancho y convertidas a WebP.
- Todo se regenera con:

```
node scripts/build-library.js <ruta a una copia de free-exercise-db>
```
