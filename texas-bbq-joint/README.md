# Texas BBQ Joint: propuesta de web

Rediseño de una página para Texas BBQ Joint (Spencerport, NY). Es una **propuesta**: lleva un aviso arriba y no aparece en Google (`noindex`).

## Verla

```bash
npm install
npm run build
```

Abre `dist/index.html`. Es un solo archivo con todo dentro.

## Dónde se cambia cada cosa

| Archivo | Qué tiene |
|---|---|
| `src/data.json` | Menú, precios, horarios y enlaces para pedir |
| `src/index.html` | Textos, direcciones y teléfonos |
| `src/styles.css` | Los colores están en las primeras líneas (`:root`) |
| `src/js/food.js` | La comida en 3D, modelada con código |
| `src/js/scenes.js` | Cámaras, luces y movimiento |

La comida es 3D en tiempo real (Three.js). No hay fotos ni imágenes hechas con IA. `src/img/potato.webp` es una captura del mismo modelo, para los navegadores sin WebGL.

## Por confirmar con el restaurante antes de publicar

- **Precios.** Salen de resultados de búsqueda del menú en línea y varias copias no coinciden (por ejemplo, la Famous Outlaw aparece a $14, $16 y $17.50).
- **Colores y logo.** Los colores salen de las fotos del local en Google Maps. Falta el logo original en vector o PNG grande.
- **Horario de Greece.** Las fuentes no coinciden, por eso la página dice que se llame antes.
- **Carnes de la papa.** El 3D ofrece pulled pork, brisket y pollo.
- **Nombre.** En unos sitios es "Texas BBQ Joint" y en otros "Texas Bar-B-Q Joint".
- Calificación de Google (4.5, 1,242 reseñas): vista el 30 de diciembre de 2026.

Al publicar: quitar el aviso `.proposal` y la etiqueta `robots` de `src/index.html`.

## Lista de grabación

Celular en horizontal, 4K a 60 fps si se puede, con luz de ventana y sin flash. De 8 a 10 segundos por toma.

1. La Outlaw Potato armándose, desde arriba y de lado. Es la toma más importante.
2. El cuchillo cortando el brisket, muy de cerca.
3. El ahumador abriéndose con el humo saliendo.
4. El Smoke Stack terminado y una mano levantándolo.
5. La barra de madera y el letrero de Shiner con la Texas roja.
6. La fachada de día y de noche, con el letrero encendido.
7. La familia o el equipo trabajando, con su permiso.
8. Una bandeja o mesa de catering.
9. En vertical: tres clips cortos para Instagram y TikTok.

Pedir también: el logo original, el menú actual y permiso por escrito para usar nombre y fotos.
