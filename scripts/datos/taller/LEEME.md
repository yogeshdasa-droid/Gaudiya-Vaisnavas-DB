# Taller de libros

Convierte los libros en texto limpio y en EPUB. La app es la matriz (los textos viven en su base de datos); los EPUB son copias para
leer fuera; los PDF no se tocan, los usa el Calibre de Whisper (decidido el 25-12-2026).

| Archivo | Qué hace |
|---|---|
| `epubs.mjs` | Los libros con buen texto → `O:\Gaudiya Vaisnavas DB\EPUB\<autor>\<título>.epub`. Solo lee la biblioteca. Con `--solo=6623`, uno. **Después de corregir libros en la app: `--iguala`** (con `--ver`, solo dice cuáles; en cuatro partes a la vez, `--parte=0/4`…, 45 s): hace otra vez los EPUB cuyas palabras ya no son las de la app. A los que la app guarda «por páginas» les pone los capítulos que tenía su EPUB (`leeepub.mjs`); si no los encuentra, lo deja (35: les faltan pocas palabras). El 30-12-2026: 121. Tres largos (#6969, #6970, #6911) salen siempre en la lista, por sus títulos: están bien. |
| `epub.mjs` | El EPUB en sí, y `lost()`: comprueba que no falte ni una letra ni un número. |
| `taller.mjs` | El programa de fondo: lee los libros que son foto, uno por uno. Arranca con Windows (`arranca.vbs`, acceso directo en Inicio). |
| `lee.mjs` | Dibuja cada página y la lee con Tesseract y el modelo IAST. Guarda página a página. |
| `letras.mjs` | Corrige las letras mal leídas con las palabras de la propia biblioteca (`vocabulario.mjs`). |
| `forma.mjs` | Palabras → párrafos, versos, títulos; quita cabeceras y números de página. |
| `descifra.mjs` | Los PDF con una letra propia («K®ß√a» por «Kṛṣṇa»): lee unas páginas dibujadas y vota qué es cada letra del PDF. Sale el texto que se tecleó, sin errores de lectura. |
| `uno.mjs` | **El conversor de la app** («Ajustes › Convertor PDF»): un PDF cualquiera → mira de qué está hecho, lo lee como convenga y hace su EPUB. |
| `capitulos.mjs` | Un libro bien leído cuyos títulos no se entienden (letra de adorno, devanāgarī): sus secciones otra vez, por los capítulos de su índice. No lee las páginas de nuevo. Con una carpeta, para ensayar; con `--dejar`, deja el texto y el EPUB del taller. |
| `signos.mjs` | Un libro impreso sin signos («Vrndavana»): le pone los que ya tenía el texto de la app, palabra por palabra, sin cambiar ninguna letra. Antes de `libro.mjs`. |
| `limpia-letras.mjs` | Lo descifrado por `descifra.mjs`, limpio antes de ponerlo: fuera las líneas de una letra bengalí o devanāgarī que no se puede leer, los títulos sueltos con lo suyo, y arreglos de cada libro (`OWN`). `node limpia-letras.mjs <carpeta> <carpeta donde escribe> [fichas] [--ver]`. Después `libro.mjs` (EPUB) y `cargar-uno.mjs` (app). |
| `libro.mjs` | Los libros de la app y sus archivos, y lo que se deja de cada uno: `textos\<ficha>.json`, su EPUB y su línea en la lista. `node libro.mjs <carpeta>` lo hace con lo descifrado. |
| `pone.mjs` | Los libros que ya leyó, listos para la app: `node pone.mjs <carpeta> [ficha,ficha]` hace su texto otra vez desde `paginas` (no lee nada de nuevo), por páginas o, los de `TITLED` y `CHAPTERS`, por capítulos. Corrige la «p» leída como «b» (`TALL_P`) y la «ā» como «á» (`acute`; los libros en español, en `SPANISH`); `--ver` enseña cada palabra que cambia. Después, `../ocr/pdfjs/cargar-uno.mjs <puerto> <ficha,ficha> <carpeta>`. |
| `junta.mjs` | Dos lecturas del mismo libro en una: la del taller y, donde una palabra suya no existe, la que tenía la app en ese sitio, si se le parece («Vishúu» ← «Vishnu»). Después de `pone.mjs` y **antes** de cargar el libro. Hecho para el Viṣṇu Purāṇa de Wilson (#6304). |
| `sobran.mjs` | Las letras que el modelo ve donde no hay: «gġreat», «kinġgdom», y «ṭo», «iṣ» en el Mahābhārata (`BARE`, impreso sin signos). Lo usa `pone.mjs`. |
| `nuevos.mjs` | Los leídos que aún no están en la app, y el texto de antes y el de ahora, uno a uno. Avisa si a un libro le faltan páginas (las que no se pudieron leer). |
| archivo `RITMO`, en la carpeta del taller | Con «alta», prioridad alta cuando no hay nadie en el PC; con «media», siempre la media; con «baja», siempre la más baja (para jugar con mando). Sin él, el taller elige. Se lee cada 15 s: no hay que pararlo. |
| archivo `RITMO al encender`, en la misma carpeta | El ritmo para la próxima vez que se encienda el PC, una sola vez: al arrancar pasa a ser `RITMO`. |
| `quedan.mjs` | Cuántos libros le quedan por leer, y cuáles. |
| `hari.mjs` | Un libro cuyo texto de la app es mejor que el del taller, pero con «Haṁ» por «Hari» y «Kaḥ» por «Kali»: el de la app, con esas palabras como están en la foto. Después de `pone.mjs`, en la misma carpeta. |
| `indice.mjs` | La lista `EPUB\indice.jsonl`: qué EPUB es de cada libro, y si la app tiene ya ese mismo texto (`app:true`: el libro se abre en su texto). |
| `cambia.mjs` | Cambia un PDF por otro y aparta el antiguo (se usó una vez, con la Govinda-līlāmṛta). `--volver` lo deshace. |

Todo lo que genera está en `O:\Gaudiya Vaisnavas DB\Taller de libros`: `Informe.html` (cómo va), `registro.log`, `estado.json`,
`paginas\<ficha>` (lo leído), `textos\<ficha>.json` (las secciones, listas para `../ocr/pdfjs/cargar-uno.mjs`), los botones de parar y seguir.
`lista.json` dice de qué clase es cada libro: `listo`, `foto`, `letras` (letras propias: hay que descifrarlas del PDF) o `sin texto`.

- El conversor de la app encuentra `uno.mjs` por `taller.json` (carpeta del taller); lo escribe `node uno.mjs --registrar`. Si se mueve el
  proyecto, volver a escribirlo. Sin él, la app enseña el conversor sencillo de antes. Lo leído queda en `convertidos\<clave>`, página a
  página: el mismo PDF, otra vez, sigue donde iba. Si lo descifrado reconoce menos del 90 % de las palabras, prueba también a leerlo como foto
  y se queda con lo mejor.
- El taller lee su código al arrancar: si se cambia `forma.mjs` o `letras.mjs`, hay que pararlo (fichero `PARAR`, esperar «parado») y seguir.
- Modelo de lectura: IAST e IASTuned de Shreeshrii (Apache-2.0, `tess5training-sanskrit-iast`), en `modelos\`. Medido con tres páginas de la
  Govinda-līlāmṛta contra su texto exacto: 94 % de las palabras con signos (con «Latin», 61 %) y cuatro veces más rápido.
- No usar `ocr/corregir-ocr.mjs`: convierte «Hari» en «Haṁ» y «Kali» en «Kaḥ» (63 de los 81 libros leídos en diciembre lo tienen; están
  en la lista `foto` para leerlos otra vez).
- PDF hechos desde la app o Edge: letra con ṇ, ṣ, ṁ enteras (Consolas). Con Cascadia Code salen en dos piezas y Acrobat no las encuentra;
  al comprobarlo, no normalizar (NFC) antes de comparar.
