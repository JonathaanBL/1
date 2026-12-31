# Texas Bar-B-Q Joint: propuesta de web

Rediseño de una página para Texas Bar-B-Q Joint (Spencerport, NY). Es una **propuesta**: lleva un aviso arriba y no aparece en Google (`noindex`).

## Verla

```bash
npm install
npm run build
```

- `dist/texas-bbq-joint.html`: un solo archivo con todo dentro, para mandarlo o abrirlo sin internet.
- `dist/index.html` con `dist/film`, `dist/img` y `dist/photos`: la versión para subir a un servidor. Carga la comida a medida que se baja, así que abre más rápido.

## Dónde se cambia cada cosa

| Archivo | Qué tiene |
|---|---|
| `src/data.json` | Menú, precios, horarios, enlaces para pedir y créditos de las fotos |
| `src/index.html` | Textos, direcciones y teléfonos |
| `src/styles.css` | Los colores están en las primeras líneas (`:root`) |
| `src/js/main.js` | El movimiento de la página |
| `src/photos/` | Fotos reales del local |
| `src/film/`, `src/img/` | La comida ya renderizada |

## Cómo está hecha la comida

No es IA ni fotos de banco. Está modelada con código (`render/food.js`) copiando la papa real de su ficha de Google, y renderizada con Blender Cycles (`render/kitchen.py`). Para volver a renderizar algo:

```bash
pip install bpy==5.3.1 numpy pillow
node render/export.mjs datos
python render/shots.py datos cuadros trabajos
for j in trabajos/*.json; do python render/kitchen.py $j; done
python render/pack.py cuadros
```

La tanda completa tarda cerca de una hora en 4 núcleos.

## Datos confirmados con la foto de la fachada (junio de 2026)

- Nombre en el letrero: **Texas Bar-B-Q Joint**. En Google aparece como "Texas BBQ Joint".
- Horario de Spencerport: lunes a jueves 11 a 8, viernes 11 a 9, sábado 12 a 9, domingo 1 a 8.
- Bowls sMAK N Cheez y sMASH a $16, Country Fried sMASH Bowl a $17.
- Carnes de la papa: pulled pork, BBQ chicken o brisket.

## Por confirmar con el restaurante antes de publicar

- **Resto de los precios.** Salen de copias del menú en internet que no coinciden (la Famous Outlaw aparece a $14, $16 y $17.50).
- **La bandeja Round-Up.** El 3D muestra costillas, brisket y pulled pork. Falta saber si las costillas cuentan como una de las tres carnes.
- **Permiso para las fotos.** La fachada la subió un cliente a Google (Bruce Johnson) y es suya. La de la papa la subió el restaurante.
- **Logo.** El óvalo de lata con la Texas roja está en su ventana, pero hace falta el archivo original.
- **Horario de Greece.** Google muestra 11 a 7 el miércoles. Falta el resto de la semana, por eso la página dice que se llame antes.
- Calificación de Google (4.5, 1,242 reseñas): vista el 30 de diciembre de 2026.

Al publicar: quitar el aviso `.proposal` y la etiqueta `robots` de `src/index.html`.

## Lista de grabación

Celular en horizontal, 4K a 60 fps si se puede, con luz de ventana y sin flash. De 8 a 10 segundos por toma.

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
