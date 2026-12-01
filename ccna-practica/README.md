# CCNA ITN · Práctica por sesiones

App estática (HTML + CSS + JS, sin dependencias) para practicar las 250 preguntas de
*CCNA Introducción a las redes*.

- 7 módulos divididos en 24 sesiones de ~11 preguntas.
- Debes responder toda la sesión seguida sin fallar. **Si te equivocas, vuelves a 0**
  y las preguntas y alternativas se mezclan de nuevo.
- Después de cada respuesta se muestra la respuesta correcta, la explicación y el porqué.
- El progreso se guarda en el navegador (localStorage).
- Atajos: `1`–`7` o `A`–`G` para elegir, `Enter` para comprobar / seguir.

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | Página principal |
| `style.css` | Estilos (modo claro/oscuro automático) |
| `app.js` | Lógica del juego |
| `questions.js` | Las 250 preguntas, respuestas y explicaciones |

## Subir a Vercel

**Opción A — Web (sin instalar nada)**
1. Sube esta carpeta a un repositorio de GitHub.
2. En vercel.com → *Add New… → Project* → importa el repositorio.
3. *Framework Preset*: **Other**. No pongas build command ni output directory.
4. *Deploy*.

**Opción B — CLI**
```bash
npm i -g vercel
cd ccna-practica
vercel          # primera vez: responde las preguntas (todo por defecto)
vercel --prod   # publica en producción
```

## Probar en local
Abre `index.html` con doble clic, o sirve la carpeta:
```bash
npx serve .
```

## Editar preguntas
Están en `questions.js` (`window.CCNA_DATA`). Cada pregunta tiene `type`
(`single`, `multi` o `match`), `options`, `answer` (letras correctas) o `map`
(en emparejar: letra → índice del ítem), `explanation` y `why`.
