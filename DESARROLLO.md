# Gaudiya Vaisnavas DB — guía para continuar el proyecto

Documento para retomar el trabajo en el futuro (una persona o una sesión nueva de Claude).
Resume qué es la app, cómo está hecha, qué reglas no hay que romper y qué queda pendiente.
Última actualización: **26-12-2026** (versión **0.31.0**). Desde la 0.17.7 la app se llama **Vaiṣṇava-kośa** en
pantalla (logo: libro abierto con tilaka); el nombre interno (`productName`), el identifier y las carpetas siguen igual.

> **Para retomar con Claude**, basta con abrir esta carpeta y decir algo como:
> «Lee `DESARROLLO.md` y continuamos con Gaudiya Vaisnavas DB: quiero cambiar…».
>
> Lo que se hizo en cada versión está en [HISTORIAL.md](HISTORIAL.md): no hace falta leerlo, sirve para buscar.

---

## 1. Qué es

Aplicación de escritorio para **Windows** con **biografías vaiṣṇavas**: una ficha por cada santo
o devoto, con todos los textos sobre esa persona y búsqueda instantánea.

- Hecha con **Tauri 2** (ventana WebView2), **Rust** (SQLite + búsqueda FTS5) y **React + TypeScript**.
- Repositorio: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB (público). Rama `main`.
- Hermana de **GaudiyaDB** (`G:\Whispers\W-DataBase`), de la que se copió la base del código,
  pero es un **proyecto independiente**: no se toca nada de esa carpeta desde aquí, y las dos
  apps pueden estar abiertas a la vez.

### La idea clave: la base de datos ES la biblioteca

Al importar, el texto, las portadas y los PDF / Word originales se copian **dentro** de la base
de datos. Después las carpetas de origen no se vuelven a leer ni se modifican: todo se edita en
la app. Un solo archivo lo contiene todo (y la copia de seguridad es ese archivo).

- Base de datos: `%APPDATA%\com.whispers.biodata\biodata.db` (≈ 2 GB el 23-12-2026: 2.194 fichas,
  4.422 textos, 238 tīrthas).
- **Copias de seguridad**: automáticas (por defecto cada semana) y antes de cada cambio grande. **Nunca más de 3
  en total** (regla de Whisper, 23-12-2026: había 113 y ocupaban 91 GB): cuando la nueva se ha comprobado se borran las
  que sobran; quedan las más nuevas y una de al menos 6 días antes (`backup::too_many`; `scripts/datos/backup.mjs` hace
  lo mismo). Están en
  **`Documentos\Gaudiya Vaisnavas DB\Copias de seguridad\`** («Gaudiya Vaisnavas DB automática
  AAAA-MM-DD.db»), **fuera** de la carpeta de la app: desinstalar con «borrar los datos» no se las lleva
  (la 0.3.0 las ponía en `%APPDATA%\…\copias`, que también se lista). Ajustes › Copias de seguridad:
  hacer una ahora, cambiar la frecuencia, ver la lista, **restaurar** (antes de restaurar se guarda sola
  «… antes de restaurar …») y borrar. Las copias hechas antes de cambios grandes
  («biodata antes de …db», junto a la base de datos) también salen en esa lista.
- La base de datos **no** está en GitHub (es del usuario y es grande).

### Llevar la app a otro PC

El instalador trae **solo el programa, no los datos**. Los datos están en el archivo
`biodata.db`. Para tenerlo todo en otro PC:

1. En este PC: Ajustes › Copias de seguridad › **Guardar una copia en otro sitio…** (un pendrive, por ejemplo).
2. En el otro PC: instalar Gaudiya Vaisnavas DB, abrirlo y en Ajustes › Copias de seguridad › **Restaurar desde un
   archivo…** elegir esa copia.

Si no se restaura nada, la primera vez intenta importar las carpetas de `DEFAULT_SOURCES`
(`G:\Whispers\Data Bases\...`); si no existen, empieza vacía.

---

## 2. Reglas que no hay que romper

1. **Nunca borrar datos del usuario.** Tablas de datos: `persons`, `docs`, `sections`, `files`,
   `bookmarks`, `meta`, `person_photos`, `person_tree` y (formato 4) `history`, `person_tags`,
   `person_images`, `person_distinct`, `calendar_events`, (formato 6) `person_links`, (formato 7) `places`,
   `place_persons`, (formato 8) `place_photos`, (formato 10) `place_images`, `place_texts`, (formato 11) `quote`, `colour` y `nth` en
   `bookmarks` (lo subrayado), `verse_own` (las traducciones de versos que escribe Whisper) y `doc_chapters` (capítulos encontrados: si se borra, se buscan otra vez). Si cambia su estructura → subir `DATA_VERSION` en
   `src-tauri/src/db.rs` y escribir una migración que conserve todo. Un programa viejo se niega
   a abrir una base de datos de formato más nuevo (para no estropearla).
2. Tablas **derivadas** (se pueden reconstruir): `sections_fts`, `docs_fts`, `persons_fts`,
   `verse_index`, `verse_index_places`.
   Si cambian las reglas de búsqueda / plegado → subir `FTS_VERSION` (se reconstruyen solas al abrir).
3. `src-tauri/src/fold.rs` y `src/fold.ts` hacen **lo mismo** (quitar diacríticos y variantes:
   `krishna` = `krsna` = `kṛṣṇa`). Si se cambia uno, cambiar el otro igual.
4. Antes de un cambio masivo sobre los textos guardados, **hacer copia** de la base de datos
   (`backup::make`; desde un script, `scripts/datos/backup.mjs`) y dejarlo apuntado en `meta` para que se haga una sola vez.
5. Papelera: los textos, `docs.deleted`; las fichas, en `history` con `kind = 'gone'` (`store/gone.rs`: la ficha entera, y sus fotos y
   versiones se quedan bajo su número). «Borrar para siempre» solo desde Ajustes › Papelera.
6. **Lo que edita el usuario se guarda con lo que había** (`base`): si ha cambiado mientras tanto, el backend responde `stale` y la
   ventana pregunta (`src/edit.ts`, `store::Base`). Los scripts pueden llamar a `update_person` y `save_place` sin `base`.

---

## 3. Cómo trabajar

Requisitos: Node.js y Rust (en este equipo ya están). En PowerShell, si no encuentra las
herramientas, recargar el PATH:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
npm install            # solo la primera vez en un equipo nuevo
npm run app:dev        # abrir la app en modo pruebas (puerto 1421)
npm run typecheck      # errores de TypeScript
npm run lint           # fallos que TypeScript no ve (ESLint: hooks mal puestos, promesas sueltas…)
npm test               # pruebas de la interfaz (Vitest, sin ventana: src/**/*.test.ts)
cd src-tauri; cargo test   # pruebas automáticas de Rust (93, y 10 «ignored» que se piden aparte)
npm run app:build      # generar el instalador
```

- `npm test` y `vite` desde PowerShell y con «O:» en mayúscula (`Set-Location O:\Whispers\Bio-DataBase`): desde Git Bash fallan todas.
- El equipo es lento (Kaspersky): la primera compilación completa tarda ~6–10 min;
  después, tras cambiar solo nuestro código, entre segundos y 2 min.
- `npm run app:dev` usa **la misma base de datos real** que la app instalada: no tener las
  dos abiertas a la vez si se van a hacer cambios.
- Importación real a una base de datos de prueba (no toca la buena):
  `$env:BIO_DB = "C:\ruta\test.db"; cargo test real_import -- --ignored --nocapture`
- **Probar la app con una copia** (no toca la buena; imprescindible si se cambia `DATA_VERSION`,
  porque la versión instalada ya no abriría la base de datos): copiar `biodata.db` (+ `-wal`/`-shm`)
  a una carpeta y arrancar con `$env:BIO_DB = "C:\carpeta\biodata.db"; npm run app:dev`
  (`BIO_DB` solo funciona en modo pruebas). Las copias automáticas van entonces a `C:\carpeta\copias`.
- **Una sola ventana a la vez** (`tauri-plugin-single-instance`): abrir la app otra vez trae la que está abierta. Con `BIO_DB` no
  se aplica, para poder tener la de pruebas al lado de la buena (`$env:BIO_SINGLE='1'` lo activa para probarlo).
- No lanzar `cargo test` mientras `app:dev` está compilando: a veces el enlazador falla
  («unresolved external symbol»); se arregla con `cargo clean -p gaudiya-vaisnavas-db` y volver a compilar.

### Probar la interfaz desde Claude (capturas y clics)

Arrancar la app con la depuración de WebView2 activada y manejarla por CDP con un script de Node
(`Runtime.evaluate` para pulsar / leer, `Page.captureScreenshot` para ver la pantalla):

```powershell
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9333'
npm run app:dev
# luego: http://127.0.0.1:9333/json → webSocketDebuggerUrl de la página localhost:1421
```

Desde la página se puede llamar al backend con `window.__TAURI_INTERNALS__.invoke("comando", {...})`.
Para probar cosas que modifican datos, crear fichas de prueba (p. ej. «Zzprueba…») y borrarlas al final.

### Publicar una versión nueva

1. Subir el número de versión en `package.json`, `src-tauri/Cargo.toml` y `src-tauri/tauri.conf.json`.
2. `npm run app:build` (`scripts/build.mjs`) → en `src-tauri/target/release/bundle/nsis/`:
   `Gaudiya Vaisnavas DB_X.Y.Z_x64-setup.exe`, su firma `.sig` y **`latest.json`** (y el programa suelto
   en `src-tauri/target/release/gaudiya-vaisnavas-db.exe`).
   Firma con la clave privada **`%USERPROFILE%\.tauri\gaudiya-vaisnavas-db.key`** (sin contraseña;
   la pública está en `tauri.conf.json` › `plugins.updater.pubkey`). **Esa clave no está en GitHub:
   si se pierde, las apps instaladas ya no aceptarán actualizaciones** (habría que instalar a mano una
   versión con clave nueva). Guardar una copia en lugar seguro.
3. Commit + push, y luego la release en GitHub (instalador **con guiones**, como dice `latest.json`):
   `gh release create vX.Y.Z <Gaudiya-Vaisnavas-DB_X.Y.Z_x64-setup.exe> <exe renombrado> <latest.json> --target main --title "Gaudiya Vaisnavas DB X.Y.Z" --notes-file notas.md`
   Las apps buscan `releases/latest/download/latest.json`.

---

## 4. Estructura del código

```
src-tauri/src/                       (Rust: datos y lógica)
  verse_index.rs  la base de versos de toda la biblioteca (derivada): reunir, guardar, buscar, página de un verso, obras
  verse_told.rs   los libros en español que solo dicen el número de sus versos: su traducción va a esos versos
  dictionary.rs   el Diccionario: una palabra en los glosarios y en la palabra por palabra de los versos
  verse_read.rs   saca los versos de un texto cualquiera, con su traducción, palabra por palabra, referencia y comentario
  verse_books.rs  los libros que numeran sus versos (Caitanya-bhāgavata) y los significados de SB, CC, BG
  verse_brs.rs    las tres ediciones del Bhakti-rasāmṛta-sindhu que numeran sus versos (cada una a su manera)
  verse_works.rs  las demás obras que numeran sus versos (Stavāvalī, Saṅkalpa-kalpavṛkṣa…): una tabla (`BOOKS`) y una manera de leer por cada clase de libro
  verse_cites.rs  las referencias, escritas o tecleadas de cualquier manera («Bhag. 10.14.8», «cb madhya 28.200») → una sola
  verse_sets.rs   los libros de versos que se leen por sus capítulos o canciones en «Versos»: Ślokāmṛtam, Kaṇṭhahāra y los cancioneros; y, para «Temas», sus apartados y quién cita sus versos
  verse_tidy.rs   lo que parece un verso y no lo es (índices, palabra por palabra suelta, frases en español) y las traducciones, limpias
  readers.rs  conexiones que solo leen, varias a la vez (`state.read`); la que escribe es `state.db()`
  library.rs  la Library de una ficha (carpeta del PC), los PDF de Calibre, el EPUB de cada libro y los archivos por trozos
  convert.rs  el Convertor PDF: arranca `scripts/datos/taller/uno.mjs`, cuenta cómo va y lo para; el libro hecho entra en la Biblioteca
  places.rs   tīrthas: datos, personas, fotos y textos
  pictures.rs las fotos de las fichas y los lugares, todas juntas, con su tamaño (Galería)
  overview.rs, chronicle.rs, check.rs   Panorama; cronologías (Digdarśanī); «Comprobar los datos»
  fill.rs, ai.rs   propuestas para rellenar fichas, también con un modelo de Ollama
  duration.rs, tiles.rs, web.rs   duración de audios y vídeos; satélite del mapa; webs dentro de la app
  main.rs     comandos que llama la interfaz; protocolo bio:// (portadas, PDF, fotos, imágenes);
              importación inicial (DEFAULT_SOURCES); trabajos en segundo plano; copia automática
              (20 s después de arrancar); limpiezas únicas al arrancar (notas, títulos, claves)
  db.rs       esquema de tablas, DATA_VERSION / FTS_VERSION
  replace.rs  buscar y reemplazar en toda la biblioteca (texto / regex / lista de palabras,
              respetando mayúsculas) y sugerencias de diacríticos (diccionario + lo aprendido
              de los textos que ya tienen IAST); store::replace_all escribe guardando versiones
  sanskrit.rs diccionario IAST de palabras gauḍīya (WORDS) y palabras inglesas que no se tocan (PLAIN)
  semantic.rs búsqueda por significado: trozos de ~1–1,6 KB → vectores de EmbeddingGemma por Ollama
              (http://127.0.0.1:11434, ureq), un byte por número, en su propio archivo «biodata-significado.db»
              junto a la base de datos (derivado: no va en las copias; se rehace solo)
  backup.rs   copias de seguridad: automáticas (metas backup_days, backup_total, backup_last), tres en
              total, lista, restaurar
  calendar.rs calendario vaiṣṇava: tithi y mes calculados (Sol y Luna al amanecer en Māyāpur,
              Meeus), lectura de fechas de las fichas («Bhadra Sukla Dvadasi», «8 October 1898»),
              calendario importado (.ics) con nombres → fichas, «hoy y próximos días», años para
              la línea de tiempo
  export.rs   exportar todo a Markdown (Fichas/ + Textos/, enlaces de Obsidian) y una ficha con sus textos
  store.rs    escritura: textos, secciones, fichas (person_key, unir, etiquetas), papelera, fotos
              y galería, versiones anteriores (history), clean_callouts, tidy_doc_titles,
              «Revisar» (textos vacíos, títulos dudosos), fichas distintas, rebuild_fts
  store/      partes de store.rs: versions, gone (papelera de fichas), merge (unir y deshacer), tree, marks
              (marcadores que siguen a su texto), tidy («Revisar», ocupar menos), tests
  import.rs   importador: Calibre (opf + portada + pdf), notas de Obsidian en carpetas A–Z
              (= una ficha cada una), duplicados por huella, «Rupa - v.1» → ficha «Rupa…»
  extract.rs  md / txt / pdf / docx / html y .doc antiguos (texto legible del binario;
              Word por COM se cuelga con estos archivos); fuente Balaram → IAST
  search.rs   búsqueda: palabras (Y), "frase exacta" (también “ ” « »), pal*, -excluir, OR;
              fichas, enlaces [[...]], marcadores
  text.rs     decodificación, división en secciones (>24 KB se corta cada ~6–16 KB),
              fragmentos de resultados, strip_callouts
  fold.rs     plegado de letras (ver regla 3)

src/                                 (React: la interfaz)
  App.tsx           estado general, atrás/adelante, menú contextual, diálogos
  sidePanel.ts      cuándo se apartan y vuelven la lista de la izquierda y los resultados
  enter.ts          qué abre Enter en el buscador
  prefs.ts          órdenes hechos a mano, en la base de datos (metas `pref:…`); persisted.ts, los ajustes de esta ventana
  edit.ts           guardar sin pisar lo que cambió mientras tanto
  reading.ts        cómo se leen los textos («Aa»: letra, papel, márgenes…) y dónde se dejó cada uno (pref `reading`)
  marks.ts          los nombres con signos o sin ellos (botón «ā» y tecla D): cambia el dibujo de las letras, nunca el texto (con pruebas)
  pages.ts, textpos.ts, quotes.ts, langOf.ts   cuentas del lector por páginas; la letra que está a la vista; encontrar
                    una frase subrayada aunque el texto haya cambiado; idioma de un trozo (para partir palabras)
  catalog.ts        «Búsqueda avanzada» sin la ventana, con pruebas: qué dice cada nombre (fecha, lugar, libro, idioma, qué es), los filtros con sus números y el orden
  themes.ts         los temas de «Temas» sin la ventana, con pruebas: qué capítulos son de cada uno, qué nombres hablan de él, sus canciones y el orden de lo que hay
  parikramas.ts     las rutas de «Parikramā» sin la ventana, con pruebas: las paradas y el camino, el kilómetro de cada una y qué grabaciones son de ese lugar
  tiles.ts          los cuadros de los mapas (Web Mercator): de grados a cuadros y al revés, y cómo se ven (`useMapLook`); los usan el mapa del Panorama y el de Parikramā
  topo/             el mapa topográfico, dibujado en el PC (31-12-2026): §5, «El mapa»
  lectures.ts       las charlas escritas en orden: fecha y nombre de cada título, la de antes y la de después, por meses, buscarlas (con pruebas)
  notesLinks.ts     los enlaces de las notas de una ficha, juntos en una línea (con pruebas)
  chapters.ts, pdfjs.ts   capítulos de los libros guardados por páginas («pp. 73–78»)
  chaptersEpub.ts   …y los de su EPUB, los cancioneros («Song 1»), los títulos marcados, y cuál índice es el mejor (`best`); `goodTitle`, qué es un título (con pruebas)
  leaders.ts        los índices impresos («Preface ........ xxiii»): cada entrada en su línea, sin cambiar ni una letra del texto
  api.ts            tipos y llamadas al backend; fileUrl() para bio://
  i18n.ts           todos los textos en español e inglés
  markdown.ts       renderMarkdown (estilos Literata/Inter) y renderSource (estilo «Editor»)
  personLinks.ts    nombres de fichas dentro de los textos → enlaces
  fold.ts           plegado (igual que fold.rs) para resaltar en el lector
  styles.css        la lista de los estilos, en su orden (el orden manda): están en styles/, uno por zona
  components/
    Sidebar.tsx     pestañas Fichas / Tīrthas / Deidades / Biblioteca / Marcadores
    Find.tsx        «Búsqueda avanzada»; useCatalog.ts, de dónde sale su lista, preparar las bibliotecas y buscar dentro de los textos
    Themes.tsx      «Temas»: la portada y la página de un tema; ItemPane.tsx, lo elegido en una lista, a su lado (el lector, la página de una grabación, la hoja de una canción o un archivo de una Library)
    FoundRow.tsx    una fila de lo encontrado y qué hace al pulsarla: la usan «Búsqueda avanzada» y «Temas». LibViewer.tsx, un archivo de una Library dentro de la ventana
    Parikrama.tsx   «Parikramā»: las paradas, el mapa y la página de la elegida; RouteMap.tsx, el mapa de una ruta
    Beside.tsx      una lista a la izquierda y lo elegido a la derecha (`useBeside`): Temas y Parikramā; `useSplit`: la raya que los separa se arrastra (doble clic: como estaba), también en Canciones
    Gallery.tsx     «Galería»: todas las fotos, en filas que llenan el ancho (`gallery.ts`: qué foto es de quién y dónde va cada una; `pictures.rs`: la lista, leyendo solo el principio de cada imagen)
    Lectures.tsx    las charlas escritas: su lista al lado del texto (`LectureList`) y la página sin ninguna abierta (`LecturesHome`)
    recordRows.ts   la lista de Fichas sin la ventana, con pruebas: qué filas tiene el árbol y dónde va cada una, nombres por letra, filtros
    PersonView.tsx  la ficha: imagen, datos, textos (uno → se muestra dentro), parecidas
    Reader.tsx      lector de un texto (barra, capítulos, pie, F11) y visor del PDF original
    reader/         ReaderText (el texto por páginas o deslizando), SectionView (una parte dibujada), SelectBar (subrayar),
                    AaMenu («Aa»), useChapters, ContentsPanel (la columna de un libro: portada, capítulos y marcas), PdfView (el PDF con su buscador)
    Topbar.tsx, StatusBar.tsx, Rescue.tsx   barra de arriba, línea de abajo, y la pantalla si la base de datos no se abre
    dialogs/        los diálogos: textos, fichas, tīrthas, versiones (Dialogs.tsx solo los reúne)
    Settings.tsx    Ajustes: General (+ calendario, exportar), Copias de seguridad, Revisar,
                    Carpetas de origen, Papelera, Ayuda (+ buscar actualizaciones)
    Calendar.tsx    calendario de Inicio (hoy y próximos 30 días)
    Tools.tsx       pestañas Reemplazar (y Diacríticos sánscritos) y Significado
    Review.tsx      pestaña Revisar y ayudante de fichas repetidas (dupKey estricto)
    Timeline.tsx, TreeView.tsx   línea de tiempo y árbol dibujado de la Paramparā
    lineageGraph.ts, treeBranches.ts, vamsaData.ts + vamsaDraw.ts   quién sale en Linaje, en el Árbol y en Vaṁśa, y dónde (sin
                    ventana, con pruebas); los tres colocan sus cajas con rowLayout.ts
    boxText.ts, boxes.tsx, useDrawing.tsx, HelpDot.tsx, PersonSearch.tsx   piezas comunes de los dibujos: nombres en dos líneas,
                    foto, «+12», mover y acercar, «?» y buscador
    audios/   names.ts (qué dice el nombre de un archivo), Transport (controles, barra de abajo, teclas), VideoScreen, Continue, PlayButton (la foto que se pulsa)
    Rail.tsx, Lineage.tsx, Vamsa.tsx, Panorama.tsx, PlaceView.tsx, HariKatha.tsx, Anthology.tsx, Audios.tsx,
    Verses.tsx (+ VerseList.tsx, los versos de un capítulo; VerseSets.tsx, los del Ślokāmṛtam y el Gīti-guccha; VersePage.tsx, la página de un verso), Songs.tsx (canciones), Dictionary.tsx (+ dictionary.ts), PersonLibrary.tsx, PersonAudios.tsx, Convertor.tsx   una pantalla cada uno (ver §5)
    Home.tsx (+ Today.tsx, TodayYears.tsx: «Hoy»), Results.tsx (+ Talks.tsx, VerseCard.tsx, useVerses.ts), ContextMenu.tsx (una opción con `more: [...]` abre las suyas ahí mismo: el «Más…» del menú de una persona), ui.tsx
    ScreenTabs.tsx  las pestañas de las pantallas que comparten botón en la barra; recordings.ts, título y sitio de una grabación
  phrase.ts, find.ts, pdfFind.ts   encontrar una frase por sus letras (sin signos, con una errata) en un texto o en un PDF
  devanagari.ts, synonyms.ts       la transliteración → devanāgarī; la palabra por palabra, en parejas
  verseRefs.ts      referencias de versos escritas de cualquier manera; resultTabs.ts, las pestañas de los resultados (con pruebas)
  verseSets.ts      los capítulos y canciones de un libro de versos: su sitio, el anterior y el siguiente (con pruebas)
  harmonist.ts      la página The Harmonist: números, fechas e índice de artículos; `isPrinted`, las revistas que se ven en sus páginas (con pruebas)
  bookView.ts       ¿un libro se abre en su texto o en su PDF?; convertJobs.ts, la cola del Convertor PDF (con pruebas)
  update.ts         ¿hay versión nueva en GitHub? (una vez al día; aviso en la barra de estado)
```

Direcciones internas de archivos (las sirve `serve_file` en `main.rs`):
`http://bio.localhost/cover/<docId>`, `/original/<docId>`, `/photo/<personId>`, `/image/<imageId>`.

---

## 5. Qué hace hoy

Cómo se llegó a cada cosa, versión por versión: [HISTORIAL.md](HISTORIAL.md).

**La barra, en cinco zonas** (`Rail.tsx`; se ordena en Ajustes › «Botones de la barra»):

| Zona | Qué hay | Código |
|---|---|---|
| Vaiṣṇavas | Fichas (barra lateral) y Linaje, con tres pestañas: Linaje, Árbol Paramparā, Vaṁśa (genealogías de los Purāṇas), Galería (todas las fotos) | `Sidebar`, `PersonView`, `Lineage`, `TreeView`, `Vamsa`, `Gallery`, `gallery.ts`, `pictures.rs` |
| Dhāma | Tīrthas (lugares, por zonas), Deidades (etiqueta fija) y Parikramā (la vuelta, parada por parada) | `Sidebar`, `PlaceView`, `places.rs`, `Parikrama`, `parikramas.ts` |
| Tiempo | Calendario, Línea de tiempo, Panorama (estado, mapa con viajes, ramas, año, obras) | `Calendar`, `Timeline`, `Panorama`, `journeys.ts` |
| Hari-kathā | Charlas escritas, Antología, Audios con dos pestañas (Audios, Vídeos) y Canciones (buscar en todo es el buscador de arriba) | `HariKatha`, `Lectures`, `Anthology`, `Audios`, `Songs`, `audioPlayer.ts` |
| Biblioteca | Textos y libros, The Harmonist (`Harmonist.tsx`, `harmonist.ts`), Versos, Temas, Diccionario, Marcadores | `Sidebar`, `Reader`, `Verses`, `verse_index.rs`, `Themes`, `Dictionary`, `dictionary.rs` |

- **Ficha**: datos, notas, enlaces (van en las notas tras `<!-- links -->`: `notesLinks.ts`), foto con marco de loto y
  galería, «Texto principal», «Library» (carpeta del PC en la meta `folder:<id>` + los libros de `Libros/<nombre>`),
  audios que la nombran, «Gaṇoddeśa» y «Vraja-Nitya-līlā», linaje y familia. Versiones anteriores de todo.
- **Etiquetas fijas** que cambian cómo se comporta algo (constantes en `api.ts`): «Homónimos», «Poetas», «Deidades»,
  «Bhāgavata-maṇḍala» y «Favoritas» en las fichas, y `original` en los textos (uno que
  se abre siempre en su PDF).
- **Lector**: un libro se abre en su **texto** si es bueno, y si no en su **PDF** (`bookView.ts`, §7 «0.29.0»); el ojo
  cambia de uno a otro y se recuerda en cada libro; el botón EPUB lo abre fuera, y también desde las listas (`EpubButton.tsx`; los que tienen, `list_epubs`, leídos al rato de abrir y en `EpubsContext`) (los de Calibre están en el PC y no en la base de datos: `bio://…/src/<id>`); «¿Dónde está este libro?». Bloque de verso:
  `::: verse REF … :::`.
- **Mapa del Panorama, qué lugar es cada punto** (`places.ts`): primero el lugar guardado que se llama igual que el punto (`placeCalled`), después por
  sus otros nombres. La zona entre paréntesis, «Brahma-kuṇḍa (Vṛndāvana)», no es otro nombre (`WHERE`). Pruebas: `places.test.ts`.
- **Buscador, uno para todo** (0.26.0): los resultados van en pestañas con su número, Todo / Fichas / Charlas / Versos / Lugares / Textos
  (`resultTabs.ts` decide cuál se abre: escribir desde Versos empieza en «Versos», desde Audios o Hari-kathā en «Charlas»). «#1139» o el
  nombre exacto y Enter abren la ficha; una referencia («bg2.13», «sb 10.14.8») abre el verso, y «sb 10.14» el capítulo; si no, el primer
  texto. Texto / Títulos / Significado y el orden, encima; los demás filtros, en «Más». En «Todo» y «Charlas», también lo de las bibliotecas de las
  fichas (`useInLibraries`), y «Verlo todo, con filtros» lleva las mismas palabras a la búsqueda avanzada.
- **Búsqueda avanzada** (28-12-2026; «Buscar», en la barra, y el botón de los filtros de la casilla de arriba): `Find.tsx`. Cada cosa es un `Item` de
  `catalog.ts` y sale de donde ya estaba (`useCatalog.ts`): grabaciones, canciones, bibliotecas de las fichas, textos, fichas y tīrthas. No se guarda nada nuevo.
  - **Lo que dice cada una se lee de su nombre**, de su carpeta o del principio de su texto; lo que no dicen se queda vacío, no se adivina. Los lugares, con
    `placeIn` (`audios/names.ts`), y los que las charlas ponen entre paréntesis sirven para los títulos de los vídeos.
  - **Nada dos veces**: los textos que son parte de una ficha cuentan como la ficha (`lifeOf`); un PDF cuyo texto está en la app es ese texto (`booksInApp`); y
    quien canta se llama como su ficha si solo puede ser ella (`whoAmong`).
  - **Los números de cada filtro** cuentan con los demás filtros puestos, pero no con el suyo: con 1973 elegido se ve cuántas hay de 1974 (`count`).
  - **Las palabras**: `find_everywhere` (textos, fichas y bibliotecas de una vez, 0,03–0,4 s) y `find_extracts`, los trozos solo de lo que se ve. Un clic abre el
    vídeo en su minuto, el PDF en su página y la charla con las palabras marcadas; al volver, la página está como se dejó (`was`).
  - **El índice de las bibliotecas** (`biodata-biblioteca.db`, `library.rs`): formato 2, con las palabras plegadas (Krishna = Kṛṣṇa). El de antes se convierte solo, sin
    leer otra vez los archivos (`fold_index`), y al abrir la búsqueda se añade lo nuevo de cada biblioteca, una detrás de otra (`usePrepared`): la primera vez, unos minutos.
- **Las palabras seguidas, primero** (28-12-2026): con dos palabras o más, los textos que las tienen una detrás de otra van antes (`Parsed::phrase`, `together_first`).
- **Búsqueda**: por palabras (FTS5, sin diacríticos), por significado (Ollama) y de versos (índice de toda la biblioteca,
  derivado, que se rehace solo).
- **Versos, la base de versos** (`verse_index.rs`; Whisper, 25-12-2026: «como el Vedabase»): `gather()` lee la biblioteca sin parar a nadie y
  `write()` guarda; unos 35 segundos. 81.086 versos (con los dos libros de abajo): los de «Versos» (`sure` 2), los de un libro que los numera (1: el Caitanya-bhāgavata, el
  Bhakti-rasāmṛta-sindhu y las obras de `verse_works.rs`) y los que están en los demás libros (0: Ślokāmṛta, Gauḍīya Gīti-guccha, Arcana-dīpikā…).
  - **Se prepara sola** unos segundos después de abrir la app, si no la hay o se hizo de otra manera (`prepareVerses`, `usePreparing` en
    `useVerses.ts`). Mientras tanto nada falla: `ready()` da 0 y cada función contesta «nada», los resultados avisan, y al acabar se busca otra vez.
  - **Versos agrupados** («SB 12.1.6-8»): el libro da una traducción para todos y está en el primero; `group_of` la da a los demás y lo dice.
  - **Bhakti-rasāmṛta-sindhu** (`verse_brs.rs`), entero, 2.150 versos en sus 23 capítulos, casi todos con traducción: `placed` lee la edición completa
    (#6065, «||3.1.8||»); `labelled`, la de Śrīla Bon Mahārāja (#6617, 1.1–1.4); `counted`, otra sin diacríticos (#6094, 1.3 y 2.1–2.5). Un número solo se
    pone si es seguro, y las tres no se contradicen en ninguno. Sus capítulos son las olas («1.2»), y en la página de la obra manda su número (`called`).
  - **Las demás obras que numeran sus versos** (`verse_works.rs`). Cada libro lo hace a su manera (`How`): «Text 23» (`Texts`,
    y `Prayers` si trae varias oraciones), «||41||» (`Bars`), «(41)» detrás del verso y otra vez detrás de la traducción (`Brackets`), o sin número, uno tras
    otro (`InOrder`). Un número que sale dos veces se quita: no se sabe cuál es el verso. Para añadir un libro: una línea en `BOOKS`, su nombre en
    `WORKS` (`verse_cites.rs`), y comparar sus números con los que citan otros libros y con su índice.
  - **Obras de teatro y cantos** (27-12-2026): `Acts`, por actos y escenas (Lalita-mādhava); `Verses`, por actos y con el texto en trozos («Text 9 (b)»: Vidagdha-mādhava, #6071); `Cantos(prefijo, primer capítulo)`,
    el Bṛhad-bhāgavatāmṛta (#5865, la edición limpia de 2.1 a 2.4; #6883, #6998 y #6999, escaneados). Lo de un escaneo (`is_scanned`, por el título) va detrás de lo de una edición limpia, y si las dos tienen el
    mismo número solo sale la limpia. Los nombres de los capítulos, en `CHAPTER_NAMES` (`verseRefs.ts`). Para ver qué lee de un libro: la prueba `book_real` (`BIO_DB` y `BIO_BOOK=<ficha>`), y toda la base, `verses_real`.
  - **Lo que se dice de un verso** (`said_beside`): primero los libros de Śrīla Nārāyaṇa Mahārāja, y a igual valor, la edición de la obra antes que quien la cita (`Note.of`). Una lista de referencias no es un verso (`only_references`).
  - **Gaura-gaṇoddeśa-dīpikā** (`Scanned`): el escaneo ha perdido los signos. Solo entran los versos que se leen y tienen traducción (89 de 215), sin palabra por
    palabra ni devanāgarī, y la página lo avisa (`lacksSigns` en `devanagari.ts`, `vp.poor`).
  - **Una obra que casi repite un verso** (Rādhā-rasa-sudhā-nidhi 173 y 242): dos números del mismo libro son dos versos (`another_number`).
  - **Libros de oraciones** (Stavāvalī, Stava-mālā): en «Versos», una fila cada uno con sus oraciones (`PRAYER_BOOKS` en `verseRefs.ts`).
  - **Dos veces el mismo número**: si el otro texto se le parece (35 %) es el mismo verso mal copiado, y se queda el que tiene todas sus sílabas
    (`in_metre`); si no, es un comentario, y no sale en la obra. Un verso del que «Versos» solo tiene un trozo (Manaḥ-śikṣā 2) se enseña entero, como
    lo traen los demás textos.
  - **Una referencia tecleada** (`findRef`) va a la estantería de «Versos» si la obra está entera allí (`isWholeWork`); si no, a la base. Los nombres de las obras
    con una o dos letras mal se reconocen (`misspelt` en `verse_cites.rs`), y un nombre de persona con un número ya no es una obra (`OF_A_WORK`).
  - **Libros de versos** (`verse_sets.rs`, `SETS`; Whisper: «el Ślokāmṛta y el Gauḍīya-gīti-guccha tienen muchos versos, también deberían estar en Versos»): el
    Śrī Ślokāmṛtam por capítulos y temas (2.028 versos) y el Śrī Gauḍīya-gīti-guccha, 6.ª edición, por canciones, con su autor (1.698 estrofas). Se leen en una
    hoja (`VerseSets.tsx`), con la palabra por palabra a un clic, y cada verso abre su página. Se reconocen por su origen (`narayana:2177`, `narayana:2191`), no
    por su número. Si el libro no está en la biblioteca, su fila no sale.
    - **Su texto lo dice todo** (así lo dejan `versos/slokamrta.mjs` y `versos/giti-guccha.mjs`): `::: verse SB 11.3.21 … :::` y, detrás, `<small>` con las demás
      referencias, `*Synonyms.*` y `**Translation.**`. `said()` lo lee tal cual, sin adivinar; `verse_read.rs` hace lo mismo con cualquier libro escrito así.
    - **Una estrofa es un verso** (`Entry.apart`): otros libros traen la canción entera de un tirón, y sin esto se la tragaban.
    - **Canciones, A–Z** (`SongsAZ`, `songsAZ` y `findSongs`; `at.az`): las 259 por orden alfabético, sin contar «Śrī», con letras para saltar y una casilla que busca
      por nombre, primera línea, autor o tema, escrito de cualquier manera («kôri» = «kari», «ĵadi» = «yadi»). Al volver de una canción, la lista está como estaba (`azWas`).
    - **Cinco cancioneros, canción a canción** (Whisper: «sí, pon las canciones de esos cancioneros una a una»): además del Gīti-guccha, «Songs of the Vaiṣṇava
      Ācāryas» (#6108, 60 canciones), Śaraṇāgati con su comentario (#6905, 51), Prārthanā (#6294, 53) y los Hindī Bhajanas (#6840, 23). Su texto lo hace
      `versos/cancioneros.mjs` desde los PDF, por la letra de cada cosa. El texto del Prārthanā no lleva signos («hari hari! bifale janama gonainu»): así está impreso, y así se
      deja; solo los nombres de las canciones los llevan. Para poner otro: su tabla en ese script, `cargar-uno.mjs`, una línea en `SETS` y subir `MADE`.
    - **Los otros 18 cancioneros** (0.36.0; Whisper: «haz lo mismo con el Kalyāṇa-kalpataru, el Gītāvalī y los demás cancioneros»): `versos/mas-cancioneros.mjs` tiene una entrada por
      libro en `BOOKS` (cada PDF se lee a su manera) y `versos/cancion.mjs` lo que es común. `node versos/mas-cancioneros.mjs <ficha> <pdf> <salida>` dice cuántas canciones y estrofas, y
      lo que le parece raro. Con estos son 23 cancioneros. Los de `PLAIN` (en `verse_sets.rs`) van sin diacríticos: su letra no se pone delante de la de otro libro (`is_good`).
      **Fuera a propósito**: #6740 y #6274 (escaneos con muchas erratas), #6913 y #6890 (solo fotos de las páginas), #6683 y #6856 (no son cancioneros), y los repetidos (#6445, #6951, #6439, #6014,
      los Kirtan Guide viejos y las ediciones viejas del Gīti-guccha).
    - **La misma canción en varios libros** (`songs.ts`, `allSongs`): se reconoce por cómo empieza (`begins`, sus primeras líneas, comparadas por su sonido: `apart` ≤ 1/5), no por su
      nombre, que cambia de un libro a otro. Es de la del primero de `SETS`, y su hoja dice «También en …». Entre todos, 934 canciones distintas. Lo que va entre paréntesis en el
      título de un libro posterior es solo otro nombre, y un nombre casi igual (una letra) es del libro que va antes. Sus grabaciones son las mismas en
      cualquier libro (`keyAt`). En la base de versos, los dos primeros de `SETS` van delante (`is_first`); los demás, detrás de ellos.
    - **Escuchar una canción** (`songAudio.ts`, `SongAudio.tsx`; Whisper: «sometimes the same song is sang by different artist, would be nice to choose which one»):
      las grabaciones son archivos de una carpeta del PC (biblioteca nº -2, `SONGS_LIB`; por defecto `O:\Gaudiya Vaisnavas DB\_resources`), con una carpeta por
      cantante. De qué canción es cada una lo dice su nombre, escrito de cualquier manera (`sounds`: «Gourangera duti pada» = «Gaurāṅgera du’ṭī pada»); si dos
      canciones empiezan igual («Hari hari kabe mora»), no se dice de ninguna, y tampoco si el archivo solo se llama «Kirtan 2» o «Bhajan» (`ANY`). Lo que se elige a mano va en la base (`pref:songAudio`: `of`, las canciones de un
      archivo; `singers`, cómo se llama cada carpeta) y manda sobre el nombre. Un MP3 nuevo en la carpeta sale solo al abrir la app otra vez.
      Suenan en el reproductor de «Audios» con `Track.song` (`at`, dónde está su letra): empiezan por el principio, a su velocidad, no se marcan como escuchadas, y al acabar no
      siguen con la misma canción de otro cantante; «anterior» y «siguiente» cambian de cantante.
      Toda la música junta está en **Canciones** (`Songs.tsx`; botón propio en la barra desde el 29-12-2026): por canción (las que tienen grabación; el nombre abre su letra) o por
      cantante (`bySinger`: todas las grabaciones, también las que no son de una canción del libro; «Escuchar todos» sigue de una a otra: `Track.song.by`). Lo mirado a mano: `scripts/datos/versos/canciones-mp3.mjs`.
      Desde el 31-12-2026 (Whisper: «cuando selecciono una canción con letra parece que se va a Versos»), **la letra se abre al lado de la lista** (`.song-side`; con menos de `ROOM` = 980 px, encima, con su botón de volver), y lo que se busca
      se encuentra también **en la letra** (`SongBookHits`: «En la letra», canciones; «En los cancioneros», libros enteros). «**Añadir**» (`AddSongs.tsx`; o soltar los archivos en la página): varios archivos o enlaces de una vez, cada uno con su canción, adivinada
      por el nombre (`songsOf`) y cambiable con `SongFinder`. **El lápiz cambia también de canción** (`SongName` → `ofSongs`; el título la sigue, `titleAfter`, si no era uno inventado por él).
      **Reconocer la canción por el oído no funciona**: probado el 31-12-2026 sobre las 31 «Por colocar»; de las cuatro que dio, ninguna. No volver a proponerlo.
    - **Poner una grabación o un enlace** (Whisper: «an option for me to add a song or link to some canciones that has no audio»): la canción que no tiene nada lleva un «＋»
      (`SongPlay`), y todas, el botón de su hoja; los dos abren `SongPicker` (en una página con lista, `useSongPicker`: el diálogo es de la página, porque la canción puede
      salirse de la lista al tener grabación). Un **archivo** se copia a la carpeta del cantante (`library_add_audio` → `library::add_audio`: nunca encima de otro, y el mismo dos
      veces no se repite; `folderOf` encuentra la carpeta por el nombre con que se enseña) y queda dicho en `of`. Un **enlace** va en `songAudio.links` (`withLink`, `pageOf`);
      sale como uno más de los que la cantan (`Recording.url`), se abre dentro de la ventana (`setSongPage`, que pone App) y no entra en el reproductor ni en «Por cantante».
    - **Los demás cancioneros** (`songBooks.ts`, `SongBooks.tsx`; «all those are»): los de la carpeta «Vaiṣṇava Song Book» y los que lo dicen en su título (`CALLED`): sus portadas, y
      buscar unas palabras dentro de todos. Su texto está cortado por páginas, no por canciones, menos el de los 23 que están una a una en «Versos», que salen los primeros. Una grabación que no es de
      ninguna canción del libro lleva un botón que busca su letra ahí (`wordsOf`).
      - **Lo que dice él manda sobre el título** (31-12-2026: «ese es un libro, no es cancionero»): etiquetas `cancionero` / `no-cancionero` en `docs.tags`, que llegan como `songs` en `list_docs`. Se ponen en `BookDialog.tsx` (los dos botones de la portada, o botón derecho › «Librería y Cancioneros…», en cualquier libro), junto con su librería (la carpeta `Libros/<nombre>`; comando `place_book`). Solo se escribe la etiqueta si hace falta (`songsMark`). Quitar uno de los que se leen canción a canción no quita sus canciones de «Por canción».
    - **Sin canción** (`looseSongs.ts`, `LooseSongs.tsx`; Whisper: «some are without linked, can you make me a section in "Canciones" so i can listen to them and put them
      somewhere»): las grabaciones que no son de ninguna canción de los libros (292 de 910). Las que lo dicen en su nombre van solas a un grupo (`groupOf`: Mahā-mantra, Kīrtanas,
      Oraciones y mantras, Gīta-govinda); las demás están «Por colocar», primero las que suenan parecido a una canción, que la proponen con un clic (`nearSongs`: una letra de cada
      cuatro; de `songsOf` se diferencia en que dice también las que no son seguras y las que empiezan igual). «Poner en…»: buscar la canción, un grupo de los cuatro o uno suyo, con las
      otras de su carpeta si quiere. Lo puesto se queda en su fila con «Deshacer» hasta que se mira otro grupo (`usePlacer`, `done`). Los grupos, en `songAudio.groups` (`"*maha"`…, o el
      nombre del suyo; `""`: sacada del que dice su nombre); lo que ya dice el nombre no se escribe.
    - **El lápiz de una grabación** (`SongName.tsx`, `useNamer`; Whisper, 28-12-2026: «¿de qué manera puedo cambiar el título?»): su título y quién la canta, cuando el archivo o su carpeta lo dicen mal.
      Está en las filas de «Por cantante» y «Sin canción», y en el diálogo de una canción. Se guarda en `songAudio.called` (por archivo; `callIt`, `asItIs`) y el archivo no se toca. Lo que se llamaría de todos modos
      no se escribe; el cantante que ya existe es ese, lo escriba como lo escriba (`whoIn` manda sobre `singerOf`); `""`: no se sabe. Con el título puesto, «Sin canción» propone las canciones que suenan como él (`heardAs`), y se
      sigue encontrando por el nombre del archivo. Si suena, la barra cambia en el acto (`player.rename`). Todo `songAudio` va por la ruta del archivo: si se le cambia el nombre en Windows, se pierde dónde estaba puesta.
    - **Los stotras** (`STOTRAS`): «Dāmodarāṣṭaka 3» y no «3», para once oraciones conocidas; salen enteras en «Otras obras».
  - **«Manaḥ-śikṣā 9 pt», «… p. 43»**: dice dónde se cita el verso, no cuál es; `verse_cites::read` no lo toma por su número. «ch. 59» deja la obra sin número.
  - **Página de un verso** (`VersePage.tsx`): devanāgarī, transliteración, palabra por palabra, traducción, significado, qué dicen otros libros
    y dónde está. Pulsar un verso en cualquier sitio abre su página; pulsar un libro lo abre **en el verso**. Arriba, siempre a la vista (`.verse-head`), el
    anterior y el siguiente con su número, y entre los dos una casilla para ir a otro (`refFrom`): lo que no se escribe se toma del verso abierto («14» → mismo
    capítulo, «3.14» → mismo canto, «5.3.14», «bg 2.13»). También con las teclas ← →.
  - **Los versos de un capítulo** (`VerseList.tsx`; Whisper, de los recuadros que había: «no me termina de gustar»): una sola hoja, con el papel y la letra de la
    página de un verso; el número delante, el verso, su traducción, y la fila entera abre su página. En los resultados y en «Hoy» (`VerseCard.tsx`), lo mismo en
    pequeño: la referencia primero, sin recuadros. «Otras obras», por orden alfabético (`byName`: sin contar acentos ni «Śrī»).
  - `without_steps` quita del final de la traducción los restos de la web de donde vino («…abode.Text 4Text 6»: 1.771 versos, casi todo el canto X y CC Ādi). En
    los libros de Whisper ya no están (`versos/restos-web.mjs`, 26-12-2026).
  - El devanāgarī lo escribe `devanagari.ts` a partir de la transliteración (en bengalí no: `isSanskrit`). Todo lo demás es de los libros, con
    el nombre del suyo debajo; nada inventado.
  - **Obras** (`works`): cada obra, una vez, con los versos de «Versos» y los de los demás libros juntos. Las que están enteras en «Versos»
    (`WHOLE_WORKS`) se leen por su estantería. Un verso que otro libro cita sale también en la obra de la que viene («īśvaraḥ paramaḥ kṛṣṇaḥ», CC Ādi
    2.107, es Brahma-saṁhitā 5.1), si lo dice más de un libro (`verse_index_works`, `called`). Una referencia a cualquiera de ellas abre su verso (`verses_typed`).
  - **Una errata no importa**: «guruve» encuentra «gurave» (`Near`, una letra de cada ocho). En la búsqueda de textos, si hay menos de 4
    resultados se buscan también las palabras que se diferencian en una letra (`with_near`) y se dice cuáles.
  - Los versos de los **libros** se juntan solo si son el mismo (cada uno tiene al menos el 60 % del otro, en trozos de 8 letras: `same_verse`).
    Las **citas** de los textos se pegan a cada verso que contienen; si no son de ningún libro, van aparte.
  - La tarjeta (`card`) sale con el libro **de origen** (`WORKS`, `origin`), no con el que lo cita; los otros, en «también en». La traducción y la
    palabra por palabra salen del propio verso o de otra copia del **mismo**, nunca de uno parecido.
  - **La traducción escrita por el usuario** (`verse_own.rs`, tabla `verse_own`, formato 12): en la página de un verso, «Escribir la traducción» o «Añadir la
    tuya». Va antes que las de los libros, que se quedan. El índice se rehace y sus números cambian: un verso encuentra la suya por sus letras, en
    cualquiera de las formas en que lo escriben los libros (`keys`), o por su referencia. Sale también en las tarjetas (`inTheirs`).
  - **Al juntar los versos parecidos** (`verse_index.rs`, `MADE` 13): se enseña la forma que más textos escriben igual (`ways`, `choose`), entre las que tienen casi todos los signos. Un grupo
    no se va con otro si sus versos principales no se parecen (`related`): así se perdía «oṁ ajñāna-timirāndhasya…». Una estrofa, y la misma con media de otra detrás, son dos (`with_another`).
    Los textos de un cancionero se leen aunque no lleven ni un signo, y sus estrofas nunca se toman por inglés (`is_named` en `verse_read.rs`).
  - **Libros leídos de una foto** (los del taller; `photo` en `Entry`, `DocRead` y `Out`): sus orígenes están en la preferencia `photoBooks`, que escribe `cargar-uno.mjs` (también para lo que viene de una web, `web:…`: casi siempre sin signos). Traen erratas, así
    que se leen los últimos y no votan cómo se escribe un verso: a uno que ya tienen otros solo le añaden sitio y traducción (y los signos, si nadie los tenía). Un verso que solo está en
    ellos entra si se lee bien (`readable`: 6 de cada 10 palabras, vistas en otros versos), y la referencia que solo dicen ellos se quita si ya es de otro verso.
    Los grupos van siempre en el mismo orden (`groups.sort_unstable()`): de dos ediciones que valían lo mismo salía unas veces una y otras la otra. Un `HashMap` nunca decide qué se enseña.
  - Si cambia la forma de hacerlo: subir `MADE`. El índice viejo se da por caducado y se rehace solo al buscar un verso (también a las 24 h
    si cambió la biblioteca). No es `DATA_VERSION`: es una tabla derivada.
  - Los títulos de los capítulos: `src/data/verse-chapters.json` (`scripts/datos/versos/capitulos.mjs`). SB 11.3–31 y 12 no los tienen.
- **Temas** (`Themes.tsx`, `themes.ts`; 29-12-2026, propuesta de Whisper: «like in the book Gauḍīya Kaṇṭhahāra or like the Contents on Śrī Ślokāmṛtam»): 28 temas en sambandha, abhidheya, prayojana y «Además».
  - **Los versos** son los capítulos de los dos libros (`slok` y `kan` en `THEMES`, por su número), sin copiar nada: se leen con `verse_set_section`. Los apartados del índice y de la casilla de buscar, con `verse_topics`.
  - **Lo que hay sobre el tema** (`aboutTheme`) sale del catálogo de la búsqueda avanzada, en este orden: lo dice su nombre (`says`, sin `not`), va sobre uno de sus versos (`verse`), o cita varios (`verses_quoted_in`, solo los 60 que más). Las canciones, por el capítulo de su cancionero (`songs`).
    Para que un tema encuentre algo más, o algo menos, solo hay que cambiar sus reglas en `themes.ts` y su prueba en `themes.test.ts`.
  - **La lista a la izquierda y lo elegido a la derecha** (`ItemPane.tsx`; idea de Whisper): el mismo lector, la misma página de grabación (`Audios` con `onLists`: solo la página, sin sus listas) y la misma hoja de canción de siempre, dentro de Temas.
    Al entrar se enseña lo primero de la lista, que no cuenta como leído (`quiet`). Con menos de 980 px (`ROOM`) no cabe: solo la lista, y un clic abre su página.
  - **El Kaṇṭhahāra** (#6174, `calibre:1234`) se rehizo entero con `versos/kanthahara.mjs <biblioteca.db> <salida.json> [informe.txt]` (963 versos, 19 capítulos; su letra, la de los mismos versos en los otros libros). Trae pasajes de varios versos en un bloque:
    por eso no cuenta verso a verso (`one_by_one`), y un pasaje no se lleva lo que otro libro tiene suelto (`NOTHING`, en `verse_index.rs`).
- **El mapa** (`src/topo`, 31-12-2026; Whisper: «me gusta más el MAP IGN»). Tres aspectos, los mismos en el Panorama y en Parikramā (`useMapLook`, `LookButtons`): «Mapa» (al empezar), «Satélite» y «Dibujo».
  - **«Mapa» se dibuja en el PC**: `biodata-topo.db` (`tiles::piece`; `tile/v|h|c/z/x/y`: formas, sombras y curvas de nivel) → `worker.ts` (`mvt.ts` lee las formas, `paint.ts` las pinta como el IGN) → una imagen por cuadro. Nítido a cualquier zoom; una pantalla, unos 0,3 s. Cómo se hace el archivo: `scripts/datos/mapa/LEEME.md`.
  - Donde no llega (o en un PC sin ese archivo), OpenTopoMap desde internet (`tile/topo/…`), guardando lo que se ve.
  - **Los nombres del mapa** (`names.ts`, `fit.ts`) los escribe la ventana, no la imagen: no se cortan, dejan sitio a los de la biblioteca y no repiten el que ya está («Barsana» junto a Varṣāṇā).
- **Un tīrtha de la lista** (31-12-2026) va derecho al mapa, con su página al lado (`tirthaOnMap`), lo que dice de él la biblioteca (`PlaceFinds.tsx`, `placeFind` en `places.ts`: `ELSE` y `FINDS`, los nombres que son también otra cosa) y las vueltas que pasan por él (`roundsAt`).
- **Las listas vuelven como se dejaron** (31-12-2026): el panel de la izquierda se cierra al abrir un libro y vuelve después con sus carpetas, su filtro y su altura (`useKept`, en `Sidebar.tsx`) y el último texto marcado (`noteOpened`, `.tree-row.last`); los resultados, a su altura (`keptAt`).
- **Parikramā** (`Parikrama.tsx`, `RouteMap.tsx`, `parikramas.ts`; 29-12-2026, idea de Whisper). En el código solo están **el orden de las paradas y el camino**; dónde está cada una, su texto y sus fotos son los de su tīrtha, en la biblioteca.
  - **La portada** (`Rounds`; 30-12-2026): las de `PARIKRAMAS`, en dos grupos (`group`: `short`, `long`), con la foto del tīrtha `cover`. La abierta va en `main.at`, como en Temas; cada una recuerda su parada y su pestaña (`seen`).
  - **No se inventa nada**: el orden es el del libro (`source`), el camino es el de OpenStreetMap (`path`, con su `credit`), y los kilómetros se miden sobre él (`kmAlong`). Un tīrtha con «approximate» en «Dónde» sale como «punto aproximado»; sin coordenadas, no sale en el mapa. `off`: no está en el camino. En una vuelta de menos de 2 km se cuenta en metros, y `kmAlong` es más estricto: todos sus lados están cerca.
  - **Una ruta nueva** es otro `ParikramaRule`: `stops` (el nombre exacto del tīrtha y cómo se busca en la biblioteca, `find`), `path`, y `says` (qué grabaciones y libros son de ese lugar, por su nombre y su carpeta: una que diga «Goverdhan» entra sola).
  - **De varios días** (Navadvīpa): `days` (el nombre de cada día y lo que dice), `day` en cada parada, y `path` es una lista, un camino por día (`pathsOf`). Los kilómetros se cuentan desde el principio de cada día. En el mapa, los otros días van apagados (`.other`), y al pulsar un día `fit` (`Fit`, en `RouteMap.tsx`) enseña su camino entero. Cada día es un `<div>` con su cabecera: así una de dos líneas no asoma por debajo de la siguiente.
  - **La grande de Vraja** (30-12-2026; programa de octubre de 2009): un día puede llevar `date`, `bus` y `round` (la vuelta corta que se hace ese día, con su botón); `moves`: la salida cambia. Sus caminos, en `parikramaPaths.ts`.
  - **Lo que encuentra una parada** (`matchesOf`): `find`, en los nombres y en los textos; `names`, solo en los nombres («yavat» es Jāvaṭa en un título y «mientras» en un verso).
  - **La flecha de atrás**: cada vuelta es un paso, y en Temas, cada tema (`samePlace` en App.tsx).
  - **Los tīrthas que falten**: `node scripts/datos/parikrama/fotos.mjs <plan> <carpeta>` saca las fotos de su PDF, y `poner.mjs <plan> <carpeta> [puerto]` crea los que no estén (por su nombre; dos veces = nada), con su gente (`people`, por el nombre de la ficha), añade los mapas del plan (`MAPS`) a la galería del suyo y corrige el punto de uno que ya estaba (`POINTS`, solo si sigue teniendo el que dice el plan: si lo movió Whisper, no se toca). `mapa.mjs` pone un mapa dibujado del libro sobre el terreno y dice dónde cae cada número. Las fotos son del libro, para uso privado: **nunca al repositorio ni a una web**.
  - **Dos lugares que se llaman igual** («Brahma-kuṇḍa» de Vṛndāvana y de Govardhana): la zona va entre paréntesis en el nombre, y una ficha es de uno solo si dice esa zona en el mismo trozo de «Lugar» (`saysPlace`, `places.ts`; las zonas, en `AREAS`: Vraja, Navadvīpa, Māyāpura y Māmagāchi).
- **Diccionario** (`dictionary.rs`, `Dictionary.tsx`, `dictionary.ts`; 29-12-2026): `look_up_word(palabra)` → `{glossary, words, more}`. No tiene tablas suyas ni cambia `DATA_VERSION`: lee lo que ya hay.
  - Tres fuentes: las secciones «Glossary»/«Glosario» de los libros, `verse_index.synonyms` y la palabra por palabra de la colección «Versos» (por el índice FTS). Las dos primeras se quedan en memoria (`Read`)
    mientras no cambien la firma de la biblioteca ni `verse_index_at`. Una palabra normal, de 5 a 20 ms; «ca» y «kṛṣṇa», 0,3 s.
  - Orden: la palabra, sus formas («Sus formas») y las compuestas («Palabras que la llevan»).
  - Se busca sin signos, pero se enseña separado por ellos (`spelling`): *rati* no es *rāti* ni *bhava* es *bhāva*; el guion no cuenta (sam-bandha = sambandha). Nada inventado: cada significado lleva a su libro o a su verso.
- **«Hoy»** (`Today.tsx`, en Inicio, junto al calendario): el vaiṣṇava del día (quien aparece o desaparece hoy o, si nadie, uno de la
  Guru Paramparā), las charlas de Śrīla Gurudeva que lo nombran, un verso y su lugar; todo de la misma persona cuando lo hay.
- **Audios y vídeos** se leen de la Biblioteca del PC (`library.rs`, biblioteca nº 0 = audios, -1 = vídeos); lo que añade el usuario (título, charla
  escrita, listas) va en las metas `audio_texts` y `audio_lists`; por dónde iba cada grabación, en la preferencia `audioLeft` (`positions.ts`),
  que entra en las copias (hasta la 0.22.1 estaba solo en la memoria de la ventana; se trae una vez).
  - **Un solo reproductor** para toda la ventana (`audioPlayer.ts`), con dos elementos, uno de sonido y un `<video>` que es suyo: `arrange()` lo
    pone en la página del vídeo o, si se sale de ella, en la ventanita sobre la barra. Se mueve de una vez (en la limpieza de un
    `useLayoutEffect`): si pasara un instante fuera del documento, el navegador lo pararía.
  - La página de una charla en partes es la misma para todas (`key` = la charla), para que la pantalla completa siga al pasar de parte.
  - En la lista (en una lista propia no), `items` junta las partes (`lecturesOf` en `names.ts`: «P1/P2», «Tape 6 A», «CHAP 21 A/B», «ISK10A…», y la primera que no dice
    nada, «CHAP 40» con «CHAP 40 B»; las dos caras de los «_org digi» están en carpetas distintas). Si se toca, comparar los grupos de antes y
    de después sobre todos los nombres: ninguno de los 531 se puede deshacer. Las palabras de «Vídeos» que cambian están en `t.au.video`
    y `wordsOf` las pone en lugar de las de Audios.
  - **La foto de cada vídeo** (`VideoThumb.tsx`): un fotograma del propio vídeo, hecho al ir a verse, tres a la vez, y guardado en el IndexedDB
    de la ventana (`video-thumbs`; no está en la BD ni en las copias: se vuelve a hacer). La que ya no se ve cuando le toca, se salta.
  - Un nombre que no dice nada («wc», «Class P2») se ve como «Holland, 1996» (`withClearTitle`); lo que decía queda en `raw`.
- **Ajustes**: apariencia, botones de la barra, calendario (.ics), base de datos y carpeta de Calibre, copias, papelera,
  Reemplazar y diacríticos, Significado, Convertor PDF (Balaram → IAST).

### Los dibujos: Linaje, Árbol Paramparā y Vaṁśa (24-12-2026)
- **`rowLayout.ts`** coloca los tres (dagre ya no se usa): cada generación es una banda, partida en las filas que hagan falta para no
  pasar del ancho de la ventana. Las líneas salen por abajo y entran por arriba, van por los pasillos entre filas y cruzan una fila
  solo por un hueco: nunca por detrás de una caja, y dos líneas distintas nunca una encima de otra.
- **La nota, el grupo y lo «discutido» de una línea** (`LinesDialog.tsx`, `treeLines.ts`; 27-12-2026): una ventana con todas las líneas de una persona. En Linaje, pulsando la línea (`.lin-hit`, ancha e invisible, encima de
  cada una), su número o el lápiz de la nota; en cualquier sitio, con el botón derecho en la persona. Solo escribe lo que cambia (`set_line_info`, `set_tree_group`).
- **Linaje** (`lineageGraph.ts`): hermanos sin nadie debajo, en una lista; desde 150 personas se pliega y cada una lleva su «+n».
  Lo abierto se recuerda por persona. Cada persona es un paso para la flecha de atrás (`LineagePlace`, `samePlace` en App.tsx).
- **Las relaciones salen de un solo sitio** (`relations`, en `paramparas.ts`; 27-12-2026): de ahí las toman Linaje, las paramparās y el buscador. Si el guru es también de la familia, su línea lleva `kin` («daughter», «second wife»…)
  y se escribe al lado de «dīkṣā». Los hermanos que ya tienen dibujado el mismo padre no llevan línea entre ellos.
- **Los grupos** se guardan siempre en español, en `grp`; `treeGroups.ts` los enseña en el idioma de la app (`groupName`) y guarda lo que se escribe (`keptGroup`). Un grupo nuevo que no esté en la lista sale tal cual en los dos.
- **Árbol** (`treeBranches.ts`): empieza por la línea principal (`startOpen`). `open`: ramas abiertas del todo; `way`: personas que se ven
  sin abrir a sus hermanos (al buscar una, o al resaltar una paramparā).
- **Vaṁśa** (`vamsaData.ts`): los 43 árboles, de cuál cuelga cada uno (`GOES_ON` y `COMES_FROM`: lo que el libro no enlaza; Vivasvān y
  Kaśyapa, como en el Bhāgavatam 9.1.10), las dinastías de la portada y `wholeLine` (la línea de un nombre hasta Brahmā).
  «Fichas con este nombre» distingue los acentos (Kṛṣṇā es Draupadī). Ver una ficha en Vaṁśa: `vamsa-records.json`.
- Al guardar el Árbol como .svg se quitan las fotos y los «+» (`data-app`).

### La lista de las fichas (26-12-2026; `Sidebar.tsx` `PersonList`, `recordRows.ts`, `styles/23-records.css`)
- **«Mi paramparā» en línea recta**: `treeRows` recibe `straight` (del primer guru al elegido, `wayDown`) y los pone uno debajo de otro, sin
  sangría y con su número; debajo de cada uno, primero sus otros discípulos y luego el siguiente. Nadie de la línea va dentro de una
  carpeta de su guru. Plegar a uno pliega solo a los otros (`beside`, no `closed`): la línea siempre está entera. De entrada se ven los que
  son pocos (`fewBeside`, hasta 5) y las ramas grandes van plegadas con su «+807». El botón ★ la quita: entonces va dentro del árbol, con
  sus líneas en dorado. Con «Plegar hacia atrás» no hay línea recta.
- **La línea dorada** pasa por el centro de las fotos: `BESIDE` (Sidebar.tsx) y `.spine` (23-records.css) van juntos; si cambia el ancho del
  triángulo, del número o de la foto, cambiar los dos.
- **Abrir el camino hasta alguien**: `openWayTo` (gurus y carpetas, también «Dīkṣā»); abrir o plegar a uno: `fold`, nunca `toggleNode` a secas.
- **Filtros de un clic** (`Quick`): sin foto, pocos datos (`fewDetails`: como mucho una de fechas, lugar, guru y obras), siglo y etiqueta. Se
  suman entre ellos y con lo escrito; siguen puestos si la lista se cierra al abrir una ficha, no al cerrar la app. En una lista filtrada no
  se arrastra. «Pocos datos» lee `overview` solo cuando se pulsa.
- La marca de doble clic es un punto (`.mark-dot`); en el Árbol dibujado sigue siendo el color de la caja.

### Un solo diseño (25-12-2026)
- **Cabecera de una pantalla**: `<PageHead t icon title sub help actions>pestañas y filtros</PageHead>` (`components/PageHead.tsx`). Una pantalla
  nueva la usa y no inventa la suya; la explicación larga va en `help` (la «?»). Los dibujos (Linaje, Árbol, Vaṁśa) usan `.lin-head`, igual.
- **`styles/19-one-look.css`** va detrás de todos menos el de imprimir: márgenes de página, cabecera, pestañas (`.seg`), filtros (`.pick`, con
  su casilla escondida dentro), botones neutros (`.btn.ghost`), todo de 32 px. `.btn` a secas es dorado: solo lo principal de un diálogo.
- **Un color, el dorado, para lo abierto o elegido.** Rosa, azul y verde solo donde quieren decir algo (Vaṁśa, las marcas del árbol).
- **La barra** enciende un solo botón (el último pulsado); si hay además un panel abierto, el otro queda solo un poco más claro (`Rail.tsx`).
- **Dos o tres pantallas en un botón** (0.26.0): `<ScreenTabs>` en su cabecera; `INSIDE` en `Rail.tsx` dice cuáles y arregla las barras ya
  guardadas. Para juntar otra: añadirla ahí y en `also` de `railEntries`.
- La fila de pestañas de Hari-kathā sale solo si alguna de las suyas está escondida de la barra (`kathaInBar` en App.tsx).
- **Los resultados** se cierran al abrir una pantalla desde la barra (`whole` en sidePanel.ts) y vuelven al escribir o al pulsar una carpeta;
  la flecha de atrás desde un texto los devuelve. El texto tiene siempre 560 px (`MAIN_MIN`): ceden los resultados y luego la lista.
- **Nada de páginas vacías**: Linaje sin nadie elegido enseña los favoritos (`favorites.tsx`, los mismos de Inicio) y Versos, los libros por
  obra, cantos y capítulos.
- **Un `useEffect` que devuelve algo que no es una función** tira la pantalla al salir («l is not a function»): `scrollTo` devuelve una promesa
  en WebView2; escribirlo entre llaves.
- La ventana de `app:dev` lleva abajo un letrero rojo: Whisper la confundió con su app (`StatusBar.tsx`, `import.meta.env.DEV`).

### Con signos o sin ellos: «Kṛṣṇa» o «Krsna» (28-12-2026; `marks.ts`, `styles/25-marks.css`)
- El botón «ā» de arriba, al lado del idioma, o la tecla D (si no se está escribiendo). Se recuerda en `letterMarks` (`usePersisted`).
- **El texto no se toca**: copiar, buscar, subrayar, los enlaces y la letra a la vista leen el texto de la pantalla, y perderían los signos. Lo
  que cambia es la letra: `plainFont` coge cada tipo de letra de la app, le deja solo las letras con signos y las dibuja con la que no lo
  tiene («ā» con el dibujo de «a»), y se lo da al navegador con otro nombre («Plain ui», «Plain mono»…), que en el CSS va siempre el primero.
  Con los signos puestos no hay nada con ese nombre y se usa la letra de siempre.
- Segoe UI y Cascadia Code se leen de Windows al pulsar el botón (`system_font`, en main.rs) y no salen del PC; las otras tres van en la app.
- **La ñ**: solo se quita al lado de una «c» o una «j» («jñāna», «pañca»), donde el español no la tiene nunca: «año» y «Señor» se quedan
  igual. Esa regla va dentro de la letra (tabla GSUB, `enyeTable`). Los acentos del español no se tocan.
- **Donde se escribe, siempre con signos** (`input`, `textarea`): si no, al corregir un nombre se perderían sin verlo.
- **Una letra nueva en el CSS**: con su variable (`--font-ui`, `--font-text`, `--font-serif`, `--font-mono`, `--font-script`, `--font-classic`),
  nunca por su nombre: si no, ahí se seguirían viendo los signos. Los avisos al dejar el ratón encima los dibuja Windows, y los llevan siempre.

### El lector (24-12-2026)
- **Todos los textos en la letra de máquina** (Cascadia Code; lo pidió Whisper): la letra es la variable `--font-text` (25-marks.css, según
  el `data-letter` que escribe `reading.ts` en `<html>`). Un texto nuevo en otra pantalla: `font-family: var(--font-text)`, nunca una letra fija.
- **Páginas**: el texto va en columnas CSS del ancho de la pantalla y se mueve con `translate3d`; dos páginas si caben (1040 px). Las
  partes se leen según hacen falta. Las charlas escritas van igual que los libros, en
  Kindle y por páginas (25-12-2026: Whisper quitó el pergamino); debajo de un audio o un vídeo, Kindle o Mandala (`BG_KEY` en Audios.tsx).
- **El sitio es una letra** (`anchor`: parte + letra), no una página: por eso no se pierde al cambiar el tamaño, el estilo o la ventana.
  Se guarda la letra donde se dejó, no la primera de la página (retrocedería un poco cada vez). Abrir un texto entero vuelve ahí;
  mirar un resultado o un marcador no mueve el sitio hasta la tercera página.
- **Qué empieza página**: los capítulos de verdad. Ni «(2)», ni el mismo título repetido, ni una frase cortada (`pages.beginsPage`).
- **Un libro se ve como en Readest** (30-12-2026; Whisper: «can we make it look exactly… as when I open them with the epub reader»): estilo `epub` («Libro» en «Aa»),
  página sin marco y dos a la vez desde 860 px, y a la izquierda `ContentsPanel`. Solo los libros (`isBook`: colección «Libros» o con EPUB), que tienen su propio estilo
  guardado (`bio.bookStyle`; la columna, `bio.bookPanel`): charlas y fichas siguen con el suyo (`readerStyle`). Con menos de 860 px o en F11, sin columna y con la lista desplegable. `styles/30-book.css`.
- **Capítulos** de los libros por páginas: el índice del PDF → los cantos («Song 1», `fromSongs`) → los del EPUB (`epub_chapters` en `library.rs`; solo si tiene el mismo texto) o los de su texto
  (índice impreso, líneas «Chapter…», las que cierran capítulo: `fromEnds`), los que digan más → los títulos marcados con «##» (`fromHeads`). Los elige `best`; y encima, los **puestos a mano**: una línea que empieza por un solo «# » es un capítulo y sale siempre, como está escrita (`withHand`). Se guardan en `doc_chapters`
  con el número de `FINDER` (hoy 3): si se cambia la forma de buscarlos, subirlo y se buscan otra vez al abrir cada libro. 248 de 311 los tienen; en los demás se ven las páginas.
  **Los libros de una pieza** (`inOnePiece`: «Krsna Book», «Krsna Book (2)»…; solo de la colección «Libros»): si pasan de `LONG_BOOK` letras, por sus líneas «Chapter Sixteen», con el nombre al lado o debajo
  (`fromLabels`); el índice impreso del principio no cuenta como capítulos, pero da los nombres; los del Caitanya-caritāmṛta, de `verse-chapters.json`. También se les pueden poner a mano.
  El sitio guardado es aproximado: `settle` guarda también sus primeras palabras (`said`) y `saidNear` las busca en la página. Al índice de un PDF enorme se le esperan 15 s, no más.
- El capítulo señalado es el pulsado mientras no se pase la página (`chosen` en `Reader.tsx`); después, el del sitio (`chapterAt`).
- **Subrayar** guarda la frase y cuál de sus repeticiones es (`quote`, `nth`), no su posición. Nada se subraya dos veces (`underlineOver` en `quotes.ts`, y `add_bookmark`): las mismas palabras
  cambian de color; las del mismo color que se tocan se hacen una, con las notas de las dos. Al pulsar lo subrayado, o al seleccionarlo otra vez, la barra tiene «Quitar», que se puede deshacer.
- Dorado solo para lo importante; botones y etiquetas, neutros. El loto, solo en Inicio.
- **Imprimir una ficha**: `styles/18-print.css`, el último. Un botón nuevo en la ficha con otra clase saldría en el papel: añadirlo a su lista.
  Para verlo sin gastar papel: `Page.printToPDF` por CDP en la app de pruebas.

### El PDF y la frase que se busca (25-12-2026)
- `reader/PdfView.tsx` (pdf.js, `web/pdf_viewer.mjs`): se abre en la página de lo que se buscaba, con la frase marcada, y tiene su propio
  buscador (Ctrl+F, F3), capítulos, página y tamaño. Los libros en letra Balaram se leen igual (`ofBalaram`).
- Se busca **por letras**: sin signos, sin guiones, aunque la frase pase de línea y con alguna errata (`phrase.ts`). Si el libro lo escribe de otra
  manera, se marcan todos los sitios donde pone **lo que pone el libro**. Un verso que no está entero se busca por mitades y por líneas.
- Un PDF escaneado o que no se puede leer: se abre el texto (`onLost`, `onError`).
- Los resultados llevan la frase entera primero (`toMark`, `toFind`): el lector va al sitio donde está, no a la primera palabra suelta.

### Si algo va mal (24-12-2026)
- **La base de datos no se abre**: la app se abre igual con la pantalla de rescate (`main::open_library` dice qué pasa: dañada, de una
  versión más nueva, no se pudo hacer la copia u otra cosa). «Volver a esta copia» aparta el archivo dañado, no lo borra
  (`backup::rescue`).
- **Cambio de formato**: copia «antes de actualizar» primero, y todos los pasos en una sola transacción (o todo o nada).
- **Una pantalla falla**: `ViewGuard` (`ui.tsx`) deja el resto de la ventana en pie; se vuelve a intentar al cambiar de página.
- **Páginas web guardadas**: se ven aisladas (`sandbox` en `library.rs` y en el marco): no pueden llamar a los comandos de la app.

### Archivos junto a la base de datos (se rehacen solos; no van en las copias)
`biodata-significado.db` (vectores, ≈ 320 MB) · `biodata-biblioteca.db` (miniaturas, y las palabras de las bibliotecas de las fichas) · `biodata-mapa.db`
(satélite) · `biodata-propuestas.db` (Rellenar fichas) · `biodata-duraciones.json` (duración de los audios;
`biodata-duraciones-1.json` la de los vídeos y `…-2.json` la de las canciones: una por carpeta).

### Cómo se mantiene rápida (23-12-2026)
- **Leer no espera** (`readers.rs`): lo que solo lee usa `state.read(|c| …)` (hasta 5 a la vez); lo que escribe, `state.db()`.
  Nunca un `read` dentro de otro. Lo que encoge o cambia el archivo entero (VACUUM, restaurar) va dentro de
  `readers.alone(…)`: Windows no deja recortar un archivo que otro está leyendo.
- Los trabajos largos (copias, importar, índices) abren su propia conexión, y una foto se prepara antes de `state.db()`.
- Nada de `LIKE '%…%'` sobre `sections` entera (524 MB de texto): primero las candidatas con `sections_fts`, como en
  `chronicle.rs`.
- **Al arrancar, pocas llamadas**: las cosas que se pedían una por libro van en una (`get_headings`: de 124 a 44 llamadas; Versos, de 35 a 2).
- **Comparar cada persona con cada lugar** se hace con los nombres ya plegados y agrupados por su primera palabra (`places.ts`): Tīrthas pasó de
  2,4 s parada a 0,11 s, y el Panorama de 1,8 s a 0,1 s, con la misma lista.
- Las fotos de más de 1,5 MB se guardan reducidas (`store::fit_photo`).
- **Un número no se usa dos veces** (`store::new_id`, metas `last:persons` y `last:docs`): las notas, los enlaces y
  «deshacer la unión» nombran las fichas por su número. Un script que inserte filas a mano tiene que respetarlo.
- Para medir: pruebas ignoradas `chronicle_same`, `semantic_real` y `shrink_real` con `BIO_DB=<copia>` y
  `$env:CARGO_PROFILE_DEV_OPT_LEVEL='3'`.

---

## 6. El usuario y cómo trabajar con él

- Habla **español** y **no es programador**: explicar en lenguaje claro, sin jerga.
- Le gusta leer el texto **tal como se ve en VS Code** (estilo «Editor») y **evitar clics**
  innecesarios (por eso la ficha con un texto lo muestra directamente).
- **No subir a GitHub hasta que lo haya revisado.** Commit / push / release solo cuando lo pida.
- Prueba la app a la vez que se trabaja: si se automatiza la interfaz, puede haber clics suyos
  mezclados; avisarle.

---

### Rellenar fichas a partir de los textos (cómo se hizo, para repetirlo)

Se hizo el 26-10-2026 con las 33 fichas de la Guru Paramparā. Los textos son prosa libre
(«was born in 1426 Saka…», «disciple of…»), así que no sirven reglas automáticas: **Claude lee
los textos** y escribe los datos. Pasos:

1. **Exportar** (solo lectura): un test temporal `#[ignore]` en Rust abre
   `%APPDATA%\com.whispers.biodata\biodata.db` en modo lectura y escribe, por ficha, un archivo
   `p<id>.txt` con sus textos (primero las notas de Obsidian, luego Goswami Grantha, luego Calibre;
   hasta ~25.000 letras por texto) y un `index.tsv` (id, nombre, padre en el árbol, campos actuales).
   Fichas de la Paramparā: `SELECT … FROM person_tree t JOIN persons p ON p.id = t.person_id`.
2. **Resumir**: un script de Node deja de cada ficha el comienzo (~3.500 letras) + las frases con
   palabras clave (born, appear, disappear, departed, initiat, disciple, guru, father, mother,
   village, wrote, Saka, A.D., tithi, manjari…). Unas 7.000 letras por ficha.
3. **Leer y anotar** en JSON: `{id, name, aka, appearance, disappearance, place, guru, disciples,
   works, notes}`. Criterios: en inglés como los textos; solo lo que dicen los textos (si no
   aparece, vacío); si las fuentes difieren, las dos («1500 (otra fuente: 1503)»); dīkṣā / śikṣā /
   sannyāsa indicados; en notas: padres, hermanos, identidad en Kṛṣṇa-līlā y hechos principales;
   avisar en notas si un texto es de otra persona con el mismo nombre. No poner en «otros
   nombres» palabras genéricas (Avadhuta, Namacarya…): ese campo se usa para unir textos.
4. **Guardar**: otro test temporal hace primero `VACUUM INTO "biodata antes de rellenar fichas.db"`,
   comprueba que el nombre de cada id coincide, **solo rellena campos vacíos** y guarda con
   `store::update_person` (así se actualiza también la búsqueda `persons_fts`).
5. Borrar los tests temporales (`git checkout src-tauri/src/search.rs`) y avisar al usuario de que
   reabra la app (si edita una ficha que tenía abierta podría pisar los datos nuevos).

Para «Otros vaiṣṇavas» (~1.850 fichas, 1.539 con menos de 2.000 letras) el usuario prefirió no
hacerlo de momento por el tiempo y el uso de Claude; si se hace, por tandas y con ayudantes en paralelo.

---

## 7. Pendientes e ideas

### 0.52.0 (2-1-2027): The Harmonist, con su sección; las revistas en sus páginas; más versos en español
- Archivos nuevos: `harmonist.ts`, `Harmonist.tsx`, `32-harmonist.css`, `verse_told.rs`. Ningún cambio en las tablas.
- **The Harmonist** (Biblioteca): los números salen de tres carpetas (`DIRS`): la revista de 1927–1937, *Rays* y el *Monthly*; todo lo demás (año, número, artículos, las partes de un mismo artículo) se saca de sus títulos.
  Un número nuevo solo tiene que llamarse como los otros (ejemplos, al principio de `harmonist.ts`). Si no hay ninguno, la página lo dice.
- **Páginas | Texto**: las revistas impresas (`isPrinted`) se abren en su PDF aunque su texto sea bueno (`pictures` en `bookView.ts`); el botón de dos lados cambia y se recuerda en cada número.
- **Traducciones por número** (`verse_told.rs`, `MADE` 16): «<small>12–13</small> …» en el Caitanya-bhāgavata y «::: verse 1.20–23» en el Bṛhad-bhāgavatāmṛta. En la biblioteca de Whisper, los versos con traducción en español pasan de 4.337 a 16.991.
  La base de versos se rehace sola la primera vez que se abre esta versión (≈ 1 min).

### 0.51.0 (31-12-2026, por la noche; publicada el 1-1-2027): la Galería, la raya que se mueve y los libros en su sitio
- Archivos nuevos: `pictures.rs`, `gallery.ts`, `Gallery.tsx`, `31-gallery.css`, `dialogs/BookDialog.tsx`. Comandos nuevos: `list_pictures`, `place_book`. rusqlite, con `blob` (leer solo un trozo de una imagen). El formato de los datos no cambia (12). 186 pruebas de Rust + 14 «ignored», 389 de la interfaz.
- **Galería**: 1.898 imágenes en 0,23 s; las repetidas salen una vez, con todos sus dueños (se reconocen por su tamaño y sus primeros 32 KB). Las 112 hojas de libro («página») van aparte. `offsetTop` cuenta desde la ventana, no desde la página: para saber dónde empieza la pared, `begins()`.

### 0.50.0 (31-12-2026): el mapa, dibujado en el PC
- `src/topo` y las rutas `tile/v|h|c` (§5, «El mapa»); el archivo `biodata-topo.db` (166 MB) va aparte del instalador: sin él, OpenTopoMap desde internet. Varṣāṇā y Kāmyavana en Parikramā, los tīrthas derechos al mapa, las listas que vuelven como estaban. El formato de los datos no cambia (12). 182 pruebas de Rust + 13 «ignored», 379 de la interfaz.
- Archivos nuevos además: `AddSongs.tsx`, `SongFinder.tsx`, `LookButtons.tsx`, `PlaceFinds.tsx`. **`Modal` cuelga de `<body>`** (`createPortal`): dentro de una hoja con papel (sepia, blanco, negro) cogía sus colores y salía en negro.

### 0.49.1 (30-12-2026): el índice de los libros de una pieza
- 20 libros que eran un solo texto seguido (*Krsna Book*, CC Ādi y Madhya, *Nectar of Devotion*…) tienen su índice por sus líneas «Chapter One» (`fromLabels`, §5). El Rust no cambia. 363 pruebas de la interfaz.
- Los otros 47 largos no nombran sus capítulos; los cortos no lo necesitan. En todos vale «# Título».

### 0.49.0 (30-12-2026): los libros, como en Readest
- La columna de capítulos y el estilo «Libro» (§5). Archivos nuevos: `chaptersEpub.ts`, `ContentsPanel.tsx`, `30-book.css`; comando nuevo `epub_chapters`. El formato de los datos no cambia (12). 181 pruebas de Rust + 13 «ignored», 358 de la interfaz.

### 0.48.0 (30-12-2026): Parikramā, cuatro vueltas más, y los EPUB desde las listas
- **Parikramā**: Mathurā, Nandagrāma, Bhāṇḍīravana y la grande de Vraja, por días (§5). **Los EPUB, desde las listas** (`EpubButton.tsx`).
- El formato de los datos no cambia (12). 180 pruebas de Rust + 13 «ignored», 340 de la interfaz.

### 0.47.0 (30-12-2026): Parikramā, Rādhā-kuṇḍa, Vṛndāvana y Navadvīpa
- Cómo va: §5, «Parikramā». Ningún archivo nuevo en `src`; planes nuevos en `scripts/datos/parikrama/`. El Rust no cambia, ni el formato de los datos (12). 180 pruebas de Rust + 13 «ignored», 332 de la interfaz.

### 0.46.0 (29-12-2026): Parikramā
- Cómo va: §5, «Parikramā». Archivos nuevos: `Parikrama.tsx`, `RouteMap.tsx`, `Beside.tsx`, `parikramas.ts`, `tiles.ts`, `29-parikrama.css`, `scripts/datos/parikrama/`. El Rust no cambia, ni el formato de los datos (12). 180 pruebas de Rust + 13 «ignored», 322 de la interfaz.

### 0.45.0 (29-12-2026): Temas
- Cómo va: §5, «Temas». Archivos nuevos: `Themes.tsx`, `themes.ts`, `FoundRow.tsx`, `ItemPane.tsx`, `LibViewer.tsx`, `28-themes.css`, `versos/kanthahara.mjs`. Comandos nuevos: `verse_topics`, `verses_quoted_in`.
- La base de versos se hace de otra manera (`MADE` 15) y se rehace sola. El formato de los datos no cambia (12). 180 pruebas de Rust + 13 «ignored», 312 de la interfaz.

### 0.44.0 (29-12-2026): Canciones con su botón, y el Diccionario
- Cómo van: §5 («Diccionario») y §5, Versos («Canciones»). Archivos nuevos: `dictionary.rs`, `Dictionary.tsx`, `dictionary.ts`, `27-dictionary.css`.
- **Revistas y libros a dos columnas**: `ocr/pdfjs/convertir-uno.mjs <ficha> <pdf> <salida.json> --columnas` (`inColumns` en `estructura.mjs`): primero la columna de la izquierda y luego la de la derecha; quita el pie con las letras separadas, y no parte los versos en cursiva. Sin la opción, un libro sale como siempre.
- **«Songs from the web»** (`web:songs`, el último de `SETS` y en `PLAIN`: nunca va delante de un libro): canciones sacadas de una página, cada una con su dirección al final. Una sección por canción («Songs › nombre»), como las de los demás cancioneros. Se pone o se cambia entero con `ocr/pdfjs/cargar-uno.mjs <puerto> nuevo <secciones.json> "Libros/Vaiṣṇava Song Book" "Songs from the web" web:songs` (el mismo origen lo sustituye: el archivo tiene que llevar todas las canciones, no solo la nueva). La dirección, sin «https://»: en esa página un enlace se llevaría la ventana entera.
- El formato de los datos no cambia (12). 178 pruebas de Rust + 13 «ignored», 304 de la interfaz.

### 0.43.0 (28-12-2026): la búsqueda avanzada
- Cómo va: §5, «Búsqueda avanzada». Archivos nuevos: `catalog.ts`, `useCatalog.ts`, `Find.tsx`, `26-find.css`. Comandos nuevos: `find_everywhere`, `find_extracts`, `doc_samples`; `library_index` dice además qué PDF no hace falta leer.
- En la Library de una ficha, el número de un verso ya no se toma por una fecha (`fileTitle.test.ts`) y los nombres no enseñan «&#x27;».
- El formato de los datos no cambia (12). 173 pruebas de Rust + 12 «ignored», 302 de la interfaz.
- Queda: un filtro por tema (tattva), que ningún archivo dice; habría que apuntarlo a mano o sacarlo de los textos.

### 0.42.0 (28-12-2026): los nombres con signos o sin ellos
- **El botón «ā»** y la tecla D: §5, «Con signos o sin ellos». Archivos nuevos: `marks.ts`, `25-marks.css`, `Literata-latin.ttf` (la Literata de siempre, sin comprimir). El formato de los datos no cambia (12). 284 pruebas de la interfaz; las de Rust, las mismas.

### 0.41.0 (28-12-2026; publicada con la 0.42.0): el lápiz de las canciones
- **El lápiz de una grabación**, en «Canciones»: §5, Versos («El lápiz de una grabación»). Archivo nuevo: `SongName.tsx`. El formato de los datos no cambia (12). 276 pruebas de la interfaz; las de Rust, las mismas.

### 0.40.0 (27-12-2026): la familia en Linaje, los grupos del Árbol en dos idiomas y el menú corto
- **La palabra de familia** al lado de la del guru, y todas las relaciones de un solo sitio (`relations`): §5, Los dibujos. **Los grupos del Árbol** (`treeGroups.ts`): ahí mismo.
- **El menú de una persona**: 8 opciones y «Más…» (`more`, en `ContextMenu.tsx`), que se abre ahí mismo.
- **Datos** (solo en la biblioteca de Whisper): 420 líneas de familia, las fuentes sin libro, y las fichas repetidas o mezcladas (`scripts/datos/fichas/`: `familia.mjs`, `plan-fuentes.mjs`, `mirar8.mjs`).
- El formato de los datos no cambia (12). 172 pruebas de Rust + 12 «ignored», 270 de la interfaz.

### 0.39.0 (27-12-2026): dos obras más en «Versos», y las notas del Árbol en la pantalla
- **Vidagdha-mādhava y Bṛhad-bhāgavatāmṛta**, enteros: §5, Versos («Obras de teatro y cantos»). La base de versos se rehace sola (`MADE` 14), unos 95.200 versos.
- **Las líneas del Árbol**: §5, Los dibujos. Hasta ahora, solo por script.
- **La foto de una ficha**: sin foto, el dibujo de siempre. Antes salía la portada de uno de sus textos (en 23 fichas, una página de letras); fuera `coverDoc` y `coverHidden`.
- **Datos**: los 30 libros «sin texto» que se pudieron leer sin foto (`descifra.mjs`, `limpia-letras.mjs`) y 19 más del taller; el campo «Guru» desde el Árbol (`fichas/gurus-del-arbol.mjs`); los lotes 8 a 12 de textos
  principales; fotos de deidades y tīrthas; y las grabaciones sin canción (`canciones/colocar.mjs`): quedan 46 por colocar, las que hay que escuchar.
- El formato de los datos no cambia (12). 172 pruebas de Rust + 12 «ignored», 263 de la interfaz.

### 0.38.0 (27-12-2026): las charlas escritas con su lista, y las fichas ordenadas
- **Charlas escritas** (`main.kind: "lectures"`; antes, una pestaña de la lista de la izquierda que se plegaba al abrir una). Whisper: «after I select a lecture it does not take me back… next to the kindle there is
  space for the list». Página y charla comparten sitio en `App.tsx` (`.lec-split`, el mismo `ViewGuard`), así la lista no se vuelve a montar al pasar de una a otra y guarda el año, lo escrito y dónde estaba.
  - La lista necesita 245 px más de los 560 del texto (`lecFits`); si no caben, el texto va solo y «Volver» lleva a la lista. Se esconde con «‹‹» (`lecList`) y vuelve con el botón «Lista».
  - **«Volver»** de una charla (`leaveLectures`) se salta las demás charlas y va a donde se abrió la primera: la página, una ficha, los resultados. Las flechas de arriba siguen yendo una a una.
  - «Anterior» y «Siguiente» (Ctrl + ← / →, y al acabar, en el pie): el orden es el de `lecturesOf`. Las que solo dicen el año van al final de él; «May-…» en el nombre cuenta como mayo.
  - Leídas hasta el final: pref `lecturesRead` (id → cuándo); el tanto por ciento es el de `reading`.
- **La ficha**: el mandala y la foto ya no dejan un hueco arriba, el sello de la paramparā no tapa el nombre, las etiquetas dicen lo que son («Mis textos», «Texto principal») y los enlaces de las notas van juntos en
  una línea (`notesLinks.ts`).
- **Datos** (`scripts/datos/fichas/` y `scripts/datos/charlas/`, ver su LEEME): lo que las notas decían de la propia ficha, a «Sobre la ficha»; los lugares de aparición y desaparición que solo estaban en las notas, a
  su campo; 117 textos principales; y los títulos de las charlas, que venían cortados y sin «am» ni «pm» («The Fily»), como los dice cada charla.
- El formato de los datos no cambia (12). 167 pruebas de Rust + 11 «ignored», 260 de la interfaz.

### 0.37.1 (27-12-2026): subrayar y quitar, y los versos siempre iguales
- **Subrayar**: §5, Lector. Whisper lo tenía tres veces, una encima de otra: al seleccionar lo ya subrayado solo salían los colores. Además, de un trozo que estaba en dos partes del texto solo se
  guardaba la primera.
- **La base de versos** sale igual cada vez que se hace (§5, Versos); se rehace sola (`MADE` 13).
- **19 libros más del taller** en la biblioteca (127 en total). En cinco se dejó el texto de la app con «Hari» y «Kali», que decía «Haṁ» y «Kaḥ» (`taller/hari.mjs`).
- El formato de los datos no cambia (12). 167 pruebas de Rust + 11 «ignored», 248 de la interfaz.

### 0.37.0 (26-12-2026), los libros del taller, y las grabaciones sin canción
- **103 libros leídos otra vez por el taller**, puestos en la biblioteca con su «sí» (Whisper: «pon en la app los libros que ya leyó el taller»): `taller/pone.mjs <carpeta> [fichas]` hace
  sus textos desde las páginas leídas (por páginas, como estaban; por capítulos los de `TITLED` y `CHAPTERS`), y `cargar-uno.mjs` los pone. Los que tienen menos del 88 % de las palabras
  conocidas se siguen abriendo en su PDF, pero se buscan. 13 se dejaron como estaban (`CONTINUAR.md`).
- **Canciones › Sin canción**: §5, Versos («Sin canción»). Archivos nuevos: `looseSongs.ts`, `LooseSongs.tsx`.
- La base de versos: los libros leídos de una foto no estropean los versos de los demás (§5, «Libros leídos de una foto»). Gaura-gaṇoddeśa-dīpikā: de 90 a 180 versos que se leen.
- El formato de los datos no cambia (12); la base de versos se rehace sola (`MADE` 12): 88.947 versos. 165 pruebas de Rust + 11 «ignored», 240 de la interfaz.
- **Ideas**: el Gīta-govinda entero, canción a canción, si aparece un PDF (26 grabaciones encontrarían la suya); el Vidagdha-mādhava (#6071), ahora que su texto es bueno, con `How::Acts`.

### 0.36.0 (26-12-2026), los demás cancioneros, una a una
- Otros 18: Kalyāṇa-kalpataru, los dos Gītāvalī, Gīta-mālā, Kirtan Guide, Daily Kīrtana Handbook, Śrī Nāmāṣṭaka, las canciones de Narottama, Govinda dāsa, Rūpa Gosvāmī y Bhaktisiddhānta Sarasvatī…
  y el Gīti-guccha en español (§5, «Los otros 18 cancioneros»). 934 canciones distintas (antes 331), en 23 libros; 203 con grabación, y 581 de las 910 grabaciones saben su canción (antes 543).
- La página de una canción dice en qué otros libros está, y cada uno se abre con un clic («También en»).
- **Versos que no salían**: «oṁ ajñāna-timirāndhasya…» y otros se quedaban dentro de un verso parecido; y «vāñchā-kalpa-taru…» salía con las erratas de un libro (§5, «Al juntar los versos parecidos»).
- El formato de los datos no cambia (12); la base de versos se rehace sola (`MADE` 11): 83.670 versos. 164 pruebas de Rust + 11 «ignored», 226 de la interfaz.
- **Idea**: el #6740 (Aṣṭakāla-līlā-padāvalī) y el #6274, cuando el taller los lea bien.

### 0.35.0 (26-12-2026), las canciones de otros cuatro cancioneros, una a una
- «Songs of the Vaiṣṇava Ācāryas», Śaraṇāgati, Prārthanā y los Hindī Bhajanas, en «Versos» y en «Canciones»: con su letra, palabra por palabra, traducción, autor y
  comentario (§5, «Cinco cancioneros»). 331 canciones distintas (antes 259), 185 con grabación; 47 grabaciones más encuentran su canción (543 de 910).
- Mismo número de ficha, carpeta y portada: solo cambia el texto de esos cuatro libros. De sus PDF no falta nada (comparado línea a línea); la página 15 del #6108 no tiene texto.
- El formato de los datos no cambia (12); la base de versos se rehace sola (`MADE` 9). 162 pruebas de Rust + 11 «ignored», 226 de la interfaz.

### 0.34.0 (26-12-2026), «Canciones», y la Library con el buscador arriba
- «Audios y Vídeos» tiene una tercera pestaña, **Canciones**: §5, Versos («Escuchar una canción»), con los demás cancioneros de la biblioteca (57 libros).
- A cualquier canción se le pone un archivo de audio del PC o un enlace: §5 («Poner una grabación o un enlace»).
- **La Library de una ficha** (Whisper: «solo más abajo me sale, quizás debería estar arriba, y hazlo igual en todas»): el buscador y las pestañas (Todo, Libros,
  Vídeos…), arriba y siempre a la vista (`.lib-tools`); antes estaban debajo de los libros de la app. Esos libros cuentan en «Todo» y «Libros», solo salen ahí, y el
  filtro por título los busca también. En «Todo», 12 y «Ver los N», como las carpetas. Al volver de un vídeo o de un libro, está donde se dejó (`was`).
- El formato de los datos no cambia (12). 162 pruebas de Rust + 11 «ignored», 223 de la interfaz.

### 0.33.0 (26-12-2026), escuchar las canciones
- Las grabaciones de bhajans, en su canción, y elegir quién la canta: §5, Versos («Escuchar una canción»). 175 de las 259 canciones tienen alguna.
- **Vídeos .rm** (RealMedia: WebView2 no los abre): `scripts/datos/videos/convertir-rm.mjs` los pasa a MP4 al lado del original; en la Library de una ficha, si está el
  MP4 («ac 20_P03 · título.mp4»), el .rm no se enseña (`library::scan`).
- El formato de los datos no cambia (12) ni la base de versos (`MADE` 8). 161 pruebas de Rust + 11 «ignored», 216 de la interfaz.

### 0.32.0 (26-12-2026), el Ślokāmṛtam y el Gauḍīya-gīti-guccha en «Versos»
- Los dos libros, por capítulos y por canciones: §5, Versos («Libros de versos»). Archivos nuevos: `verse_sets.rs`, `VerseSets.tsx`, `verseSets.ts`. Comandos nuevos:
  `verse_sets`, `verse_set_section`.
- **De dónde sale su texto**: de sus PDF, por la letra de cada cosa (`versos/lineas-pdf.mjs`). Al PDF del Ślokāmṛtam le faltan las páginas 133–162 (capítulo 3, casi entero):
  salen de la edición anterior, la de purebhakti.com; 24 versos de esas páginas solo están en el libro impreso.
- Las estrofas de un verso se separan con una línea en blanco (`verseHtml`, `markdown.ts`).
- El formato de los datos no cambia (12); la base de versos se rehace sola (`MADE` 8). 159 pruebas de Rust + 11 «ignored», 209 de la interfaz.

### 0.31.0 (26-12-2026), los versos de un capítulo en una hoja, y pasar de uno a otro
- La lista de los versos de un capítulo, los resultados y «Hoy», hechos otra vez; flechas y casilla para ir a otro verso, arriba; «Otras obras», por orden
  alfabético; fuera los restos «Text 4Text 6»: §5, Versos.
- El formato de los datos no cambia (12) ni la base de versos (`MADE` 7). 154 pruebas de Rust + 11 «ignored», 199 de la interfaz.

### 0.30.0 (26-12-2026), la lista de las fichas
- «Mi paramparā» recta y numerada, filtros de un clic, letras, número en cada fila: §5, «La lista de las fichas».
- **Arreglado**: «mostrar en el árbol» no veía a quien estaba en una carpeta «Dīkṣā» cerrada (`openWayTo`); arrastrar en una lista filtrada por etiqueta sacaba del árbol.
- Solo cambia la interfaz: ni el formato de los datos (12) ni el código de Rust. 153 pruebas de Rust + 11 «ignored», 184 de la interfaz.

### 0.29.1 (26-12-2026), el Lalita-mādhava entero y tu propia traducción de un verso
- **Lalita-mādhava** (#6947): `How::Acts` en `verse_works.rs`. El libro numera todo lo que se dice («Text n»), en prosa y en verso, y vuelve a empezar en cada acto y
  escena: la referencia es «Lalita-mādhava 3.1.44» (acto, escena, texto) o «5.2» (acto sin escenas; y lo que va antes de la primera escena). Entran solo los versos: 435,
  todos con su traducción. Los del epílogo van sin número. Los libros que citan la obra usan a veces otra numeración (solo versos: «8.34» es aquí 8.92): esa también lo
  encuentra (`other` en `verse_index_works`) y sale en «También citado como», pero no cuenta como un verso más. Para otra obra de teatro (Vidagdha-mādhava): `How::Acts`
  y su nombre en `isPlay` (`verseRefs.ts`, ya está).
- **Tu traducción** de un verso (`verse_own.rs`; Whisper: «si hay un edit la puedo poner yo cuando la encuentre»): §5, Versos. `DATA_VERSION` 12.
- **Arreglado**: con una frase escrita, pulsar «Versos» cerraba los resultados (`showsResults`, `sidePanel.ts`).
- `MADE` 7. 153 pruebas de Rust + 11 «ignored», 174 de la interfaz.

### 0.29.0 (25-12-2026), los libros en su texto, EPUB, Convertor PDF y el taller de libros
- **Govinda-līlāmṛta** (#6623): su PDF, descifrado letra por letra (número de glifo → letra), y puesto en la biblioteca de Whisper. El lector (`verse_works.rs`, `How::Bars`) admite
  versos muy cortos en su recuadro y no toma el número del colofón por uno de verso. 2.487 versos con su traducción; falta el 14.15, que el libro impreso no trae.
  `MADE` 6: la base de versos se rehace sola con esta versión. 149 pruebas de Rust + 11 «ignored», 173 de la interfaz.
- **EPUB** y **taller**: `scripts/datos/taller/LEEME.md`. La app es la matriz; los EPUB, copias para leer fuera; los PDF no se tocan (Calibre).
- **Los libros se abren en su texto** si es bueno (`bookView.ts`: `opensIn`; bueno = marcado «original» o con `app:true` en `EPUB\indice.jsonl`); si no, en su PDF. El ojo lo
  cambia y cada libro recuerda cómo se dejó (`bio.bookViews`). Botón **EPUB** (`doc_epub`, `open_epub`): lo abre con el programa que tenga Windows; si es Calibre, con su
  visor (`ebook-viewer.exe`), porque Calibre a secas mete el archivo en su biblioteca. En la app de pruebas, `BIO_EPUB` dice otra carpeta de EPUB.
- **Convertor PDF** (Ajustes): se arrastran uno o varios PDF; `convertJobs.ts` los lleva en cola, `convert.rs` arranca `taller/uno.mjs` y enseña cómo va; se ve el resultado, se
  corrige título y autor, y «Añadir» lo mete en la Biblioteca (`put_book`, con el PDF por fuente) y hace su EPUB. Al cerrar la app, se para solo.
- **Libros con letra propia**: 28 de los 93 de la clase `letras` ya estaban como el libro impreso; los otros 65, y 44 más que tenían letras de verdad, descifrados con `descifra.mjs`.
  Puestos en la biblioteca de Whisper, con su «sí»: 105 libros (copia «antes de textos descifrados»). Se quedan como estaban #5939 (El Pináculo: su letra no viene en el PDF), #6489 (un mapa) y
  #6758. A 13 impresos sin signos (Sandarbhas, Caitanya-śikṣāmṛta…) se les han puesto los que ya tenía la app (`signos.mjs`).
  «Bhakti-rasāmṛta-sindhu: Pūrva-vibhāga, 2.234» se entiende como 1.2.234 (`vibhaga` en `verse_cites.rs`).
- **Libros leídos por el taller** (de la foto) ya puestos en la biblioteca, con su «sí»: Ujjvala-nīlamaṇi (#6499) y Bṛhad-bhāgavatāmṛta, canto 2 (#6998, #6999). La base, 78.859 versos.
- **El taller espera** solo si lo que está delante ocupa la pantalla entera (`Front()` en `taller.mjs`): un programa detrás de otra ventana no cuenta.
- **La ventana de pruebas** de `target\debug` pide la interfaz al puerto 1421: sin `npx vite preview --port 1421` (o `app:dev`) sale «can't reach this page».
- Lo que sigue: si Whisper quiere, después, si Whisper quiere, en las carpetas de autores cambiar los PDF por EPUB: 426 de 428 son el mismo archivo que en Whisper Library (enlaces duros), no se gana espacio.

### 0.28.0 (25-12-2026), las demás obras que numeran sus versos
- Cómo va: §5 (Versos). Archivo nuevo: `verse_works.rs`. La base de versos se rehace sola al arrancar (`MADE` 5). 144 pruebas de Rust + 11 «ignored», 165 de la interfaz.
- No pueden entrar, porque su libro solo trae la traducción: Gopāla-campū (#4330, #4331, #6490, #6491), Vṛndāvana-mahimāmṛta (#7001), Kṛṣṇa-bhāvanāmṛta (#6246,
  #6762), Caitanya-candrāmṛta (#6228), Saṅgīta-mādhava (#6734), Mādhava-mahotsava (#6372), Kṛṣṇāhnika-kaumudī (#6750, #6371) y otra Ujjvala-nīlamaṇi (#6070).
- Ujjvala-nīlamaṇi #6499: escaneo a dos columnas, sin signos y lleno de erratas. El taller lo está leyendo de nuevo de sus imágenes.
- Idea para seguir: Bṛhad-bhāgavatāmṛta (#6998, #6999, #6658, #6659), Vidagdha-mādhava (#6071), Lalita-mādhava (#6947), Harināma-cintāmaṇi (#6447), Kṛṣṇa-karṇāmṛta
  (#6874), Mathurā-māhātmya (#6080), Laghu-bhāgavatāmṛta (#6477), Padyāvalī (#5880), Gīta-govinda (#5872), Gītāvalī (#6990), Śaraṇāgati (#6905),
  Nārada-pañcarātra (#6736, #6737), Nārada-bhakti-sūtra (#6652), Kṛṣṇa-līlā-stava (#6412, sin números).

### 0.27.1 (25-12-2026), lo que faltaba de los versos
- Cómo va: §5 (Versos). Archivos nuevos: `verse_brs.rs`, `verse_tidy.rs`. `verse_one` y `verse_steps` admiten la obra que se está leyendo (`work`).
- Arregla un fallo de la 0.27.0: con la base hecha a la manera anterior, buscar un verso no daba nada hasta abrir «Versos» una vez.
- No cambia el formato de los datos; la base de versos se rehace sola al arrancar (`MADE` 4). 136 pruebas de Rust + 11 «ignored», 162 de la interfaz.
- Falta en los datos: la palabra por palabra de los cantos XI y XII del Bhāgavatam (ningún libro de la biblioteca la trae).

### 0.27.0 (25-12-2026), la base de versos, los libros en PDF y más rapidez
- Cómo va cada cosa: §5 (Versos, «El PDF y la frase que se busca», «Cómo se mantiene rápida»). Comandos nuevos: `verse_one`, `verse_steps`,
  `verse_comment`, `verse_works`, `work_verses`, `verses_typed`, `get_headings`.
- No cambia el formato de los datos; la base de versos se rehace sola la primera vez (`MADE` 3). 124 pruebas de Rust + 11 «ignored», 160 de la interfaz.

### 0.26.1 (25-12-2026), el mapa del Panorama
- Qué lugar es cada punto: §5 (`placeCalled`, `WHERE` en `places.ts`). No cambia Rust ni el formato de los datos. 102 pruebas de Rust + 10 «ignored», 132 de la interfaz.

### 0.26.0 (25-12-2026), Versos, un solo buscador, la barra más corta y «Hoy»
- Cómo va cada cosa: §5 (Buscador, Versos, «Hoy», «Dos o tres pantallas en un botón»). Comandos nuevos: `verse_cards`, `verse_of_day`.
- No cambia el formato de los datos; el índice de versos se rehace solo la primera vez. 102 pruebas de Rust + 10 «ignored», 129 de la interfaz.
- Falta en los datos, no en el código: cantos XI y XII del Bhāgavatam, 201 versos sin traducción y unos 1600 sin palabra por palabra.

### 0.25.0 (25-12-2026), un solo diseño
- Todas las pantallas con la misma cabecera, pestañas, filtros y botones: §5 «Un solo diseño». Charlas escritas en Kindle, sin pergamino.
- Repaso de los 18 botones de la barra: favoritos en Linaje, siglos en Línea de tiempo, libros en Versos, calendario en tres columnas, mapa
  en dos filas de herramientas (antes cinco), Árbol en una. Arreglados el recuadro granate y los asteriscos de la Línea de tiempo.
- No cambia el formato ni nada de Rust. 100 pruebas de la interfaz.

### 0.24.0 (24-12-2026), Linaje, Árbol Paramparā y Vaṁśa
- **Más partes juntas**: 97 charlas en Audios (30 de Jaiva Dharma) y 5 en Vídeos; los títulos, sin «org digi».
- **Linaje**: cabe en el ancho de la ventana (Bhaktisiddhānta, de 6969 a 1005 px), nombres enteros con foto, líneas que rodean las cajas,
  «+» para abrir gurus o discípulos ahí mismo, y la flecha de atrás vuelve a la persona anterior.
- **Árbol Paramparā**: empieza plegado (49 de 1282 personas), se abre por ramas, con buscador, y cabecera de 74 px en vez de 358.
- **Vaṁśa**: portada por dinastías en lugar del desplegable, la línea entera de un nombre hasta Brahmā aunque pase por varios árboles,
  y dibujos que caben en la ventana. Fuera la biblioteca `dagre`. No cambia el formato ni nada de Rust. 98 pruebas de la interfaz.

### 0.23.0 (24-12-2026), Audios y Vídeos
- **Los vídeos se ven dentro de la app**, con la charla escrita al lado, pantalla completa (F) y una ventanita si se sale de la página.
- **«Seguir escuchando / viendo»**, raya de por dónde va, filtro «A medias». El **calendario**, plegado al entrar.
- **Una foto pequeña de cada vídeo** en la lista; pulsarla lo pone.
- **Las partes de una charla**, en una línea que se despliega. **Teclado** (espacio, ← →, F), volumen y apagado automático.
- Títulos claros donde el nombre no dice nada; palabras propias en Vídeos; «Aa» también en la charla escrita bajo una grabación.
- Arreglado: los lugares con «ch» o «w» (Alachua, Washington) se quedaban al principio del título. No cambia el formato ni nada de Rust.

### 0.22.1 (24-12-2026)
- **Anthology** se abre en Kindle, por páginas. **Capítulos** en 17 libros más o mejor (Jaiva-Dharma 3.ª ed., Kalki Purāṇa, Gīta-govinda…).
- **Índices impresos** con cada entrada en su línea. **Imprimir una ficha** ya no saca el menú de la app. Las **notas** de la ficha, en la
  letra de máquina. La negrita pegada a la palabra siguiente («**Prabhupāda:**Would») ya se ve como negrita.

### 0.22.0 (24-12-2026), lector nuevo y aspecto
Formato **11**: la app 0.21.0 ya no abrirá la base de datos después de esto (hace antes su copia). Cómo funciona, en §5 «El lector».
- **Lector**: por páginas, sigue donde se dejó, «Aa», lectura completa (F11), capítulos, subrayar en cuatro colores con nota, y pie
  con la página, el tanto por ciento y el tiempo que queda.
- **Inicio**: hoy y «Seguir leyendo» arriba; las cinco puertas, abajo. **Aspecto**: colores neutros, sin «MB» ni «ms».
- Las 112 «fotos» que eran páginas escaneadas pasan una vez a «Imágenes» (`tidy::pages_to_gallery`).

### 0.21.0 (24-12-2026), auditoría y mejoras
Sin cambios en las tablas de datos. Lo de cada pieza, en §5.
- **Linaje** no se dibujaba: quien era guru de alguien de su misma fila acababa en una lista sin sitio propio
  (`lineageGraph.ts`, con su prueba). El dibujo ocupa ahora casi toda la ventana.
- **No perder nada**: papelera de fichas con «Deshacer», aviso si algo cambió mientras se editaba, copia antes de cambiar el
  formato, pantalla de rescate si la base de datos no se abre, exportar sin pisar los nombres repetidos.
- **Pantallas**: buscador con lo de buscar junto a los resultados, panel lateral que se aparta solo, ficha sin foto más corta,
  «Abiertos recientemente» arriba en Inicio y también con fichas.
- **Código**: `store.rs`, `Dialogs.tsx` y `styles.css` partidos en carpetas; pruebas de la interfaz (Vitest) y ESLint;
  `cargo clippy --all-targets` sin ningún aviso (dejarlo así).

### Abierto
- **Rellenar fichas** que tienen poco (método en §6). Lo último hecho fue con los discípulos de Bhaktisiddhānta Sarasvatī.
- **316 libros de Calibre** siguen sin «forma» (escaneados o con letras especiales); se leen bien, pero como texto corrido.
- **Los PDF de Calibre que abre la app están en O:** (hay otra copia en `E:\Gaudiya\Data Bases\backup`) (`Biblioteca\Whisper Library`): las copias guardan la base de datos, no los PDF.
- Llevar al Convertor PDF el decodificador de tipografías propias (`scripts/datos/narayana/decodifica.mjs`).
- Firma digital del .exe (quita el aviso de Windows): cuesta un certificado anual.

### Decidido: no volver a proponerlo
- Las 13 uniones de fichas propuestas el 31-10-2026: **no son la misma persona**.
- Quitar ruido de los vídeos (voice-isolator), los 3 libros solo EPUB, el Abhidhāna en bengalí como libro y los
  libros repetidos en otra edición.

Lo local del día a día (qué se hizo en la última sesión, métodos con los datos) está en `CONTINUAR.md` y `PENDIENTE.md`, que
no están en GitHub. Los planes antiguos, en [HISTORIAL.md](HISTORIAL.md), parte C.
