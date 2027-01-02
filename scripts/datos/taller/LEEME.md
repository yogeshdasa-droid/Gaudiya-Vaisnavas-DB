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
| `repasa.mjs` | El corrector de `pone.mjs` (y `acentos.mjs`: «á» → «ā», «ñ» → «ṅ»…) otra vez por los libros del taller que ya están en la app. Escribe los que cambian para `cargar-uno.mjs`. Dos pasadas: la segunda no debe dar nada. |
| `rotos-2027-01-01.mjs` | Los 15 libros con las letras rotas (1-1-2027), cada uno con su cura; `rotos-rays-6042.mjs`, los títulos de un número con las columnas mezcladas. `node rotos-2027-01-01.mjs <biblioteca.db> <descifrados> <salida> [fichas] [--ver]` |
| `harmonist-baja.mjs` | *The Harmonist* antiguo (1927–1937), de archive.org a `O:\Gaudiya Vaisnavas DB\Taller de libros\harmonist`: PDF y texto de cada tomo, comprobados por su tamaño y su md5. Sigue donde lo dejó. |
| `harmonist-lee` → `-relee` → `-capital` → `-vota` | Por este orden: leen las páginas; otra vez las líneas malas; las letras grandes de cada artículo; y, para los tomos mal impresos, cinco lecturas de las que gana la mejor en cada palabra. Lo leído, en `harmonist\paginas`. |
| `harmonist-indice.mjs`, `.txt`, `-impreso.txt` | Qué artículos trae cada número y en qué página (`.txt`, a mano: `> antes => después` corrige un comienzo, `@45` es la altura en %). `--pon` lo escribe desde el índice impreso. |
| `harmonist-corta.mjs <carpeta> --tomos=31` | Corta un tomo en sus números: texto por artículos, portada y PDF (`--pdf`). `harmonist-pon.mjs <puerto> <carpeta>` los carga en la app. `harmonist-mensual*` y `rays-*`, las revistas de después. |
| `harmonist-web.mjs <cortado> <con-web> [--solo=27-]` | El texto de bhaktinotes.org (fiable: manda sobre lo leído) en los números que trae: del 25-01 al 31-08. En los demás, las palabras que se leen siempre mal (`harmonist-aprende.mjs`) y lo corregido a ojo: `harmonist-ojo.txt` (`= antes => después`, `<` el principio, `>` el final, `@ archivo.md` el artículo entero, de `harmonist-a-mano/`, que no va a GitHub). Su salida es la que se carga con `harmonist-pon.mjs`. |
| `anubhasya.mjs <archivo>` | El Anubhāṣya en inglés, de bhaktinotes.org: un libro con los capítulos que haya publicados; se puede repetir. La traducción tiene derechos: solo para la biblioteca privada. |
| `cb-espanol.mjs`, `cb-versos.mjs`, `bb-espanol.mjs`, `empareja.mjs` | El Caitanya-bhāgavata (#6738) y el Bṛhad-bhāgavatāmṛta (#6658, #6659) en español, otra vez desde su PDF, con el número de sus versos. `empareja.mjs` compara la prosa con la traducción inglesa verso a verso para saber de cuál es cada frase; los dudosos llevan «≈». Los lee `verse_told.rs`. |
| `devuelve.mjs` | Pone en su sitio las líneas que la regla vieja de `forma.mjs` quitaba de arriba de la página. No quita nada. |
| `mirar/` | Herramientas para revisar: principios y finales, fotos de trozos de página, títulos que faltan, qué cambia entre dos cortes. `letras-dibujadas.mjs`: las letras que un PDF trae dibujadas como curvas (traducciones que faltaban en el Bṛhad-bhāgavatāmṛta); `cab.mjs`, `art.mjs` y `peor.mjs`: un artículo de *The Harmonist*, entero o por sus extremos, y los que peor se leen. |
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
