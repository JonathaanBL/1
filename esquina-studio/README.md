# Esquina Studio

La web de esquinastudio.com: una esquina de noche en 3D donde el visitante escribe el nombre de su negocio y lo ve encendido en neón.

| Archivo | Qué tiene |
|---|---|
| `index.html`, `ny/index.html`, `en/index.html` | Chile, Nueva York en español y Nueva York en inglés |
| `night.css` | El diseño |
| `app.js` | El nombre en todas partes, el mensaje de WhatsApp, los videos y el paseo por la esquina |
| `src/corner.js` → `corner.js` | La escena 3D y su versión lista para publicar |
| `base.css` | Tipografías y dibujos que vienen de la página anterior |
| `_headers` | Reglas de seguridad de Cloudflare |

La escena 3D solo se carga en equipos con tarjeta gráfica. Los demás, y quien pidió menos movimiento, ven la misma esquina en una foto, también con su nombre.

## Cada visitante ve solo los precios de su país

- `/` es Chile (CLP). Quien la abre con el reloj de Nueva York pasa solo a `/ny/` (español) o `/en/` (inglés).
- Para quedarse en Chile desde Nueva York: `https://esquinastudio.com/?pais=cl`. El pie de cada página tiene el enlace al otro país.

## Trabajos

Los clips son `media/real-*.mp4`. La tarjeta de Paloma está en las tres páginas dentro de un comentario: se muestra cuando su web nueva esté publicada (y el texto pasa de "Dos negocios" a "Tres").

## Cambiar la escena 3D

    npm install three esbuild
    npx esbuild src/corner.js --bundle --minify --format=esm --outfile=corner.js

Después hay que cambiar el número `?v=` en las tres páginas, para que los navegadores no usen la copia vieja.

## Publicar

Va en el proyecto `esquina-studio` de Cloudflare Pages: todo menos `src/` y este archivo. Cloudflare guarda las versiones anteriores y se puede volver a una desde ahí.
