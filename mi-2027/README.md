# Mi 2027

Panel personal en español para organizar el año: metas, hábitos, calendario, entrenamiento, dinero, diario y lecturas. La montaña de la pantalla «Hoy» se ilumina a medida que se completa el día.

Es una página de Claude (artifact) hecha con HTML, CSS y módulos de JavaScript, sin paso de compilación. Usa Preact, incluido en `js/preact.js`.

## Archivos

- `index.html`, `css/app.css`
- `js/app.js`: navegación. Cada pantalla tiene su archivo: `inicio`, `hoy`, `plan`, `crecer`, `mente`, `cuerpo`, `dinero`, `ajustes`.
- `js/store.js`: lectura y guardado. `js/calculos.js`, `js/fechas.js`, `js/entrada.js` y `js/negocio.js`: cálculos sin pantalla, con pruebas.
- `js/google.js`: lectura de Google Calendar. Nunca crea ni modifica eventos.
- `img/`: imágenes generadas con IA para este proyecto.

## Datos

No hay datos personales en el código. Cada persona guarda los suyos en la base privada de la página:

- `data/users/<id>/perfil`
- `data/users/<id>/lists/<lista>/<documento>`, con las listas `metas`, `habitos`, `tareas`, `eventos`, `dias`, `rutinas`, `gastos`, `cuentas`, `ahorros`, `diario`, `libros` y `dejar`. En `dias` y `diario`, el documento se llama como la fecha (`AAAA-MM-DD`).
- `data/users/<id>/negocio`: solo cantidades, para la tarjeta opcional «Negocio». La página lo lee, pero no lo escribe.

```json
{"version":1,"actualizado":"2027-02-10T12:00:00-05:00","enviados_mes":12,"respuestas_anio":2,"por_aprobar":4,"por_contestar":1,"clientes":1,"ingresos_mes":{"USD":300,"CLP":0}}
```

Un campo que falta se muestra como «sin dato», nunca como 0. Pasadas 36 horas desde `actualizado`, la tarjeta avisa que puede estar atrasado.

## Probar

```sh
npm test
python3 -m http.server 8127
```

En local no existe la base de Claude. Para recorrer la página, carga antes `pruebas/claude-falso.js`, que la simula en el navegador.

## Publicar

Se publican `index.html`, `css/`, `js/` e `img/`. La página declara `db`, `user`, `ui` y, para Google Calendar, `mcp` con la herramienta `list_events` solamente.
