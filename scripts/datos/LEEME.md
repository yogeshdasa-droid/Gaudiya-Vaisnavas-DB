# Scripts para cambiar los datos de Whisper (por grupos)

Ver DESARROLLO.md §7 «Método por grupos». Nunca sobre la BD real sin copia previa.

- Leer (solo lectura, sobre una COPIA; `BIO_COPY=<copia>\biodata.db`, Node 24):
  `node q.mjs <copia> "SQL"`, `node find.mjs "nombre" …`, `node notes.mjs <ids>`, `node full.mjs <ids>`.
- Ensayar: app de pruebas (`BIO_DB=<copia>` + `npm run app:dev`, puerto 9333) → `node cdp.mjs - @sri.js`.
- Aplicar: app instalada de Whisper en modo especial (puerto 9334) → `node cdp2.mjs - @sri.js`.
- Ejemplos de rondas: `adv.js` (Advaita), `nit.js` (Nityānanda), `sri.js` (Śrīnivāsa–Narottama–
  Śyāmānanda), `split.js` (separar fichas que mezclan personas). Todas comprueban el nombre de cada
  ficha antes de tocarla y no cambian nada si se ejecutan dos veces.
- `mapa-make.js`: genera `src/components/mapData.ts` a partir de Natural Earth 10m.

- **Fichas ordenadas** (27-12-2026), en `fichas/`: `plan-notas-y-lugares.mjs` y `plan-dos-notas.mjs` sacan los planes (`notas-y-lugares.json`, `dos-notas.json`) y `sobre-la-ficha.mjs` los pone; los 117 textos
  principales, en `fichas/textos/loteN.md` («@@ <ficha> <nombre>» empieza cada uno): `lote.mjs` los comprueba y parte, `textoprincipal.mjs` los pone, y `citas.mjs` busca cada frase entre comillas en la ficha y en los libros.
- **La familia** (27-12-2026), en `fichas/`: `familia.txt` es la lista a mano («hijo>padre palabra»; «-a>b» quita) y `familia.mjs <puerto> [--ver]` la pone sin tocar las demás líneas. Se puso antes de unir fichas: los números #1528, #1750, #1767, #2102 de la lista ya no existen.
- **Fuentes sin libro** (27-12-2026): `fichas/plan-fuentes.mjs <biodata.db> <plan.json>` → `campos-fechas.mjs <plan.json> <puerto>`, y `fichas/notas-de-lineas.mjs <puerto> fichas/notas-de-lineas.json`.
- **Fichas repetidas o mezcladas** (27-12-2026): `unir.mjs fichas/mirar8-unir.json <puerto>`, `fichas/mirar8.mjs <biodata.db> <puerto> [--ver]` y `unir.mjs fichas/mirar8-unir2.json <puerto>`, en ese orden. `mirar8.mjs` vale de modelo para separar: cada texto se escribe solo si sigue como se leyó.
- **Gurus y obras que no eran suyos** (27-12-2026): `fichas/gurus-y-obras.mjs <puerto>`, nueve fichas, el Árbol y la fecha de dos charlas; mira primero lo que había, y la segunda vez no hace nada.
- **Grabaciones sin canción** (27-12-2026): `canciones/colocar.mjs <puerto> <plan.json> [--pon]` las pone en su canción o en un grupo, con las mismas funciones de la app; no toca lo que ya se puso a mano, y la segunda vez no cambia nada.
- **Títulos de las charlas escritas** (27-12-2026), en `charlas/`: `titulos.txt` (número y título entero, a mano), `titulos-plan.mjs <biodata.db>` → `titulos.json`, y `titulos-pon.mjs <puerto>`. La segunda vez no cambia nada.

- **Rellenar huecos** (25-12-2026): `node campos-vacios.mjs <plan.json> [puerto]`, plan `[{ id, name, set: { campo: texto } }]`. Solo
  escribe en campos vacíos, comprueba el nombre y la segunda pasada no cambia nada. Planes: `campos-notas1.json` (124 fichas, de sus
  propias notas) y `campos-libros2.json` (25, de Digdarśanī, Navadvīpa-dhāma y la guía de Purī).
- **Cambiar un campo entero** (25-12-2026): `node campos-fechas.mjs <plan.json> [puerto]`, plan `[{ id, name, set: { campo: { from, to } } }]`.
  Solo cambia el campo si ahora pone exactamente `from`; si Whisper lo tocó después, lo dice y no lo pisa. Plan:
  `fechas-2026-12-25.json` (años de aparición y desaparición de 67 fichas, con su fuente).
- **Deidades nuevas** (25-12-2026): `node deidades-nuevas.mjs <plan.json> [puerto]`: crea la ficha si no existe, le pone la etiqueta «Deidades», su
  texto y la enlaza con sus tīrthas. Plan: `deidades-2026-12-25.json` (48).
- **Tīrthas, campos y personas** (25-12-2026): `node tirthas-campos.mjs <plan.json> [puerto]`: como `campos-fechas.mjs` (`from` / `to`), y añade
  personas sin quitar las que hay. Planes: `tirthas-2026-12-25.json` (220 lugares) y `nombres-lugares-2026-12-25.json` (8: «otros nombres»
  demasiado cortos, como «Gopinatha», que se llevaban a la gente de otros sitios). En «otros nombres» de un templo, nunca el nombre de la Deidad solo.
  `nombres-lugares-2.json` (2): Cakleśvara y Chatravana, sin el segundo nombre entre paréntesis.
- **Fotos de lugares y Deidades** (25-12-2026): `node fotos-lugares-deidades.mjs <plan.json> [puerto]`: foto principal solo si no hay, galería y
  autor en «Fuente». `fotos-2026-12-25.json` es solo la lista de lo que se puso (las imágenes ya están en la biblioteca).
  Para fotos libres: una sola petición a Wikipedia con muchos títulos (`prop=pageimages`, luego `imageinfo`); de una en una, corta (error 429).
- `versos/capitulos.mjs` (25-12-2026): títulos de los capítulos (BG, SB, CC) → `src/data/verse-chapters.json`, desde `O:\Whispers\versos`.
- `versos/canciones-mp3.mjs` (26-12-2026): qué canción es cada grabación de `_resources` cuando su nombre no lo dice, y cómo se llama cada cantante → `pref:songAudio`.
- `videos/convertir-rm.mjs` y `videos/titulos-prabhupada.mjs` (26-12-2026): los vídeos RealMedia de Śrīla Prabhupāda a MP4, al lado del original, y su título (el que enseña el propio vídeo al empezar).
- `versos/slokamrta.mjs` y `versos/giti-guccha.mjs` (26-12-2026): el Ślokāmṛtam y el Gauḍīya-gīti-guccha, de su PDF a secciones con cada verso en `::: verse …`; `versos/lineas-pdf.mjs` es
  la parte común (líneas de un PDF con su letra). A la app, con `ocr/pdfjs/cargar-uno.mjs` (admite `nuevo`, para un libro que aún no está).
- `versos/restos-web.mjs` (26-12-2026): quita de los libros de «Versos» los restos de la web («…abode.Text 4Text 6»). Aplicado: 1.771 versos.
- `unir-parejas.json` (25-12-2026): qué queda y qué se corrige en las cuatro parejas que se unieron.

## Tīrthas (lugares), desde el 04-11-2026
- `lugares-N.json` + `node lugares.mjs <json> [puerto]`: guarda lugares por nombre (2 pasadas = nada nuevo).
  Personas como `[id, rol]` o `["nombre exacto", rol]`; roles: sripata, samadhi, birth, lived, other.
- Abhidhāna (Desktop\BIOGRAPHYS): `heads2.mjs <out> términos…` (cabeceras), `look.mjs`, `ctx.mjs <out> antes después líneas…`,
  `grepnear.mjs <out> desde hasta antes después términos…`.
- `backup.mjs "<motivo>"`: copia comprobada de la BD real (VACUUM INTO) en Documentos › … › Copias de seguridad.
- `unmapped.mjs <copia.db> <out>`: fichas cuyo «Lugar» no sale en el mapa.
- `cdpfull.mjs <out> @script.js` (puerto 9333) y `reload9334.mjs` (recargar la app de Whisper).
- Cambios de datos del 04-11: `jayadeva-ravi.mjs`, `ramadasa.mjs`, `kasi-misra.mjs`, `prataparudra.mjs`.
