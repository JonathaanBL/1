# Texas Bar-B-Q Joint: propuesta de web

Rediseño de una página para Texas Bar-B-Q Joint (Spencerport, NY). Es una **propuesta**: lleva un aviso arriba y no aparece en Google (`noindex`).

## Verla

```bash
npm install
npm run build
```

- `dist/texas-bbq-joint.html`: un solo archivo con todo dentro, para mandarlo o abrirlo sin internet.
- `dist/index.html` con `dist/food`, `dist/img` y `dist/photos`: la versión para subir a un servidor. Carga la comida a medida que se baja, así que abre más rápido.

## Dónde se cambia cada cosa

| Archivo | Qué tiene |
|---|---|
| `src/data.json` | Menú, precios, horarios, enlaces para pedir y créditos de las fotos |
| `src/index.html` | Textos, direcciones y teléfonos |
| `src/styles.css` | Los colores están en las primeras líneas (`:root`) |
| `src/js/main.js` | El movimiento de la página |
| `tools/share.mjs` | Dibuja la imagen que sale al compartir el enlace y el ícono del celular |
| `src/js/relief.js` | El motor que inclina las fotos en 3D |
| `src/js/gpu.js` | Decide si el equipo dibuja en 3D o usa la versión ligera (sin tarjeta gráfica) |
| `src/video/` | Video de la cocina: `pit.mp4` (ancho), `pit-tall.mp4` (celular) y `pit.webp` (imagen fija) |
| `src/photos/` | Fotos reales del local (`storefront`, `outlaw`) |
| `src/photos/food/` | La comida recortada por piezas, cada una con su mapa de profundidad (`-depth`) |
| `src/img/` | Imagen de reserva, costillas del menú y mantel |

## Cómo está hecha la comida

**Fotos reales:** la fachada y la papa en su caja (`src/photos/storefront.webp` y `outlaw.webp`), de su ficha de Google.

**Imágenes generadas con IA, solo para la propuesta:** la papa entera y sus capas (hechas a partir de su foto real), la Golden, la Monster, la bandeja, el Smoke Stack y las costillas. Muestran cómo quedaría la página, no su comida. **Hay que cambiarlas por fotos reales antes de publicar.**

Cada foto lleva un mapa de profundidad, así que se inclina como un objeto y no como un papel. Para cambiar una foto: recortarla sin fondo, guardarla con el mismo nombre que usa `tools/cutouts.py` y ejecutar:

```bash
pip install opencv-python-headless numpy pillow
python3 tools/sandwich.py carpeta-de-fotos   # solo si cambia el sándwich
python3 tools/cutouts.py carpeta-de-fotos vista.png
npm run build
```

Las zonas donde se separan las capas y los platos están anotadas dentro de esos dos archivos y hay que ajustarlas a cada foto nueva.

## El video de la cocina

Sale del video que el restaurante tiene en bbqrochester.com, tomado de una grabación de pantalla. Son cuatro momentos: se abre el ahumador, el corte del brisket, las costillas y la bandeja servida. La apertura y la bandeja van en cámara lenta y se recortó la franja con la dirección web.

**Antes de publicar la página oficial:** pedir el archivo original (se verá más nítido) y permiso para usarlo, también de quienes salen. Los tiempos de cada momento están en `data-at` dentro de `src/index.html`.

Al bajar, el humo llena la pantalla y al despejarse aparece la bandeja (`pitStart()` en `src/js/main.js`).

## Las animaciones

La papa, la bandeja y el sándwich corren solos al aparecer en pantalla, como un video. Se repiten solos y cada uno tiene un botón chico de pausa en la esquina; el aro muestra cuánto falta (`player()` en `src/js/main.js`). No hay que bajar la página para que avancen.

## Formulario de catering

Es una **muestra**: arma el pedido y lo copia, pero no lo envía a nadie. Para activarlo hace falta el correo o el número donde el restaurante quiere recibirlo.

## Pedidos en línea

Los botones de pedir llevan a la página de pedidos que ya usa el restaurante. No pasan por esta web.

## Datos confirmados con la foto de la fachada (junio de 2026)

- Nombre en el letrero: **Texas Bar-B-Q Joint**. En Google aparece como "Texas BBQ Joint".
- Horario de Spencerport: lunes a jueves 11 a 8, viernes 11 a 9, sábado 12 a 9, domingo 1 a 8.
- Bowls sMAK N Cheez y sMASH a $16, Country Fried sMASH Bowl a $17.
- Carnes de la papa: pulled pork, BBQ chicken o brisket.

## Por confirmar con el restaurante antes de publicar

- **Resto de los precios.** Salen de copias del menú en internet que no coinciden (la Famous Outlaw aparece a $14, $16 y $17.50).
- **La bandeja Round-Up.** La imagen muestra costillas, brisket y pulled pork. Falta saber si las costillas cuentan como una de las tres carnes.
- **Permiso para las fotos.** La fachada la subió un cliente a Google (Bruce Johnson) y es suya. La de la papa la subió el restaurante.
- **Logo.** El óvalo de lata con la Texas roja está en su ventana, pero hace falta el archivo original.
- **Horario de Greece.** Google muestra 11 a 7 el miércoles. Otro directorio dice lunes a sábado de 11 a 6. No coinciden, por eso la página dice que se llame antes.
- Calificación de Google (4.5, 1,242 reseñas): vista el 30 de diciembre de 2026.

- **Redes sociales.** No encontré cuentas que pudiera confirmar como suyas, así que el pie de página no las lleva.

Al publicar: cambiar `site` en `src/data.json` por la dirección final, quitar el aviso `.proposal` y la etiqueta `robots` de `src/index.html`.

## Lista de grabación

Celular en horizontal, 4K a 30 fps, con luz de ventana y sin flash. Para el humo y el corte del brisket, 4K a 60 fps: así se pueden poner en cámara lenta. De 8 a 10 segundos por toma.

**Fotos para reemplazar las imágenes generadas** (de frente y un poco desde arriba, sobre una cartulina gris o blanca, con luz de ventana y el producto completo en el cuadro):

- La Famous, la Golden y la Monster, con la misma distancia y altura de cámara.
- Las capas por separado: papa abierta, mantequilla, queso, sour cream, tocino y carne.
- La bandeja Round-Up desde arriba.
- El Smoke Stack de lado, y un costillar entero.

**Video:**

1. La Outlaw Potato armándose, desde arriba y de lado. Es la toma más importante.
2. El cuchillo cortando el brisket, muy de cerca.
3. El ahumador abriéndose con el humo saliendo.
4. El Smoke Stack terminado y una mano levantándolo.
5. El neón "Hot BBQ, Cold Beer" y la barra, de noche.
6. La fachada de día y de noche, con la bota y la puerta roja.
7. La familia o el equipo trabajando, con su permiso.
8. Una bandeja o mesa de catering.
9. En vertical: tres clips cortos para Instagram y TikTok.

Pedir también: el logo original, el menú actual y permiso por escrito para usar nombre y fotos.

## Notas de Google (Lighthouse)

Sin tarjeta gráfica (como en los servidores de prueba) la página usa las mismas animaciones sin 3D. Si los cuadros van lentos, se aligera sola (`pace` en `main.js`). La nota de búsqueda sale baja mientras exista `noindex` en `src/index.html`: hay que quitarlo al publicar la página oficial, no antes.
