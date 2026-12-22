# 🏠 Vivienda

Seguimiento vecinal de las **promociones públicas de alquiler** (SOMACYL / Junta de Castilla y
León) en **Valladolid y provincia**: en qué punto está cada promoción, **cuántas viviendas quedan
libres** y qué documento oficial lo dice. Una web de la comunidad de
[Aldea Pucela](https://aldeapucela.org).

**En vivo:** <https://vivienda.aldeapucela.org>

Sitio **estático** (HTML generado, sin framework y **sin ninguna dependencia**) que se construye a
partir de unos JSON generados a diario por un script Node, ejecutado por **GitHub Actions** y
servido por **GitHub Pages**.

## El problema que resuelve

Pides una vivienda pública, entras en el sorteo, te dan un número… y desapareces en la niebla. No
hay ninguna página que te diga si la lista va por el 3 o por el 300. La información existe, pero
está repartida entre fichas web, PDF sueltos y anuncios de boletín.

Esta web no puede consultar tu expediente —ni quiere—, pero sí puede hacer dos cosas útiles:

1. **Ordenar lo que ya es público** por promoción: estado, plazos, documentos oficiales y la tabla
   de viviendas con su estado (libre / próximamente / ocupada).
2. **Registrar cómo cambia esa tabla día a día.** Cuando una vivienda pasa de libre a ocupada, la
   lista se ha movido. Es una señal indirecta, pero es real, comprobable y no necesita el nombre
   de nadie.

## Cómo funciona

```
tuyavivienda.es (ficha pública de cada promoción)
        │
        ├─ scripts/sync.mjs   (cron diario, GitHub Actions)
        │     1. robots.txt   → comprueba que se puede pedir; si no, aborta
        │     2. sitemap      → las 27 fichas de promoción de Castilla y León
        │     3. parseo       → solo hechos: cifras, estados, m², renta, enlaces
        │     4. reparte      → data/promociones.json      (índice)
        │                       data/promociones/<id>.json (detalle, vivienda a vivienda)
        │                       data/historico.json        (serie: libres/ocupadas por día)
        │                       data/fuentes.json          (URL + sha256 + fecha de captura)
        │
        ├─ scripts/check-privacidad.mjs  → falla si algo parece un dato personal
        ├─ scripts/build.mjs             → dist/ (HTML estático, funciona sin JS)
        └─ commit + deploy → GitHub Pages
```

**Lo que nunca hace:** tocar los listados de admitidos y adjudicatarios. Llevan nombres de personas:
se enlazan a la web oficial y no se descargan ni se leen jamás. De los boletines (BOCYL, BOP) sí se
lee el texto, para sacar los plazos. Ver [`docs/privacidad.md`](docs/privacidad.md)
y los [invariantes](CLAUDE.md).

## Avisos: que no se te pase el plazo

La actualización diaria detecta lo que ha cambiado (`scripts/avisos.mjs`) y lo saca por tres
canales. Ninguno pide nada a nadie: **no hay cuentas, ni correo, ni suscriptores que custodiar**.

| Canal | Qué es | Dónde |
|---|---|---|
| **Me interesa** | Marcas promociones y la portada te abre con lo tuyo y con las novedades desde tu última visita. Vive en tu navegador (`localStorage`), como una cookie: no viaja a ningún servidor. | Botón en cada tarjeta y ficha |
| **Calendario** | Cada plazo entra en tu calendario con avisos a 21, 14, 7, 3 y 1 días y el día del cierre. Te avisa tu móvil. | `/plazos.ics` y `/promocion/<id>/plazos.ics` |
| **RSS** | Los mismos avisos, para lector o para enchufar a Telegram. | `/avisos.xml` y `/promocion/<id>/avisos.xml` |

Se avisa de: plazos que se acercan, convocatorias nuevas en boletín, listados publicados, apertura
y cierre de procedimiento, y viviendas que quedan libres o se adjudican.

### Los plazos salen del propio boletín

`scripts/plazos.mjs` descarga los anuncios oficiales que enlaza cada promoción (**solo** BOCYL, BOP
y correcciones: los listados con nombres no se tocan), les extrae el texto con un lector de PDF
propio y sin dependencias (`scripts/pdf.mjs`) y busca la regla tal y como está escrita:

> «Los interesados dispondrán de un plazo máximo para presentar sus solicitudes […] que concluirá a
> los **quince días naturales**, contados desde el día siguiente a la **publicación de este Acuerdo
> en el Boletín Oficial de la Provincia** de Valladolid.»

Esa regla, más la fecha de publicación del boletín —que va en la cabecera de todas sus páginas—, da
la fecha exacta. Cada plazo se publica con **la cita literal**, el enlace al PDF y el `sha256` del
documento, para que cualquiera pueda comprobarlo. Si el plazo cuelga de un hecho que aún no ha
ocurrido («diez días desde que se publique la lista provisional»), **no se inventa una fecha**: se
enseña la regla.

El PDF se lee en memoria y no se guarda. `config/plazos.json` sigue existiendo solo para corregir a
mano lo que la extracción haga mal: una corrección manual gana siempre.

```bash
npm run plazos            # descarga los boletines nuevos y extrae los plazos
npm run avisos            # detecta novedades y plazos que se acercan
node scripts/plazos.mjs --releer   # vuelve a leerlos todos
```

## Las páginas

| Ruta | Qué es |
|---|---|
| `/` | Todas las promociones con su estado y cuántas viviendas quedan libres. Filtros por provincia y situación. |
| `/promocion/<id>/` | Ficha: disponibilidad vivienda a vivienda, histórico de ocupación, «¿en qué punto está mi solicitud?» y documentos oficiales. |
| `/como-funciona/` | Los pasos del proceso en lenguaje claro, de la convocatoria a la lista de reserva. |
| `/avisos/` | Los cuatro canales de aviso, de qué se avisa y cada cuánto. |
| `/datos/` | Datos abiertos: los JSON, su licencia y cómo se generan. |
| `/fuentes/` · `/privacidad/` | De dónde sale cada dato y por qué no publicamos datos personales. |

La web es clara por defecto para todo el mundo. El botón «Oscuro» de la cabecera cambia al tema oscuro y
lo recuerda en el navegador de quien lo pulsa (`localStorage`, clave `vivienda:tema`); no se sigue la
preferencia del sistema a propósito, para que la decisión sea siempre de la persona. Las fuentes (Inter e
Inter Tight) van autoalojadas en `src/fonts/` y los iconos son un sprite SVG que genera `scripts/build.mjs`:
la web no carga nada de terceros.

## Estructura

| Ruta | Qué es |
|---|---|
| `scripts/sync.mjs` | Ingesta: robots + sitemap + fichas → `data/`. |
| `scripts/lib.mjs` | Parser puro y utilidades (robots, privacidad). Se prueba sin red. |
| `scripts/red.mjs` | Cliente HTTP común: tiempo máximo, 3 intentos ante fallos de red con 5 s de espera y detalle de la causa. Los errores HTTP de la fuente no se reintentan. |
| `scripts/plazos.mjs` | Lee los boletines oficiales y extrae los plazos → `data/plazos.json`. |
| `scripts/pdf.mjs` | Lector de texto de PDF, sin dependencias. |
| `scripts/avisos.mjs` | Detecta qué ha cambiado y qué plazos se acercan → `data/avisos.json`. |
| `scripts/build.mjs` | Generador del sitio estático → `dist/` (incluye RSS y calendario). |
| `scripts/contexto.mjs` | Cruza los datos abiertos de la JCyL (población y viviendas por municipio) con las promociones → `data/contexto-municipios.json`. Con `--actualizar` mira la ficha del conjunto y baja el CSV solo si la Junta ha publicado datos nuevos. |
| `scripts/check-privacidad.mjs` | Test que impide publicar cualquier cosa que parezca un dato personal. |
| `src/styles.css` · `src/app.js` | Hoja única y el único JS (filtros, «me interesa» y tema claro/oscuro; la web funciona sin él). |
| `src/fonts/` | Inter e Inter Tight (OFL) autoalojadas: la web no hace ninguna petición a terceros. |
| `data/` | Datos generados. Única fuente de verdad del sitio. |
| `config/` | Lo poco que se mantiene a mano: correcciones de plazos, provincia de localidades que no son capital y nombres propios para los títulos. |
| `docs/` | `fuentes.md`, `privacidad.md` y `proceso.md` se publican como páginas del sitio; `verificacion-fuentes.md` es la nota técnica interna (robots literales, endpoints, estructura de la ficha) y no se publica. |
| `fixtures/` | Dos fichas reales guardadas para probar el parser sin red. |
| `fuentes/jcyl/` | Los dos CSV del Portal de Datos Abiertos de Castilla y León, comprimidos, con la fecha y el `sha256` de cada descarga en `captura.json`. Los baja el propio script, una vez al año, haciendo una **excepción consciente al robots.txt de la Junta** que está explicada en [docs/fuentes.md](docs/fuentes.md) y en `/fuentes/`. |

## Puesta en marcha

```bash
npm test                 # parser + plazos + avisos + privacidad (sin red)
npm run sync             # lee las fichas oficiales y regenera data/ (~1 min, 27 páginas)
npm run plazos           # lee los boletines y extrae los plazos
npm run avisos           # detecta novedades y plazos que se acercan
npm run build            # genera dist/ (web + RSS + calendario)
npm run actualizar       # todo lo anterior seguido, como en el cron
npm run dev              # build + servidor en http://localhost:8000
node scripts/sync.mjs --fixtures   # reprocesa fixtures/, sin red
node scripts/sync.mjs --limite 3   # ingesta parcial, para probar
node scripts/contexto.mjs          # solo recalcula el contexto, sin red
node scripts/contexto.mjs --forzar # vuelve a bajar los CSV de la JCyL
```

No hay `npm install`: el proyecto **no tiene dependencias**. Requiere Node 20+.

### Desplegar

**Un paso manual, una sola vez:** *Settings → Pages → Source = **GitHub Actions***. El workflow
intenta activarlo solo (`configure-pages` con `enablement: true`), pero en repositorios de
organización el token de Actions no siempre puede hacerlo y falla con
`Create Pages site failed. Error: Resource not accessible by integration`. Con el interruptor
puesto, el mismo workflow despliega sin tocar nada más.

El sitio se publica en `https://vivienda.aldeapucela.org` (fichero `CNAME` en la raíz, que el build
copia a `dist/` en cada despliegue) y sirve desde la raíz del dominio, así que todos los enlaces
internos son absolutos: `/styles.css`, `/avisos/`… Si algún día se moviera a una subcarpeta habría
que reescribir esos enlaces al generar; hoy no hace falta y no se generan prefijos.

Para probar el sitio con otra URL: `SITIO_URL=https://ejemplo.org npm run build` (solo afecta a las
URL absolutas del sitemap, el RSS y las etiquetas Open Graph).

La imagen de vista previa al compartir enlaces es `src/img/og.jpg` (1200×630, la misma para todas
las páginas). Si se cambia, hay que subir el número de `?v=` en las etiquetas `og:image` de
`scripts/build.mjs`: las redes sociales cachean la anterior por URL y si no cambia no la recargan.

La analítica es **Matomo** en `stats.aldeapucela.org` (`siteId` 28), incrustada por
`scripts/build.mjs` en todas las páginas. Sin cookies de terceros y sin perfilado.

## Cómo se mantiene al día

El circuito es un `cron` de GitHub Actions, **dos pasadas al día** (06:30 y 16:30 UTC). Con una
bastaría para el ritmo al que publica la fuente; la segunda existe porque GitHub retrasa y a veces se
salta las ejecuciones programadas.

Cada pasada: lee las fichas → descarga los boletines nuevos y extrae plazos → detecta novedades →
comprueba privacidad → commitea `data/` si algo cambió → genera el sitio → despliega.

Tres cosas que hacen que esto se pueda dejar solo:

- **Los commits solo aparecen cuando hay novedades de verdad.** La fecha de captura de cada promoción
  se conserva mientras su contenido no cambie, así que `git log` sirve para saber qué cambió y qué
  día. (La página de la fuente trae identificadores aleatorios en cada visita: su `sha256` cambia a
  diario aunque no haya novedades, y por eso el cambio se mide con una huella del **dato extraído**,
  no de la página.) Lo único que se anota cada día es el campo `comprobado`.
- **Si la fuente cambia de forma, no se publica basura.** Antes de escribir, `sync.mjs` comprueba que
  lo leído cuadra: número de promociones, nombres, localidades, cuántas publican tabla y cuántos
  documentos hay. Si algo se desploma, aborta y la web se queda con los datos anteriores.
- **Un corte de red puntual o la lentitud de Pages no tiran la actualización.** Las peticiones salen
  por `scripts/red.mjs` (hasta 3 intentos con 5 s de espera solo ante fallos de red; las respuestas
  HTTP de error se cuentan tal cual) y la publicación en GitHub Pages reintenta solo el despliegue a
  los 5, 20 y 60 s si el artefacto recién subido aún no aparece en el listado
  (`actions/deploy-pages#451`). La subida no se repite nunca: un segundo artefacto `github-pages`
  haría fallar el run por duplicado.
- **Si la actualización se rompe, se nota.** El workflow abre una incidencia con la etiqueta
  `actualizacion-parada` (solo una a la vez; necesita el permiso `issues: write`), y la propia web
  avisa en su cabecera si los datos llevan más de cuatro días sin comprobarse. Ese aviso lo calcula
  el navegador de quien entra: si el circuito muere, la web ya no se regenera y nadie más podría
  darse cuenta.

## Operación y mantenimiento

- **El cron** (`.github/workflows/update.yml`) corre dos veces al día. Si `data/` cambia, commitea y
  despliega en la misma ejecución. GitHub retrasa o salta crons: para forzarlo, *Actions → Actualizar
  datos → Run workflow*. Si falla un despliegue, no reejecutes ese mismo run (duplicaría el artefacto
  `github-pages`): usa *Run workflow* para lanzar uno nuevo.
- **Si la fuente cambia su HTML**, el sync avisará (promociones sin tabla o campos a `null`). Se
  arregla `scripts/lib.mjs` y se añade el caso al self-test; nunca se edita `data/` a mano.
- **Localidad nueva sin provincia:** el sync lo dice al final de la ejecución. Se añade a
  `config/localidades.json` a mano.
- **Añadir una provincia al alcance:** no hay que tocar nada. El sync ya captura toda Castilla y
  León; la portada filtra Valladolid por defecto y `?provincia=Burgos` muestra otra.

## Licencia y aviso

- **Código:** [AGPL-3.0-only](LICENSE).
- **Datos y contenidos del sitio:** [CC BY-SA 4.0](LICENSE-DATA) por Aldea Pucela. Son datos de
  hecho extraídos de fuentes oficiales, siempre enlazadas.
- **Población y parque de viviendas por municipio:** de la **Junta de Castilla y León**
  ([Portal de Datos Abiertos de Castilla y León](https://datosabiertos.jcyl.es)), reutilizados con
  su licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).
- Esta web **no es oficial** ni está asociada a SOMACYL ni a la Junta de Castilla y León. «TUYA» es
  una marca de la Junta y aquí solo se cita para decir de dónde sale la información.
