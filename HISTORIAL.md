# Vaiṣṇava-kośa (Gaudiya Vaisnavas DB) — historial

Lo que se fue haciendo, versión por versión, y los planes de cada momento. **No hace falta leerlo para trabajar**: la guía
es [DESARROLLO.md](DESARROLLO.md). Sirve para buscar por qué algo es como es (busca aquí el nombre de la función, del
archivo o de la versión). Se separó de la guía, sin cambiar nada, el 23-12-2026: los «pendientes» de aquí son los de su día.

---

## A. Resumen por versiones

- **2-1-2027 — v0.52.0**: **The Harmonist**, con su propia página en la Biblioteca (portadas por años, índices, artículos de la A a la Z y un buscador de fechas, títulos y textos); las revistas, en sus páginas de entrada, con «Páginas | Texto»; y las traducciones al español por el número de su verso (16.991; antes, 4.337). DESARROLLO.md §7.
- **2-1-2027** (datos): **The Harmonist 1927–1937, entero** (126 números con su texto, su PDF y su EPUB; el de bhaktinotes.org donde lo hay y el tomo 34 copiado a mano), el Anubhāṣya (Ādi 1), Rays y Monthly con texto, 51.745 palabras devueltas a 116 libros, el Bṛhad-bhāgavatāmṛta y el Caitanya-bhāgavata en español con sus versos numerados; el #6725, a la Papelera. 4.860 textos. Copia previa: «antes de de The Harmonist 2027-01-02».
- **1-1-2027** (datos): **15 libros con las letras rotas, reparados** (`taller/rotos-2027-01-01.mjs`): otra letra («K®ß√a», por su tabla de signos: #6839, #6853, #6886, #6849), signos en medio de palabras y «�» (#6624, #5939, #5940, #5941, #5897, #5908, #6847), y otra vez desde su PDF, con capítulos a mano (#5819, #5834, #6198 y #6042, el *Harmonist* Tirobhāva, que tenía las columnas mezcladas: `rotos-rays-6042.mjs`). El #6314 se queda: está impreso así. Y **el corrector, otra vez por los libros del taller** (`taller/repasa.mjs`, con `acentos.mjs`): 178 libros, 8.745 palabras. Base de versos, igual (96.720); referencias, de 47.780 a 47.789. Sus EPUB, hechos otra vez, menos 47 que perderían su índice de capítulos.
- **1-1-2027** (datos): **completar las fichas, tanda 1**: 37 casillas vacías en 31 fichas, de sus propios textos y con su fuente, y 15 fichas puestas bajo su guru en el Linaje (+ 2 líneas de śikṣā). `fichas/huecos-2027-01-01.json` (con `campos-vacios.mjs`) y `fichas/linaje-2027-01-01.mjs`. **Tanda 2**: 57 casillas en 55 fichas (51 lugares, 5 gurus, 1 aparición), también de sus propias notas, y #481 Hariprasada bajo Śrīnivāsa Ācārya (`huecos-2-…json`, `linaje-2-…mjs`). **Tanda 3**: 125 casillas en 120 fichas, casi todas familiares de devotos conocidos (117 lugares, 7 gurus, 1 nota), de los libros (CC, Prema-vilāsa, Navadvīpa-dhāma, Bhakti-ratnākara…), y 7 bajo su guru (`huecos-3-…json`, `linaje-3-…json` con el guion nuevo `bajo-su-guru.mjs`). **Tanda 4**: 95 casillas en 88 fichas (59 lugares, 31 épocas, 4 gurus, 1 desaparición), de la *Vaiṣṇava Digdarśanī*, las fechas de sus obras, el CC y el CB; Lalitā Prasāda, con el día que escribió su padre (15 de Āśvina de 1880); #68 Balabhadra Bhaṭṭācārya, en el Linaje (`huecos-4-…json`). **Tanda 5**: 82 casillas en 81 fichas que tenían guru y no lugar (81 lugares, 1 nota), del Prema-vilāsa, CC, CB, Bhakti-ratnākara, Karṇānanda…; #818 Kutubuddīn bajo Jāhnavā; y #342 Gokulānanda, separado en dos: la ficha nueva es la #2534, bajo Vīrabhadra Gosvāmī (`huecos-5-…json`, `linaje-5-…json`, `gokulananda-342.json`). **Tanda 6**: las del Bhāgavatam, de sus propios versos: 23 gurus (o quien los instruyó, dicho así) y 5 lugares (`huecos-6-…json`); fuera del Árbol. **Tanda 7**: miradas las 773 con lugar y sin guru: los libros solo lo nombran en 7 (#75, #782, #788, #1037, #1218, #1882, #1975). Unidas cuatro parejas (#178 en #174, #2135 en #821, #1013 en #359, #1157 en #1160); separadas #318 (nuevas #2535 a #2537), #1302 (#2538 y #2539) y #1531 (#2540); #721 y #1340, sin Bon Mahārāja de guru; #607, en Kausona. 2.255 fichas (`fichas/tanda-7.sh <puerto>` lo pone todo en orden). **Después, con su «sí»**: siete uniones más (#782 en #1876, #2029 en #798, #1371 en #585, #1661 en #1277, #1730 en #1662, #608 en #196, #1585 en #1586); #1434 y #1560, sin el guru que no cuadraba; *Messenger Poems* (#6842) y *Damodarastakam v2* (#6287), fuera de los Cancioneros (`fichas/parejas-2-…json`, `fichas/tanda-8.sh`). 2.248 fichas. Herramientas, en `fichas/huecos/`.
- **1-1-2027** (datos): **libros repetidos**, 47 a la Papelera (34 con el mismo texto, 9 copias peores o ediciones anteriores, 4 casi iguales); la lista, en `read me\Libros repetidos.txt`. Whisper quitó además el #6843. El #6740 (*Astakala-lila-padavali*), fuera de los Cancioneros y en la librería de su autor, Rāyaśekhara (#1319; lo dice Whisper), y en las Obras de su ficha. Quedan 4.627 textos y 96.831 versos.
- **31-12-2026, por la noche** (datos): a la Papelera, 24 textos: la clase #6698, 12 canciones sueltas y 11 cancioneros en ediciones viejas (#5871, #5946, #6014, #6439, #6559, #6560, #6562, #6856, #6890, #6902, #6951). Canciones, las mismas: 1.971. Base de versos: 96.858. Tres portadas (#7018, #7019, #7020), y el #6574 fuera de los Cancioneros.
- **31-12-2026 — v0.51.0** (publicada el 1-1-2027): **la Galería** (todas las fotos de personas y lugares, grupo Vaiṣṇavas; `Gallery.tsx`, `gallery.ts`, `pictures.rs`); **la raya entre la lista y la letra se mueve** en Canciones, Temas y Parikramā (`useSplit`); **un libro se cambia de librería, y entra o sale de los Cancioneros**, desde su portada o con el botón derecho (`BookDialog.tsx`, comando `place_book`), y a la papelera también desde la portada.
- **31-12-2026 — v0.50.0**: **el mapa**, dibujado en el PC como los del IGN (`src/topo`, `biodata-topo.db`), también en Parikramā, con su línea en naranja y los nombres sin pisarse; **un clic en un tīrtha** lleva al mapa con toda su página y lo que dice de él la biblioteca; **Parikramā: Varṣāṇā y Kāmyavana**; las listas vuelven como se dejaron al salir de un libro; el **título del capítulo** elegido, marcado en el texto; capítulos a mano también en los libros cortos por páginas; en un verso abierto desde el **Diccionario**, la palabra con puntos naranjas. Datos, ya en su biblioteca: 15 tīrthas de Varṣāṇā y Kāmyavana y 5 puntos corregidos (464), los cuatro *4 Acaryas* descifrados (`taller/acaryas/`) con sus EPUB y el mapa (`biodata-topo.db`). Después del primer instalador: **Canciones** mejorada (la letra al lado de la lista, «Añadir» para varios archivos o enlaces, el lápiz cambia también de canción, buscar por la letra) y los diálogos abiertos desde una hoja sepia, que salían negros. **Probado y quitado**: un programa que decía qué canción es una grabación por el oído; no acertó ninguna de las cuatro que dio (Whisper las escuchó), y la que se había puesto en su biblioteca se devolvió a «Por colocar». Fuera de la app, `Transcribir`: un icono que escribe las charlas en hindi, bengalí e inglés (`scripts/datos/transcribir/`).
- **30-12-2026 — v0.49.1**: índice de capítulos para **20 libros largos de una sola pieza** (*Krsna Book*, 89; *Nectar of Devotion*, 51; *Teachings of Lord Chaitanya*, 32; el Caitanya-caritāmṛta, Ādi y Madhya; Brahmavaivarta-purāṇa…), por sus líneas «Chapter One» (`fromLabels`); y «# Título» a mano también en estos.
- **30-12-2026 — v0.49.0**: **un libro se ve como en Readest** (lo pidió Whisper por el *Saranagati*): sus capítulos en una columna a la izquierda, con su página y sus marcas, y la página sin marco, dos a la vez (`ContentsPanel.tsx`, estilo `epub`, `30-book.css`). De los 311 libros guardados por páginas, 248 tienen ya índice (`chaptersEpub.ts`: su EPUB, sus cantos, sus títulos), y a los otros 63 se les pueden poner a mano, con el lápiz: una línea «# Título» (`withHand`). No se toca ningún texto.
- **30-12-2026** (datos): los **22 últimos libros del taller** en la biblioteca (251 en total; el #6725 se queda con su texto): los cinco tomos de la Nārada-purāṇa, *Śrī Rādhā* 1 y 2, el Paramātma-sandarbha, la Sārārtha-darśinī… Base de versos: 97.083. `taller/pone.mjs` corrige la «p» leída como «b» y la «ā» leída como «á» (`TALL_P`, `acute`).
- **30-12-2026 — v0.48.0**: **Parikramā, cuatro vueltas más**: Mathurā, Nandagrāma, Bhāṇḍīravana y **Vraja-maṇḍala por días** (22, del programa de octubre de 2009; fecha, autobús y botón a la vuelta corta de ese día; `parikramaPaths.ts`). Datos: 73 tīrthas nuevos (449), con 61 fotos, los mapas de Mathurā y Nandagāon y 8 puntos corregidos. La flecha de atrás va de una vuelta a la otra (y de un tema a la portada de Temas), y cada parada encuentra mejor lo suyo (`matchesOf`).
- **30-12-2026 — v0.48.0**, también: **los EPUB, desde «Biblioteca»** sin abrir antes el libro: un botón al pasar el ratón por el libro (en la lista, en las portadas de la Library de una ficha y en «Buscar») y «Abrir su EPUB» en el menú del botón derecho (`EpubButton.tsx`, `list_epubs`). Datos: 121 de los 1.184 EPUB decían otra cosa que la app (libros corregidos después: el Kaṇṭhahāra, el Ślokāmṛtam, el Mahābhārata, los cancioneros…) y se han hecho otra vez con su texto; los cancioneros, con índice por canciones (`taller/epubs.mjs --iguala`).
- **30-12-2026 — v0.47.0**: **Parikramā, tres vueltas más** y una portada con todas («Cortas» y «Grandes»). **Rādhā-kuṇḍa** (33 paradas, con los dos mapas del libro que encontró Whisper), **Vṛndāvana** (57) y **Navadvīpa** (57 paradas en 5 días, 51,5 km: los días del Pocket Guide, cada uno con su camino; al pulsar un día, el mapa lo enseña entero). En Tīrthas, Rādhā-kuṇḍa tiene su carpeta, y un nombre con «(Navadvīpa)», «(Māyāpura)» o «(Māmagāchi)» ya no se lleva la gente de otro que se llama igual (`AREAS`). Datos: 111 tīrthas nuevos (376), con 62 fotos principales y sus mapas, y el punto de 11 de Navadvīpa, corregido (`scripts/datos/parikrama/`).
- **29-12-2026 — v0.46.0**: **Parikramā** (`Parikrama.tsx`, `parikramas.ts`; idea de Whisper, en la zona Dhāma): la vuelta a **Govardhana**, sus 40 paradas en el orden del libro de Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja, con el camino sobre la foto de satélite, la página de cada tīrtha y lo que la biblioteca dice de él, y las charlas, libros, audios (309) y vídeos (136) de Govardhana. Lo que no se sabe seguro lo dice: «punto aproximado» o sin punto. En la ficha de un tīrtha, un clic en la foto la enseña entera. Dos lugares de Vraja que se llaman igual ya no comparten su gente (`saysPlace`). Datos: 27 tīrthas nuevos, con 20 fotos del libro (`scripts/datos/parikrama/`). 322 pruebas de la interfaz.
- **29-12-2026 — v0.45.0**: **Temas** (`Themes.tsx`, `themes.ts`), la tercera página del menú: los capítulos del Ślokāmṛtam y del Gauḍīya Kaṇṭhahāra (rehecho con `versos/kanthahara.mjs`), juntos en 28 temas, cada uno con sus versos y las charlas, libros, canciones, audios y vídeos que tratan de él; la lista a la izquierda y lo elegido a la derecha (idea de Whisper, `ItemPane.tsx`).
- **29-12-2026** (datos): **275 canciones de la web** en la biblioteca (#7325 «Songs from the web», de vaishnavsongs.iskcondesiretree.com), con su traducción; las que ya estaban en un cancionero se quedan fuera, y las páginas sin signos toman la letra de los libros (`versos/web-canciones.mjs`). De 934 canciones a 1.189. Y las 41 revistas *Bhagavata Dharma*, con las columnas en orden.
- **29-12-2026 — v0.44.0**: dos páginas en el menú: **Canciones**, con su botón (antes, tercera pestaña de «Audios y Vídeos»), y el **Diccionario** (`dictionary.rs`, `Dictionary.tsx`): una palabra, lo que dicen de ella los glosarios y la palabra por palabra de los versos, cada significado con su libro o su verso. Un cancionero más, **«Songs from the web»** (origen `web:songs`), para las canciones que no trae ningún libro. Datos: las 41 revistas *Bhagavata Dharma*, leídas otra vez con sus dos columnas en orden (`convertir-uno.mjs --columnas`). 178 pruebas de Rust y 304 de la interfaz.
- **28-12-2026 — v0.43.0**: **Búsqueda avanzada** («Buscar», en la barra; Whisper: «con filtros Audio, Vídeo, Documentos… que esto es una base de datos»): todo lo que hay en una sola lista, 15.537 cosas, con filtros que se juntan (quién, qué es, año, lugar, sobre qué libro, idioma, si tiene texto) y busca también dentro de los textos y de los subtítulos (`Find.tsx`, `catalog.ts`, `useCatalog.ts`). El buscador de arriba encuentra ya lo de las **bibliotecas de las fichas** (las 3.600 charlas de Śrīla Prabhupāda no salían) y pone primero los textos que tienen las palabras seguidas. «Krishna» encuentra «Kṛṣṇa» también ahí.
- **28-12-2026 — v0.42.0**: **los nombres con signos o sin ellos** («Kṛṣṇa» o «Krsna»), con el botón «ā» al lado del idioma o la tecla D (lo vio Whisper en una web). Solo cambia el dibujo de las letras (`marks.ts`): los textos, el buscador, lo que se copia y lo que se escribe siguen con sus signos, y el español no pierde ni la ñ ni los acentos.
- **28-12-2026 — v0.41.0** (publicada con la 0.42.0): en **Canciones**, un lápiz en cada grabación para cambiar su **título y quién la canta** sin tocar el archivo (`SongName.tsx`, `songAudio.called`). Datos: 8 fichas mezcladas separadas (14 nuevas), 2 unidas y las 14 dudas de las notas, resueltas con los libros (`fichas/mixtas9.mjs`).
- **27-12-2026 — v0.40.0**: en **Linaje**, la palabra de familia al lado de la del guru («dīkṣā · daughter») y «second wife», «son-in-law»… (`relations`, ahora en `paramparas.ts`); los **grupos del Árbol en los dos idiomas** (`treeGroups.ts`); el **menú de una persona** con 8 opciones y «Más…». Datos: 420 líneas de familia nuevas en 335 fichas (`fichas/familia.mjs`), «Śrī Śrī Mādhavendra Purī» arreglado en 53 textos, el libro en vez de «(the record's text)» en 83 fichas y 6 notas, 7 fichas repetidas unidas y 6 mezcladas separadas (10 nuevas) con `fichas/mirar8.mjs`; Kavi Karṇapūra, bajo su guru Śrīnātha Paṇḍita. Instaladores viejos, borrados del PC (130).
- **27-12-2026 — v0.39.0**: dos obras más enteras en «Versos»: el **Vidagdha-mādhava** (324 versos, por actos) y el **Bṛhad-bhāgavatāmṛta** (2.462, sus 14 capítulos con su nombre), con traducción y casi todos con la palabra por palabra (`How::Verses`, `How::Cantos`); la traducción de la edición de la obra va antes que la de quien la cita, y fuera 108 «versos» que eran listas de referencias. **La nota, el grupo y lo «discutido» de una línea del Árbol se cambian en la pantalla** (`LinesDialog.tsx`): pulsando la línea o el lápiz en Linaje, o con el botón derecho en una persona. Donde no hay foto ya no sale una página de un libro. Datos de estos días: 30 de los 37 libros «sin texto» y 19 más del taller, los gurus que faltaban en las fichas, textos principales (lotes 8 a 12), fotos de deidades y tīrthas, y 86 de las 132 grabaciones sin canción, en su sitio.
- **27-12-2026 — v0.38.0**: **Charlas escritas**, con su página: la lista al lado del Kindle (años a un clic, por meses, buscador en títulos y dentro), «Anterior» y «Siguiente» por fecha, y «Volver» a donde se estaba (`Lectures.tsx`, `lectures.ts`). La **ficha** sin el hueco de arriba, el sello en su sitio, etiquetas claras y los sitios de Internet de las notas, en una línea. Datos: 174 títulos de charlas cortados, enteros; 328 fichas con «Sobre la ficha» en su apartado o sus lugares en el campo, y 117 textos principales nuevos. 260 pruebas de la interfaz.
- **27-12-2026 — v0.37.1**: **subrayar** no repite lo que ya está subrayado (cambia de color, o se alarga), y al seleccionarlo otra vez sale **«Quitar»**, que se puede deshacer; un trozo que está en dos partes del texto se guarda entero (`underlineOver`, `SelectBar.tsx`). La base de versos sale siempre igual: entre dos ediciones que empataban elegía al azar. Datos: 19 libros más del taller (127). 167 pruebas de Rust y 248 de la interfaz.
- **26-12-2026 — v0.37.0**: **103 libros** leídos otra vez por el taller, en la biblioteca (`taller/pone.mjs`): los tomos del Mahābhārata sin las columnas mezcladas, las cartas de Śrīla Prabhupāda por meses, Upaniṣads que no tenían texto. **Canciones › Sin canción**: las 292 grabaciones sin canción, por grupos (Mahā-mantra, Kīrtanas, Oraciones, Gīta-govinda y los suyos), con la canción que más se parece a un clic (`looseSongs.ts`). Los libros leídos de una foto no estropean la base de versos (88.947). 165 pruebas de Rust y 240 de la interfaz.
- **26-12-2026 — v0.36.0**: los **otros 18 cancioneros, una a una** (Kalyāṇa-kalpataru, Gītāvalī, Gīta-mālā, Kirtan Guide…; `mas-cancioneros.mjs`): 23 libros, 934 canciones distintas, 581 de 910 grabaciones con su canción. En la base de versos, vuelven los que se quedaban dentro de otro parecido («oṁ ajñāna-timirāndhasya…») y se enseña la forma que más libros escriben. 164 pruebas de Rust y 226 de la interfaz.
- **26-12-2026 — v0.35.0**: las canciones de «Songs of the Vaiṣṇava Ācāryas», Śaraṇāgati, Prārthanā y los Hindī Bhajanas, **una a una**, como las del Gīti-guccha (`cancioneros.mjs`, `verse_sets.rs`); la misma canción en varios libros es una sola, con «También en …» (`songs.ts`): 331 canciones, 185 con grabación. 162 pruebas de Rust y 226 de la interfaz.
- **26-12-2026 — v0.34.0**: **Canciones**, tercera pestaña de «Audios y Vídeos»: por canción o por cantante, con las 910 grabaciones (`Songs.tsx`), y los **cancioneros** de la biblioteca (57), buscando dentro de todos. A una canción se le **pone un archivo o un enlace** (botón «＋»). En la **Library** de cada ficha, el buscador y las pestañas arriba y siempre a la vista, y al volver está donde se dejó. 162 pruebas de Rust y 223 de la interfaz.
- **26-12-2026 — v0.33.0**: las canciones del Gauḍīya-gīti-guccha se escuchan: cada una con sus grabaciones (176 de 259 tienen alguna), y se elige **quién la canta**, en su hoja y en las listas; filtro «Con grabación»; añadir o quitar grabaciones a mano (`songAudio.ts`, `SongAudio.tsx`). La Library de una ficha enseña el MP4 y no el .rm del que salió. 161 pruebas de Rust y 216 de la interfaz.
- **26-12-2026 — v0.32.0**: el **Śrī Ślokāmṛtam** (por capítulos y temas, 2.028 versos) y el **Śrī Gauḍīya-gīti-guccha** (por canciones, con su autor, 1.698 estrofas; y todas de la A a la Z, con buscador) en «Versos», con la palabra por palabra a un clic (`verse_sets.rs`, `VerseSets.tsx`); once stotras con su nombre y número («Dāmodarāṣṭaka 3»); una página o un comentario citados ya no se toman por el número de un verso. 159 pruebas de Rust y 209 de la interfaz.
- **26-12-2026 — v0.31.0**: los versos de un capítulo, en una sola hoja como la página de un verso (`VerseList.tsx`): el número delante, el verso y su traducción; los resultados y «Hoy», igual en pequeño. En la página de un verso, el anterior, el siguiente y una casilla para ir a otro («14», «3.14», «bg 2.13»), siempre a la vista. «Otras obras», por orden alfabético. Fuera los restos de la web en 1.700 traducciones («Text 4Text 6»). 154 pruebas de Rust + 199 de la interfaz.
- **26-12-2026 — v0.30.0**: la lista de las fichas (Records) rehecha: «Mi paramparā» en línea recta y numerada, con las ramas grandes plegadas; filtros de un clic (sin foto, pocos datos, siglo, etiqueta), letras A–Z, número de ficha en cada fila, la marca de color como un punto y menos botones arriba (`recordRows.ts`, `23-records.css`). «Mostrar en el árbol» abre también la carpeta «Dīkṣā». 153 pruebas de Rust + 184 de la interfaz.
- **26-12-2026 — v0.29.1**: el **Lalita-mādhava entero** en «Versos», por actos y escenas (435 versos con traducción; `How::Acts`), y se encuentra también con el número de otras ediciones; **escribir tu propia traducción** de un verso en su página (`verse_own`, formato 12); pulsar «Versos» con una frase escrita ya no cierra los resultados.
- **25-12-2026 — v0.29.0**: los libros se abren en su texto si es bueno (si no, en su PDF; el ojo cambia y cada libro lo recuerda), con un botón para abrir su EPUB; **Convertor PDF** nuevo en Ajustes: se arrastra un PDF, lo lee (también letras antiguas y páginas que son foto), enseña el resultado y lo mete en la Biblioteca con su EPUB; la Govinda-līlāmṛta entera (2.487 versos). Datos: 105 libros con letra propia, descifrados letra por letra. Fuera de la app, el taller de libros (`scripts/datos/taller`), que lee solo los libros que son foto. La base, 77.478 versos. 149 pruebas de Rust + 173 de la interfaz.
- **25-12-2026 — v0.28.0**: las demás obras que numeran sus versos, enteras en la base (14 libros, unos 2.870 versos; `verse_works.rs`): Stavāvalī con sus oraciones, Saṅkalpa-kalpavṛkṣa, Rādhā-kṛṣṇa-gaṇoddeśa-dīpikā, Rādhā-rasa-sudhā-nidhi, Vraja-rīti-cintāmaṇi, Vilāpa-kusumāñjali, Utkalikā-vallarī, Kaṭha Upaniṣad, Viṣṇu-sahasranāma, Stava-mālā 2 y, solo en parte, Gaura-gaṇoddeśa-dīpikā (mal escaneada). La base, 75.250 versos. Una obra que casi repite un verso los enseña los dos.
- **25-12-2026 — v0.27.1**: lo que faltaba de los versos. Bhakti-rasāmṛta-sindhu, de 235 versos a la obra entera (2.150, casi todos con traducción), con su número, de tres ediciones (`verse_brs.rs`); los versos agrupados de los cantos XI y XII enseñan la traducción y el significado de su grupo; fuera unas 2.000 líneas que no eran versos (índices, palabra por palabra suelta, frases en español, escaneos ilegibles: `verse_tidy.rs`); unas 40 obras más, y los nombres con erratas, juntos; los versos a medias, enteros. La base se prepara sola al abrir la app (en la 0.27.0, hasta abrir «Versos» una vez, buscar un verso no daba nada). 136 pruebas de Rust y 162 de la interfaz.
- **25-12-2026 — v0.27.0**: la base de versos, como el Vedabase: 75.989 versos (antes 46.018) sacados de todos los libros, cada uno con su página (devanāgarī, palabra por palabra, traducción, significado, de qué libro es cada cosa); el Caitanya-bhāgavata entero y unas 60 obras más, por referencia o por palabras, aunque haya una errata. Los libros se abren en su PDF, en la página y con la frase marcada, y con su propio buscador. Tīrthas de 2,4 s a 0,11 s y Panorama de 1,8 s a 0,1 s. 124 pruebas de Rust + 160 de la interfaz.
- **25-12-2026 — v0.26.1**: el mapa del Panorama da cada punto primero al lugar que se llama así (`placeCalled`), y la zona entre paréntesis ya no cuenta como otro nombre: la gente de Vṛndāvana salía en Brahma-kuṇḍa, la de Mathurā en Madurai y la de Ḍhākā en la Gambhīrā. Datos: 48 Deidades, 238 Tīrthas y las fechas de 67 fichas. 132 pruebas de la interfaz.
- **25-12-2026 — v0.26.0**: Versos arreglado (referencias con puntos, «bg2.13»; cada verso con el libro del que sale, su traducción y la palabra por palabra también al buscar por palabras; libros por cantos y capítulos); un solo buscador para todo, con pestañas (Fichas, Charlas, Versos, Lugares, Textos); la barra pasa de 18 botones a 14 (Linaje, Árbol y Vaṁśa en uno; Audios y Vídeos en otro); «Hoy» en Inicio con el vaiṣṇava del día, sus charlas, un verso y su lugar. El índice de versos se rehace solo la primera vez. 102 pruebas de Rust + 129 de la interfaz.
- **25-12-2026 — v0.25.0**: todas las pantallas con el mismo diseño (una cabecera, un juego de pestañas, filtros y botones, un solo color); charlas escritas en Kindle, sin pergamino; repaso de los 18 botones de la barra: favoritos para empezar en Linaje, siglos a un clic en Línea de tiempo, libros por obra en Versos, calendario en columnas, mapa en dos filas; los resultados se cierran al abrir una pantalla y el texto nunca queda en una tira. 100 pruebas de la interfaz.
- **24-12-2026 — v0.24.0**: más partes de charlas juntas (97 en Audios, 30 de ellas de Jaiva Dharma, y 5 en Vídeos); Linaje, Árbol Paramparā y Vaṁśa rehechos: caben en la ventana, nombres enteros con foto, «+» para abrir, buscador, portada de Vaṁśa por dinastías y línea entera hasta Brahmā. 98 pruebas de la interfaz.
- **24-12-2026 — v0.23.0**: Audios y Vídeos: los vídeos se ven dentro de la app con la charla al lado, una foto de cada uno en la lista, «Seguir escuchando / viendo», calendario plegado, partes juntas, teclado, volumen y apagado automático, títulos claros. 74 pruebas de la interfaz.
- **24-12-2026 — v0.22.1**: Anthology en Kindle, capítulos sacados de las líneas que los cierran (17 libros), índices impresos en su sitio, imprimir una ficha arreglado, notas en Cascadia Code. 60 pruebas de la interfaz.
- **24-12-2026 — v0.22.0 (formato 11)**: lector nuevo por páginas (sigue donde se dejó, «Aa», F11, capítulos, subrayar con nota), todos los textos en Cascadia Code, Inicio con hoy y «Seguir leyendo» arriba, colores neutros, 112 páginas escaneadas a «Imágenes». 93 pruebas de Rust y 52 de la interfaz.
- **24-12-2026 — v0.21.0**: auditoría y mejoras. Linaje arreglado y a toda la ventana; papelera de fichas con «Deshacer»; aviso si algo cambió mientras se editaba; copia antes de cambiar el formato y pantalla de rescate; páginas web guardadas, aisladas; «#1139» y el nombre exacto abren la ficha con Enter; panel lateral que se aparta solo; órdenes hechos a mano dentro de la base de datos; una sola ventana; piezas externas al día; `cargo clippy` a cero. 90 pruebas de Rust y 27 de la interfaz.
- **23-12-2026 — v0.20.34**: repaso general. Leer ya no espera a nadie (readers.rs), nunca más de 3 copias de seguridad, índice de significado cinco veces más pequeño, cronologías en medio segundo, números de ficha que no se repiten, deshacer uniones completo; notas acortadas (este archivo). Medidas en la parte B. 76 pruebas.
- **22-12-2026 — v0.20.33**: sin cambios de código; 8 fichas nuevas de discípulos de Bhaktisiddhānta Sarasvatī (datos). 65 pruebas.
- **22-12-2026 — v0.20.32**: la letra capital del lector Kindle ya no coge «(» ni comillas; libros de Calibre cargados «con forma» (datos). 65 pruebas.
- **09-12-2026 — v0.20.31**: la Library ya no se rompe al abrir un PDF de su carpeta; duración de los MP4; libros de Calibre «solo PDF» abren en su PDF. 65 pruebas.
- **07-12-2026 — v0.20.30**: la carpeta de la biblioteca de Calibre en Ajustes (ahora en O:\…\Biblioteca\Whisper Library); informe de PDF repetidos. 64 pruebas.
- **07-12-2026 — v0.20.29**: ojo Kindle ⇄ PDF (también PDF de Calibre fuera de la BD, en la página que se lee) y «¿Dónde está este libro?». 64 pruebas.
- **23-11-2026 — v0.20.28**: Library de las fichas con los libros de la app, portada genérica y `set_doc_cover`. 64 pruebas.
- **23-11-2026 — v0.20.27**: lector Kindle por defecto, árbol/resultados plegados al leer, versos limpios, BD vaciada.
- **23-11-2026 — v0.20.26**: umbral de Balaram 1/2.500; scripts de la biblioteca de Calibre. 64 pruebas.
- **22-11-2026 — v0.20.25**: Convertor PDF (guiones blandos fuera, «Es Balaram: convertir de todos modos»); scripts del decodificador de tipografías propias; 21 libros de Nārāyaṇa Mahārāja decodificados e importados a la BD (datos, no código). 64 pruebas.
- **22-11-2026 — v0.20.24**: el índice de versos se mantiene al día (se construye solo, se rehace si lleva > 24 h caducado, aviso «Ponerlo al día»); filtro de listas de términos. 63 pruebas.
- **22-11-2026 — v0.20.23**: índice de versos de toda la biblioteca (`verse_index.rs`) y tarjetas por verso en «Versos»; «También en la biblioteca»; paso 4B de los versos (scripts). 61 pruebas.
- **22-11-2026 — v0.20.21**: «Convertor PDF» (Ajustes › Herramientas): PDF Balaram → IAST, añadir a la biblioteca o exportar .txt; arreglos de la 0.20.20 (búsqueda de pdftotext con respaldo, arrastre sin abrir «Importar», decodificación UTF-8/Latin-1).
- **22-11-2026 — v0.20.20**: primera versión del Convertor PDF.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.20
- **21-11-2026 — v0.20.19**: «Versos» entiende «Īśo N» y «NOI N»; versos del Caitanya-caritāmṛta, SB 1–10.13, Īśopaniṣad y NOI desde «Vedabase Original»; charlas y conversaciones de Śrīla Prabhupāda en su biblioteca.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.19
- **21-11-2026 — v0.20.18**: buscador de versos (SB 1–9 + lo que baje de vedabase), versos centrados, Reemplazar protege rutas y versos.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.18
- **21-11-2026 — v0.20.17**: filtros de la búsqueda agrupados («Charlas escritas» con sus años), Ajustes en bloques, nombres cortos en las favoritas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.17
- **21-11-2026 — v0.20.16**: la app ordenada — barra en 5 zonas, botones de la ficha en menús, Hari-kathā con una búsqueda, Inicio con las zonas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.16
- **21-11-2026 — v0.20.15**: favoritas en 8 columnas; ◎ en las fichas del Bhāgavatam; «Ver en Vaṁśa» de las 22 fichas nuevas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.15
- **21-11-2026 — v0.20.14**: arrastrar para ordenar las favoritas de Inicio y los textos de la ficha (no funcionaba).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.14
- **21-11-2026 — v0.20.13**: apartado «Vídeos» (los vídeos de Śrīla Gurudeva, abiertos con el programa del PC).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.13
- **18-11-2026 — v0.20.12**: los enlaces de la ficha ya no se tragan el texto que quede detrás de ellos.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.12
- **18-11-2026 — v0.20.11**: Audios — listas propias; en la ficha, los audios que nombran a la persona.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.11
- **18-11-2026 — v0.20.10**: Audios — la duración de cada audio, el total y ordenar por duración.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.10
- **18-11-2026 — v0.20.9**: retratos con marco de loto (ficha y árbol lateral); la foto del lugar detrás de cada audio.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.9
- **18-11-2026 — v0.20.8**: «Hoy, en otros años» en Inicio; «Calendario de las charlas» en Audios.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.8
- **18-11-2026 — v0.20.7**: Audios — un ojo por idioma junto al título; las partes de una misma charla seguidas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.7
- **18-11-2026 — v0.20.6**: Audios — quitar charlas que no son, «Escribir la transcripción», favoritos y escuchados,
  tiempos del texto que saltan en el audio, momentos marcados. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.6
- **18-11-2026 — v0.20.5**: Audios — listas plegables; mandala pequeño en los audios con charla escrita.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.5
- **18-11-2026 — v0.20.4**: Audios — título editable; la charla escrita sobre un mandala de templo o el pergamino; la
  charla del día que más se parece al título. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.4
- **18-11-2026 — v0.20.3**: apartado «Audios» (6.634 audios de Gurudeva por idioma, año y lugar; buscador también dentro
  de las charlas escritas; página de cada audio con su charla escrita). Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.3
- **17-11-2026 — v0.20.2**: botones de la barra a gusto en Ajustes; Anthology con los versos en sus líneas y 926
  charlas (7 «Unknown date» separadas). Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.2
- **17-11-2026 — v0.20.1**: barra reordenada (Árboles ▾, Dhāma ▾, Biblioteca como icono, sin «Libros»); carpetas del
  panel con el pétalo de la barra. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.1
- **17-11-2026 — v0.20.0**: apartado «Anthology» (Bhakta Bandhav Anthology: 77 volúmenes, 919 charlas; buscar por
  palabras, año, lugar y tema). Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.20.0
- **17-11-2026 — v0.19.0**: la barra nueva (grupos desplegables, el nombre lleva a Inicio, opción «Arriba» en Ajustes).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.19.0
- **17-11-2026 — v0.18.9**: «Libros» y «Lectures Gurudeva» en la barra izquierda; las charlas sobre un pergamino.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.9
- **17-11-2026 — v0.18.8**: charlas de Gurudeva como textos sueltos en «Lectures Gurudeva/<año>», subcarpetas en el lateral.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.8
- **16-11-2026 — v0.18.7**: 92 fichas del Bhāgavatam; Hiraṇyākṣa, Rāvaṇa y Vibhīṣaṇa unidos a Vaṁśa.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.7
- **16-11-2026 — v0.18.6**: 75 fichas del Bhāgavatam unidas a Vaṁśa; «Poets» al final del lateral.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.6
- **16-11-2026 — v0.18.5**: apartado «Bhāgavata-maṇḍala» en el lateral; «Ver en Vaṁśa» en la ficha; 13 fichas del Bhāgavatam unidas a Vaṁśa.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.5
- **16-11-2026 — v0.18.4**: la Bhagavad-gītā en «Libros» y en los versos de «Vaṁśa»; el verso abierto, resaltado; «Volver» amarillo abajo; Vaṁśa recuerda el nombre.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.4
- **16-11-2026 — v0.18.3**: Vaṁśa con «Volver» y «Viene de».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.3
- **16-11-2026 — v0.18.2**: el Śrīmad-Bhāgavatam en «Libros» y en «Vaṁśa» (versos de cada nombre); nombres con ficha en rosa, «→ otro árbol» en azul.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.2
- **16-11-2026 — v0.18.1**: iconos «Pétalo»; esposos en «Linaje»; portada automática de los PDF sueltos en la Biblioteca; líneas de Vaṁśa visibles; las ocho sakhīs.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.1
- **16-11-2026 — v0.18.0**: «Vaṁśa» (genealogías de los Purāṇas: lista y dibujo); Kāśīśvara #699; #2188/#2189 en el árbol.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.18.0
- **16-11-2026 — v0.17.19**: las familias de Vraja (Nanda; Vṛṣabhānu) en el desplegable de «Linaje», parejas juntas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.19
- **16-11-2026 — v0.17.18**: la familia en «Linaje» (casilla «Familia»); datos: Rāsa-pañcādhyāyī y familia de Vraja.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.18
- **16-11-2026 — datos**: textos «In the Caitanya-bhāgavata — <nombre>» (colección «Caitanya-bhāgavata», con el
  Gauḍīya-bhāṣya de Bhaktisiddhānta) en 129 fichas + 2 nuevas (#2188 Mukunda Sañjaya, #2189 Chand Kazi), tandas
  `scripts/datos/cb/cb1…cb25.mjs` → `.json`, aplicadas con `cb/aplicar-cb.mjs` (2.ª pasada = nada); #1513 Svarūpa:
  Lalitā → Viśākhā en el Texto principal. `corregir.mjs` ya no repite un cambio cuyo texto nuevo contiene al viejo.
- **16-11-2026 — v0.17.17**: botones de la ficha en 2×2; armonía de colores «B · Oro»; 5 libros de Info en «Libros».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.17
- **15-11-2026 — datos**: textos «Vraja-Nitya-līlā» de 149 fichas (Gopāla-campū + Ujjvala-nīlamaṇi-kiraṇa), en la BD de Whisper.
- **15-11-2026 — v0.17.16**: apartado «Vraja-Nitya-līlā» (botón azul); Inicio con loto y nombre en caligrafía;
  Gaṇoddeśa terminado (tandas 5–15) y cuatro uniones. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.16
- **15-11-2026 — v0.17.15**: texto «Gaṇoddeśa» de cada ficha (botón morado, lector con rosetón y caligrafía); 51
  fichas con su Gaṇoddeśa. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.15
- **15-11-2026 — v0.17.14**: nombres de las fichas en caligrafía (Ajustes), pie de foto editable en la galería de la
  ficha. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.14
- **15-11-2026 — v0.17.13**: favoritas por generación y arrastrables; botón «Imágenes» rosa. Release:
  https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.13
- **15-11-2026 — v0.17.12**: Nandgram Dham en las fichas; galería con pies y flechas, sin saltar arriba; «Volver» en
  los textos; ordenar textos arrastrando. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.12
- **15-11-2026 — v0.17.11**: «Buscar foto en internet», pegar foto con Ctrl+V, quitar la portada como foto; árbol sin
  etiquetas dīkṣā/śikṣā. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.11

- **15-11-2026 — v0.17.10**: Guru Paramparā lateral: chincheta, fotitos, tarjeta al pasar el ratón, flechas, años, «+N»,
  «Mi paramparā» en dorado, «Dónde estoy».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.10

- **15-11-2026 — v0.17.9**: imagen estándar (tilaka e iniciales) para las fichas sin foto; adornos de loto.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.9

- **15-11-2026 — v0.17.8**: nombres en negrita que llevan a su ficha (notas y tīrthas), notas abiertas en fichas cortas,
  viajes nuevos del Bhakti-ratnākara (Śrīnivāsa 2.º viaje, Jāhnavā). Datos: ~160 fichas y ~120 tīrthas con el BRK.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.8

- **14-11-2026 — v0.17.7**: la app pasa a llamarse **Vaiṣṇava-kośa** en pantalla, con logo nuevo (libro y tilaka).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.7

- **14-11-2026 — v0.17.6**: vídeos de la biblioteca con imagen; textos de los tīrthas y «Crear tīrtha aquí» en el mapa.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.6

- **13-11-2026 — v0.17.5**: las fotos y los audios de las conferencias de Obsidian («_resources») se ven y se oyen en el lector.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.5

- **13-11-2026 — v0.17.4**: las conferencias .md de la biblioteca se leen en el lector; botón «Biblioteca» naranja.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.4

- **13-11-2026 — v0.17.3**: las webs en un navegador dentro de la ventana (enlaces, canales de YouTube); bibliotecas
  grandes por carpetas con «Ver los N» y filtro; Inicio con las favoritas primero; botón «Biblioteca» en naranja.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.3

- **13-11-2026 — v0.17.2**: webs (YouTube, SoundCloud…) dentro de la app; portadas de los libros de Calibre en la
  biblioteca y botón «Actualizar»; fichas favoritas en la pantalla de inicio.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.2

- **13-11-2026 — v0.17.1**: la lista lateral se pliega en una ficha; enlaces (web, archivos, carpetas) arriba en la
  biblioteca de la ficha.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.1

- **13-11-2026 — v0.17.0**: la biblioteca de una ficha (carpeta del PC: libros, conferencias, audio, vídeo), con
  búsqueda solo en ella y reproductores dentro de la ventana.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.17.0

- **13-11-2026 — v0.16.8**: «Linaje» con los discípulos sin discípulos recogidos en columnas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.8

- **13-11-2026 — v0.16.7**: paramparās en «Linaje» (Gauḍīya, ISKCON, Gauḍīya Maṭha, familias) y resaltadas en el árbol;
  pies de foto en las galerías de los tīrthas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.7

- **12-11-2026 — v0.16.6**: «Abrir siempre como original» para los PDF de diagramas (el Árbol y la Genealogía purāṇica).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.6

- **12-11-2026 — v0.16.5**: la ficha como artículo de enciclopedia (texto abierto, recuadro de datos, «Ver notas»).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.5

- **12-11-2026 — v0.16.4**: seis viajes más (Raghunātha dāsa, Rūpa, Sanātana, Śrīnivāsa, Narottama, Śyāmānanda);
  los viajes en un desplegable. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.4

- **12-11-2026 — v0.16.3**: Tīrthas en carpetas por zona; sección «Enlaces» en la ficha.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.3

- **12-11-2026 — v0.16.2**: «Ver viajes» en la ficha («Paramparā…» al menú «…»), «1·4» en las etapas repetidas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.2

- **12-11-2026 — v0.16.1**: más viajes en el mapa (Nityānanda por los tīrthas y en Bengala, Mahāprabhu a Gayā, el
  sannyāsa, a Bengala por Rāmakeli) y el viaje al sur revisado.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.1

- **12-11-2026 — v0.16.0**: Panorama › Mapa: «Seguir una línea» (guru → discípulos sobre el mapa), toda la India, y
  los viajes (Mahāprabhu por el sur, a Vraja, los libros de Śrīnivāsa).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.16.0

- **12-11-2026 — v0.15.0**: Panorama › Mapa nuevo: un solo mapa grande con «Lugares a la vista», «Ir a», puntos
  agrupados, y las épocas con «Ver pasar el tiempo».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.15.0

- **12-11-2026 — v0.14.6**: Ajustes sin «Revisar» ni «Rellenar fichas»; «Comprobar los datos» entiende «X of Lugar»,
  no cuenta frases como gurus y no usa líneas discutidas para decidir homónimos.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.14.6

- **12-11-2026 — v0.14.5**: «Comprobar los datos» solo avisa con nombres seguros (sin confusiones entre homónimos
  ni «of Vṛndāvana»); lista de ~386 a ~262.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.14.5

- **12-11-2026 — v0.14.4**: años bengalíes (BS) y AD/CE bien leídos; «Comprobar los datos» sin falsas alarmas de
  «su propio guru» y mejor con los homónimos.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.14.4

- **12-11-2026 — v0.14.3**: el Paramparā Tree «De arriba abajo» ya no deja la ventana en blanco; aviso con «Volver al
  inicio» si una vista falla; «Comprobar los datos» distingue mejor los homónimos.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.14.3

- **11-11-2026 — v0.14.2**: el Paramparā Tree dibujado se abre en Lord Kṛṣṇa (antes salía en blanco) y «Comprobar
  los datos» reconoce los homónimos con paréntesis.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.14.2

- **11-11-2026 — v0.14.1**: «Ver en linaje» en el clic derecho (también en el Paramparā Tree dibujado) y en el botón
  de la ficha. Datos: Textos principales de todas las fichas fuera del árbol (tandas 31–47).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.14.1

- **11-11-2026 — v0.14.0**: vista **«Linaje»** (hasta 5 generaciones arriba y 10 abajo, dudas y notas al margen) y
  panel **«Deidades»**. Datos: Textos principales de las fichas largas fuera del árbol, tandas 8–30 (todas las de más
  de 1.200 letras), 7 fichas vacías y #545 borradas, nuevas #2158–#2172, 429 → 430 Guṇarāja Khān.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.14.0

- **07-11-2026 (noche, después) — Textos principales de fichas FUERA del árbol, tandas 1–7 (sin versión nueva)**:
  23 fichas con texto (Gaura Kiśora Śiromaṇi, Vaṁśī dāsa Bābājī, Haribolānanda, Jayadeva, Guṇarāja Khān, Jagadbandhu,
  Atula Campati, Haridāsa Sādhu, Gauragovindānanda, Rādhāramaṇa Ghoṣa, Keśava Kāśmīrī, Bilvamaṅgala, Advaita dāsa
  Bābājī, Lalitāsakhī, Vijayakṛṣṇa Gosvāmī, Vrajabālā, Mahānidhi Svāmī, Haridāsa dāsa —el autor del Abhidhāna—,
  Rādhikānātha, Mādhava dāsa, Premānanda de Śṛṅgāra-vaṭa…) y casi todas **colocadas en el árbol** (bajo su guru, en
  la rama «Other Vaiṣṇava lines» #2027, o en la rama nueva **#2151 «Other sampradāyas (outside the Gauḍīya line)»**
  con Yāmuna, Nimbārka, Viṣṇusvāmī, Śrīdhara Svāmī, Jñāneśvara, Nāmadeva, Tukārāma, Śaṅkara). Uniones: 1782 → 1781,
  597 → 598, 1688 → 156. Separadas: 837 (#2152–2154), 1115 (#2155–2156). Scripts `f1`–`f7`, `otras-*`,
  `fuera-largas.mjs` (lista de las que faltan), `primer-nivel.mjs` (⚠️ `set_links`/`set_family` meten a la otra
  persona en el primer nivel del árbol si no estaba: comprobar que solo quede Lord Kṛṣṇa). Quedan 19 (CONTINUAR.md).
- **07-11-2026 (tarde-noche) — Textos principales, tandas 2–10 (sin versión nueva)**: 36 fichas con «Texto principal»
  en inglés (In short / vida / Sources, solo lo que dicen sus textos, comprobado con el Abhidhāna): compañeros de
  Mahāprabhu y Nityānanda (Raghunandana, Gadādhara dāsa, Jagadīśa Paṇḍita, los Ghoṣa, Devānanda, Nandana Ācārya,
  Jagāi-Mādhāi, Tapana Miśra, Veṅkaṭa Bhaṭṭa, Sāraṅga, Nṛsiṁhānanda, Kāśīśvara, Bijalī Khān), ācāryas y poetas
  (Vīrabhadra, Jñānadāsa, Yadunandana, los Pañcasakhās Acyutānanda y Balarāma, Rūpacandra), bābājīs (Jagadīśa,
  Giridhārī ×2, Govinda dāsa, Dharma dāsa, Manohara, Jagadānanda, Rāmadāsa, Gaura dāsa, Ramahari, Brahmānanda) y
  Gauḍīya Maṭha (Bodhāyana, Sundarānanda, Bhaktiratna Sādhu, Bhakti Bhāvana Viṣṇu). De paso: **3 uniones** (1866→1378,
  1097→1060, 157→1880), **9 fichas mezcladas separadas** (534, 972, 692, 81, 332, 1860, 291, 554 → fichas nuevas
  #2138–#2150), Rāmadāsa Bābājī #1858 bajo su guru real (Rādhāramaṇa-caraṇa dāsa #1168), 5 líneas del árbol
  marcadas «discutidas» con nota, ~20 líneas de familia, `sindup` en 19 textos. Herramienta nueva de comprobación:
  `pieces.mjs <copia.db> <plan.json>` mira en una copia que cada trozo de `separar.mjs` se encuentra una sola vez.
  1.922 personas · árbol 1.173.
- **07-11-2026 (noche, después) — más scripts de datos (sin versión nueva)**: `fuera9-10` (campo guru, «received dīkṣā
  from…»), uniones de repetidas y de fichas que eran otro nombre (`uniones3-6`, `limpieza1`), arreglos de textos
  pegados (`arreglos1-2`), nombres limpios (`nombres1-2`) y **diacríticos en 453 nombres** (`diacriticos-plan` +
  `diacriticos1-3`, aplicador `renombrar.mjs`), **63 líneas de familia** (`familia-plan`, `familia`, `familia2`),
  **fechas** (propuestas del Digdarśanī revisadas: 51 sí, 31 homónimos rechazados — `fechas1`; 39 años de los propios
  textos — `fechas-plan`, `fechas2`), **16 tīrthas** nuevos (`tirthas1`, 102 en total) y **Textos principales** de 3 en 3
  (`tp1`: Vṛndāvana dāsa, Locana dāsa, Lakṣmīpriyā; faltan 35, lista en CONTINUAR.md). 1.912 personas, árbol 1.168.
- **07-11-2026 (noche) — scripts de datos (sin versión nueva)**: `separar.mjs` (separa fichas mezcladas: notas, trozos
  «## NOMBRE», o `cut` dentro de un párrafo; coloca y etiqueta «Poetas»), `mezcladas1-5` (71 fichas → 82 nuevas),
  `fuera2-8` (unas 200 fichas del Vaiṣṇava-maṇḍala bajo su guru o rama: CC Ādi 10-12, Rasikamaṅgala, Karṇānanda,
  Prema-vilāsa, «disciple of X», devotos y contemporáneos de Mahāprabhu; 18 poetas más), uniones (10 repetidas, entre
  ellas Ācāryaratna = Candraśekhara y Gokulānanda Sena = Vaiṣṇava dāsa). Árbol: 859 → 1.143.
- **07-11-2026 — v0.13.0** (formato 10): texto de la ficha plegado, estrella de marcador en la ficha, textos y galería
  de los tīrthas, carpeta «Dīkṣā» en la Paramparā lateral. Datos: uniones (1591/1210 → 1597, 491 → 1723, 55 → 56) y
  la sakhā de Raghunandana Ṭhākura (`uniones1-unir.json`, `raghunandana.mjs`).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.13.0
- **06-11-2026 — v0.12.8**: apartado «Poetas» en el lateral de Vaiṣṇavas (etiqueta fija). Datos: tanda 1 fuera del
  árbol (336 colocadas), 79 poetas etiquetados.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.8
- **06-11-2026 — scripts de datos (sin versión nueva)**: grupos 5 y 6 del Abhidhāna (Viśvanātha, Baladeva, Narahari
  Cakravartī, Rādhāmohana; los bābājīs de los siglos XVIII–XX: Gaṅgāmātā, Siddha Kṛṣṇadāsa de Govardhana y su línea,
  Nityānanda dāsa y Madhusūdana dāsa fuera de «Other Vaiṣṇava lines»); Lakṣmīpriyā Mātā pārṣada de Mahāprabhu;
  Giridhārī dāsa con veśa de Siddha Kṛṣṇadāsa (`grupo5*`, `grupo6*`).
- **06-11-2026 — v0.12.7**: elegir de la lista el guru que ya ponía la ficha la coloca en el árbol. Datos: grupos 3 y 4
  del Abhidhāna; 125 fichas colocadas bajo su guru; cinco uniones.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.7
- **06-11-2026 — v0.12.6**: carpeta «Discípulos» en la Guru Paramparā lateral (gurus con más de 4 discípulos). Datos:
  grupo 2 del Abhidhāna (rama de Gadādhara Paṇḍita).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.6
- **06-11-2026 — v0.12.5**: «Plegar hacia atrás» en la Guru Paramparā lateral. Datos del día: rama «Other Vaiṣṇava
  lines», huérfanos colocados bajo su guru, grupo 1 del Abhidhāna (Mahāprabhu y Nityānanda).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.5
- **06-11-2026 — v0.12.4**: enlaces a archivos del PC en las notas (rutas sueltas y «Enlazar…» en el editor). Datos
  del día: Bhaktivinoda 3–4, libros «Vaiṣṇava Saints» y «Gauḍīya Vaiṣṇava Ācāryas» repartidos en las fichas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.4
- **05-11-2026 — v0.12.3**: «#1139» en «Filtrar personas…» va a esa ficha; el número se ve en la cabecera. Datos
  del día: los doce gopālas y el círculo de Nityānanda (texto principal; Sundarānanda, Puruṣottama Nāgara, Gaṅgā
  Devī, Mādhava Ācārya, Padmāvatī, Raghunātha Vaidya y Śrīdhara Brahmacārī separados).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.3
- **05-11-2026 — v0.12.2**: en la búsqueda, los textos de las fichas antes que los libros sin ficha. Datos del día:
  Biblioteca ordenada (Fichas / Libros), Govinda, Haridāsa y Jagadānanda Ṭhākura separados, grupos Purī 1–3.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.2
- **05-11-2026 — v0.12.1**: carpetas «Pārṣadas» / «Śikṣā» en la Guru Paramparā de la barra lateral, interruptor
  Todo / Dīkṣā / Śikṣā, Expandir / Plegar todo. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.1
- **05-11-2026 — datos**: grupos «Navadvīpa 3» (Gaṅgādāsa 289, Śrīrāma Paṇḍita 1961, Śrīpati Paṇḍita 1962 nueva,
  Rāmāi 1268, Sudarsana 1477) y «Purī 1» (Svarūpa Dāmodara 1513, Rāmānanda Rāya 1283, Sārvabhauma 1381,
  Gopīnātha Ācārya 383, Kāśī Miśra 1952) con texto principal, en la BD real (copias «antes de Navadvipa 3» y
  «antes de Puri 1»). `textoprincipal.mjs` acepta `new`, `fields.name`, `main` opcional y `move`.
- **04-11-2026 — v0.12.0 (formato 9)**: árbol de arriba abajo con grupos, listas y cadenas (dagre), líneas de
  familia / discutidas / notas, exportar SVG, «Ver en el árbol», gurus del campo Guru → líneas del árbol.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.12.0
- **04-11-2026 — datos (Paramparā del archivo de Whisper)**: `gaudiya_sampradaya.json` (copia en
  `scripts/datos/`) aplicado con `parampara-json.mjs` en la BD real (copia «antes de Parampara del archivo»):
  las 112 relaciones no familiares iguales al archivo; 12 gopālas como asociados; Prabhupāda dīkṣā de BSS;
  fichas nuevas 1958–1960. Antes, el mismo día: grupos 2 (círculo de los Gosvāmīs), 3a y 3b (Navadvīpa) con
  «Texto principal» (`circulo*`, `navadvipa1*`, `navadvipa2*`); Lokanātha y Śrīvāsa bajo Mahāprabhu.
- **04-11-2026 — v0.11.4**: colección «Texto principal»; Seis Gosvāmīs aplicados.

- **03-11-2026 — v0.9.1**: mapa dibujado con zoom, la Guru Paramparā primero (búsqueda, filtro, Panorama,
  sello en la ficha, «Otros vaiṣṇavas» plegado), «Sin especificar», arreglo de «Mover a otra ficha».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.9.1

- **03-11-2026 — datos (fichas separadas)**: 15 fichas que mezclaban personas del diccionario (entradas
  «1. 2. 3.») → 25 fichas nuevas, ids 1922-1946 (copia «antes de separar fichas»). Regla: la ficha conserva
  el nombre de la persona a la que ya apuntan el árbol o las notas; las demás llevan un apellido entre
  paréntesis. Puruṣottama Paṇḍita (1136) pasa a asociado de Nityānanda en el árbol y su sitio bajo Narottama
  lo ocupa «Puruṣottama (disciple of Narottama)»; Abhirāma Dāsa (poeta) sale del árbol; textos movidos a
  Gaurī Dāsa Paṇḍit, Abhirāma Ṭhākura y Lakṣmīpriyā Mātā. Uniones para Whisper: Kamalākṣa → Advaita;
  Vīrabhadra Gosvāmī + Vīracandra → Vīracandra (Vīrabhadra Gosvāmī). **Código (sin publicar):**
  `find_fragment` (mover texto) fallaba con trozos de 7–11 palabras; arreglado, con prueba.

- **03-11-2026 — datos (Śrīnivāsa, Narottama, Śyāmānanda)**: 35 fichas (copia «antes de circulo de
  Srinivasa»). Guru de Narottama: Lokanātha (dīkṣā), Jīva y Kṛṣṇadāsa Kavirāja (śikṣā); de Śyāmānanda:
  Hridayacaitanya (dīkṣā), Jīva (śikṣā); Hridayacaitanya ← Gaurī Dāsa Paṇḍit. Familias de los tres en notas
  con nombres exactos (Datta de Kheturī; padres de Śyāmānanda; esposas, suegros, hijos e hijas de
  Śrīnivāsa; Vīra Hamvira y su familia); quitados «discípulos» que eran familia (Nārāyaṇī Dāsī, Gopāla
  Cakravartī). Renombrado «Santosa Rāya (brother of Chānd Rāya)». Uniones para Whisper: «Śrīnivāsa  Ṭhākura»
  → Śrīnivāsa Ācārya; «Duhkhini Kṛṣṇa Dāsa» → Śyāmānanda Paṇḍita. Por separar: Nārāyaṇī Dāsī 1006,
  Hemalatā Devī 497, Gopāla Cakravartī 348, Lakṣmīpriyā 834.

- **03-11-2026 — datos (círculo de Nityānanda)**: 29 fichas (copia «antes de circulo de Nityananda»).
  Decisiones de Whisper: Acyutānanda nació en 1428 Śaka (1506), según B. V. Tīrtha; Kṛṣṇadāsa Miśra ≠
  Kṛṣṇamiśra (marcados distintos; «Kārttikeya» solo en Kṛṣṇamiśra). Familia de Nityānanda en notas con
  nombres exactos; los doce gopālas (GGD 126-132) en su ficha y en la de cada uno; Maheśa y Kālīya Kṛṣṇa
  Dāsa con Guru «Śrī Nityānanda»; Jāhnavā guru de Vīrabhadra Gosvāmī. Renombradas: «Vīrabhadra (disciple
  of Śyāmānanda)», «Vīracandra Gosvāmī (Madograma, 19th c.)», «Suryadasa (son of Harivaṁśa)»,
  «Sundarānanda (disciple of Śyāmānanda)», «Sundarānanda Paṇḍit (disciple of Abhirāma)». Uniones para
  Whisper: Vīracandra + Vīrabhadra Gosvāmī → «Vīracandra (Vīrabhadra Gosvāmī)» (antes, mover el texto de
  1858 a la de Madograma), Jāhnavā Matta, Abhirāma Gopāl Ṭhākura, Dhananjaya ×2, Paramesvari, Kholāvecā,
  Kāla-Kṛṣṇa, Rāmacandra (Ramai Gosāi). Por separar: Gaurī Dāsa 326, Abhirāma Dāsa 4.

- **03-11-2026 — datos (círculo de Advaita)**: 36 fichas (copia «antes de circulo de Advaita»). La ficha 14
  vacía era Acyutānanda, hijo mayor de Advaita (lo dice su texto) → «Acyutānanda (son of Advaita)»; familia
  de Advaita en notas con nombres exactos; 16 discípulos de la rama de Advaita (CC 1.12) con Guru y en sus
  Discípulos; Kuvera ya no lo tiene como «discípulo»; renombradas «Sītā Devī (mother of Lokanātha)» y
  «Gopāla Miśra (disciple of Sanātana)». Uniones para Whisper: Sītā Thakurni→Sītā Ṭhākurāṇī, Kṛṣṇadāsa
  Miśra→Kṛṣṇamiśra, Bhagavān Kar→Bhavanatha Kar. Pendiente: año de Acyutānanda (1492 vs 1504) y fichas que
  mezclan personas (Haridāsa Brahmacārī, Murāri Paṇḍit, Raghunātha, Srikanta, Kamalākṣa).

- **03-11-2026 — datos (prueba «círculo de Gadādhara»)**: 20 fichas (copia «antes de circulo de Gadadhara»).
  Leyendo notas y textos: el padre de Gadādhara es la ficha 864 (renombrada «Mādhava Miśra (father of
  Gadādhara)»), la 863 es otro («(son of Kālidāsa)»); la 560 no es el padre del Señor («Jagannātha Miśra
  (teacher of Rasikānanda)», se le quitó «Nanda»); 10 discípulos con «Gadādhara Paṇḍit Gosvāmī» en Guru y
  añadidos a sus Discípulos; familia en notas con nombres exactos. Uniones propuestas a Whisper (las hace
  él): 277→274 (Gadādhara), 1850→1028 (Nayanānanda); Vāṇīnātha (1641/1638/265) por mirar juntos.
  Método útil para seguir por grupos (asociados de Mahāprabhu).

- **03-11-2026 — datos (libros de Whisper)**: con la 0.9.0 instalada (copia previa en Documentos › … ›
  «antes de libros Tirtha y GGD 2026-11-03»), 103 fichas: fechas/lugares vacíos rellenados con B. V. Tīrtha,
  *Sri Chaitanya: His Associates* (28 datos), 7 correcciones donde el libro dice otra cosa (Gopāla Bhaṭṭa,
  Gadādhara 1535, Lokanātha, Kāśīśvara, Abhirāma nº 6, Devānanda nº 203, Jayadeva) y en las notas la
  identidad en Kṛṣṇa-līlā según la *Gaura-gaṇoddeśa-dīpikā* (con nº de verso). Whisper confía en ambos
  libros. No se tocaron homónimos dudosos. Sin publicar aún (código): mapa con fondo y zoom
  (`mapData.ts`, Natural Earth), Paramparā primero en búsqueda y filtro, «Otros vaiṣṇavas» plegado al
  abrir, sello «Guru Paramparā» en la ficha y punto naranja en resultados.

- **02-11-2026 — v0.9.0**: Panorama (Estado, Mapa, Ramas, Año vaiṣṇava, Obras) y «Coincidieron en vida».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.9.0

- **02-11-2026 — v0.8.5**: volver a Revisar sin perder la comprobación; «Escribirlo también en …» por línea.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.8.5

- **02-11-2026 — v0.8.4**: los nombres largos ya no se salen de las tarjetas de la ficha.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.8.4

- **02-11-2026 — v0.8.3**: guru por tipo y discípulos agrupados en la ficha; Ajustes siempre a la vista.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.8.3

- **02-11-2026 — v0.8.2**: filtro de Personas con el nombre primero; nombres que solo cambian en el título.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.8.2
- **02-11-2026 — datos, árbol** (antes de «Pasar la Guru Paramparā a las fichas», que Whisper pegó para
  revisar): Mādhavendra Purī ← Lakṣmīpati Tīrtha **dīkṣā** y fuera el enlace absurdo a Vṛndāvana dāsa
  Ṭhākura; Mahāprabhu ← Keśava Bhāratī **sannyāsa**; Prabhupāda ← Bhaktisiddhānta **dīkṣā**, ← Keśava
  Mahārāja **sannyāsa**; Bhakti Sāraṅga Gosvāmī bajo **Bhaktisiddhānta** (estaba bajo Śrīdhara M.).
  Copia previa: «antes de corregir el arbol 2026-11-02». Pendiente de Whisper antes de pulsar el botón:
  fichas repetidas en el árbol (Nityānanda 1047/1851, Śrīdhara 1227/1802, Kṛṣṇadāsa Kavirāja 759/1836),
  guru de Nityānanda (¿Mādhavendra o Lakṣmīpati?), Ramahari ← Jagannātha dās Bābājī, Gaura dāsa bābājī
  (Nandagrāma) ← Sanātana, y asociados de Mahāprabhu puestos como dīkṣā.
  Después (Whisper): repetidas ya unidas; Nityānanda (1851) sigue bajo Mādhavendra y tiene además
  Lakṣmīpati Tīrtha como «otro guru» (dīkṣā, según el Bhakti-ratnākara) con una nota que explica las dos
  versiones; los 15 «dīkṣā» de Mahāprabhu (Anupama, Dāmodara Paṇḍit, Prabodhānanda…) pasan a **asociado**.
  Ramahari ← Jagannātha dās Bābājī y Gaura dāsa bābājī (Nandagrāma) ← Sanātana: etiqueta **«Por
  verificar»** y una nota (el árbol sin cambiar), hasta tener la fuente (decisión de Whisper).
  Copia previa: «antes de asociados y Nityananda 2026-11-02».

- **02-11-2026 — datos, «Comprobar los datos» (540 avisos)**, decisiones de Whisper: Śrīnivāsa Ācārya (1466,
  de Gopāla Bhaṭṭa) ≠ Śrīnivāsa Ācārya Ṭhākura (1465, de Caitanya) — ojo: sus notas parecen del mismo
  Śrīnivāsa, se lo dije —; Vīrabhadra 1701/1702/1703 y Vṛndāvana dāsa 1740/1746 distintos. Otros nombres:
  Bhaktisiddhānta (124) + «Bhaktisiddhānta Sarasvatī Ṭhākura», «Śrīla Bhaktisiddhānta Sarasvatī Mahārāja»;
  Advaita (15) + «Śrī Advaita Prabhu»; Mahāprabhu (164) + «Caitanya». Fichas nuevas: «Śrīla Bhagavat dāsa
  Bābājī», «Rasikānanda Dāsa». Unidas (con deshacer): «Bābājī Mahārāja: Two Beyond Duality:» → Gaura Kiśora
  (1819); «The Qualification for Seeing God» → Bhakti Dayita Mādhava (1794); «He translated Līlāmṛta-rāsa-pūra.»
  → Rasikānanda Prabhu (1908). Jagannātha dās Bābājī ← Baladeva: vāṇī. Quedan 559 avisos: ~80 por los dos
  Śrīnivāsa (nombre ambiguo; idea: que `check.rs` prefiera el nombre exacto), «Rādhikāvilāsa Ṭhākura» sin
  ficha, y ~475 que arregla «Pasar la Guru Paramparā a las fichas» (Whisper: «lo hacemos después»).
  Copia previa: «antes de revisar los datos 2026-11-02».

- **02-11-2026 — v0.8.1**: deshacer la unión de fichas; «Vaiṣṇava-maṇḍala» (un solo grupo por nombre).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.8.1

- **02-11-2026 — datos**: Whisper unió por error en «Nārāyaṇa» (1005) a Nārāyaṇa Dāsa Kavirāja, Nārāyaṇa
  Dāsa Ṭhākura y Nārāyaṇa Paṇḍit. Deshecho a mano (no hay botón): 1005 a su versión anterior a la unión;
  las 3 fichas creadas de nuevo (ids 1917–1919) con sus datos de la copia + el paso a Notas, y sus textos
  de la Papelera reasignados. Copia previa: «antes de deshacer la union de Narayana 2026-11-02».
  Idea: un «Deshacer la unión» de verdad (guardar la ficha borrada en `history` antes de unir).

- **02-11-2026 — v0.8.0**: tarjetas en el texto de la ficha (varias personas del mismo nombre / partes
  unidas, todas a la vista, «Leer todo» en el sitio).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.8.0

- **02-11-2026 — v0.7.9**: la búsqueda principal encuentra también las fichas por sus notas y datos.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.9

- **02-11-2026 — datos (no programa)**: fechas de 20 fichas según la lista de Whisper (convenciones del
  Gauḍīya Maṭha: Mahāprabhu 1533, Jīva 1533–1618), con `update_person` en su app (cada ficha guarda su
  versión anterior). Copia previa en Documentos › … › Copias de seguridad › «antes de las fechas 2026-11-02».
  Sin año de aparición fiable: Uddhāraṇa Datta, Govardhana Dāsa, Rāmahari, Saranga Gosvāmī.

- **02-11-2026 — v0.7.8**: barra fija y «Arriba» en el texto de la ficha, sin títulos repetidos;
  Homónimos siempre a la vista; deshacer «No son la misma persona».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.8

- **02-11-2026 — v0.7.7**: carpeta «Homónimos»; rojo de las repetidas en el árbol dibujado; título
  del trozo movido = su primera línea.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.7

- **02-11-2026 — v0.7.6**: botón «Unir sus textos en uno solo» a la vista; X en cada ficha parecida.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.6
- **02-11-2026 — v0.7.5**: mover un trozo de texto a otra ficha; «No son la misma persona».
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.5
- **02-11-2026 — v0.7.4**: árbol hondo legible; tipos vāṇī / sannyāsa / veśa; árbol → fichas;
  repetidas en rojo; colorear la línea; otros gurus fuera del árbol; comprobar los datos; enlaces web.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.4
- **01-11-2026 — v0.7.3**: marcas de colores; vistas Todo / Línea de dīkṣā / Línea de śikṣā.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.3
- **01-11-2026 — v0.7.2**: acercar / alejar y mover el árbol dibujado.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.2
- **01-11-2026 — v0.7.1**: orden de los árboles (hojas primero) y ficha en tres columnas.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.1
- **01-11-2026 — v0.7.0** (DATA_VERSION 6): varios gurus en el árbol (`person_links`), deslizador
  Dīkṣā ↔ Śikṣā en el árbol dibujado. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.7.0
- **01-11-2026 — v0.6.2**: etiqueta del tipo de relación siempre visible, también en el árbol dibujado.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.6.2
- **01-11-2026 — v0.6.1**: modelo de IA elegible (por defecto qwen3.5:4b); nombres sin frase de
  prueba aceptados si están en el texto. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.6.1
- **01-11-2026 — v0.6.0**: estilo «Windows 11» (por defecto) con barra de la izquierda, página del
  calendario y Ajustes a pantalla completa.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.6.0
- **01-11-2026 — v0.5.2** (DATA_VERSION 5): tipo de relación en el árbol (dīkṣā / śikṣā / asociado);
  arrastrar bajo otro guru escribe guru y discípulo en las dos fichas; sucesos del Digdarśanī en la
  línea de tiempo y como propuestas de fecha en Rellenar fichas.
- **01-11-2026 — v0.5.1**: líneas guru → discípulos en el árbol; Guru y Discípulos con la lista de
  fichas al editar (y la ficha se coloca sola en el árbol); panel «Con IA local» en Rellenar fichas
  (qwen2.5:7b; aún sin lanzar sobre la biblioteca real). Primera versión para probar la
  actualización automática desde la 0.5.0.
- **31-10-2026 — v0.5.0**: actualizar desde la app (updater firmado + `latest.json`); carpeta a la
  papelera; buscar en el árbol y «Mostrar en el árbol»; «Paramparā…» (poner como discípulo de…);
  colección como lista al editar; vaciar versiones anteriores; Ajustes › Rellenar fichas (calendario,
  discípulos); barra de apartados en la ficha; **arreglo de todas las confirmaciones** (`ask()`).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.5.0

- **31-10-2026 — v0.4.2**: «Un texto por ficha» (unir los textos de cada ficha en uno, con índice por
  fuente). Goswami Grantha no se toca. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.4.2

- **31-10-2026 — v0.4.1**: importar «solo el texto» (nota Markdown limpia, sin PDF ni portada);
  Ajustes › Copias de seguridad › «Ocupar menos espacio» (portadas pequeñas, PDF a Markdown, quitar
  los PDF originales); colecciones sin fichas (Bhajans…) también en la pestaña Personas. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.4.1

- **31-10-2026 — v0.4.0**: buscar y reemplazar en toda la biblioteca; diacríticos sánscritos;
  búsqueda por significado con EmbeddingGemma (Ollama). Probado con una copia (`BIO_DB`).
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.4.0

- **26-10-2026 — v0.3.1**: la app pasa a llamarse **Gaudiya Vaisnavas DB** (antes Bio-Data): ventana,
  instalador, programa (`gaudiya-vaisnavas-db`), repositorio de GitHub (renombrado; los enlaces
  antiguos redirigen). El identificador `com.whispers.biodata` **no cambia**: así la base de datos y
  los ajustes siguen en el mismo sitio. Las copias automáticas pasan a Documentos.
  Motivo: al instalar la 0.3.0 se desinstaló la 0.2.1 con «borrar los datos de la aplicación»; la
  carpeta `%APPDATA%\com.whispers.biodata` quedó vacía y la app reimportó todo desde cero (sin las
  fichas rellenadas). Se recuperó con la copia de prueba de esa mañana; lo reimportado quedó en
  `copias\antes de recuperar 2026-10-26`. **Al desinstalar, no marcar «borrar los datos».**
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.3.1

- **26-10-2026 — v0.3.0**: copias automáticas y restaurar; versiones anteriores;
  calendario vaiṣṇava (calculado + importado de .ics); etiquetas; galería; guru/discípulos enlazados;
  Revisar (repetidas, títulos, vacíos); línea de tiempo; árbol dibujado; filtros Paramparā y tipo;
  exportar a Markdown; aviso de versión nueva. DATA_VERSION 4 (solo tablas nuevas, vacías).
  Probado con una copia de la base de datos (`BIO_DB`); 22 pruebas automáticas. GIF de novedades en
  `docs/novedades-0.3.0.gif` (capturas por CDP + gifenc). Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.3.0

- **26-10-2026**: rellenadas a mano (Claude leyó sus textos) las 33 fichas de la Guru Paramparā:
  aparición, desaparición, lugar, guru, discípulos, obras, otros nombres y notas (padres, identidad
  en Kṛṣṇa-līlā…). Solo campos vacíos. Copia previa: `biodata antes de rellenar fichas.db`.

- **26-10-2026 — v0.2.1**: arreglo: en una instalación nueva la Guru Paramparā salía vacía
  (se rellenaba antes de la importación inicial, cuando aún no había fichas).

- **26-10-2026 — v0.2.0**: estilo de la app «VS Code» (por defecto; el anterior sigue en Ajustes).
  Personas en «Guru Paramparā» (árbol, arrastrar y soltar) y «Otros vaiṣṇavas».
  DATA_VERSION 3 (tabla `person_tree`). Copia previa: `biodata antes de parampara.db`.
  La v0.1.0 ya no abre esta base de datos (formato 3): instalar la 0.2.0.
  Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.2.0

- **25-10-2026 — v0.1.0**: primera versión publicada. Revisión completa de la interfaz;
  estilo «Editor»; texto único dentro de la ficha; atrás/adelante; imagen de ficha
  (DATA_VERSION 2); limpieza de callouts de Obsidian; nombres como enlaces; arreglos de ventana
  estrecha, pestañas y filtro. Release: https://github.com/yogeshdasa-droid/Gaudiya-Vaisnavas-DB/releases/tag/v0.1.0

---

## B. Novedades de cada versión, en detalle

### Novedades de la 0.20.34 (23-12-2026) — repaso general de velocidad y seguridad
Medido con una copia de la base de datos real, en este PC:

| | Antes | Ahora |
|---|---|---|
| Buscar «krsna» / «of the» | 530 / 1.044 ms | 170 / 510 ms |
| Abrir una ficha durante una búsqueda | 530 ms | 5 ms |
| 20 fotos durante una búsqueda | 1.264 ms | 74 ms |
| Diez cosas a la vez (al arrancar) | 1.075 ms | 366 ms |
| Cronologías de la línea de tiempo | 5,4 s | 0,5 s |
| Índice de significado: archivo / memoria | 1.595 MB / 1,2 GB | 321 MB / 0,3 GB |

- **Leer no espera** (`readers.rs`): antes todo pasaba por una sola conexión.
- **Copias, nunca más de 3 en total** (`backup.rs`): se comprueba la nueva, y entonces se borran las que sobran. Si la nueva
  es de repente menos de la mitad que otra anterior, la grande se queda (por si se han perdido datos, como el 26-10-2026).
  Restaurar ya no puede dejar la app sin base de datos si se va la luz a medias (`backup::mend`).
- **Significado** (`semantic.rs`): un byte por número en vez de cuatro (mismos resultados, diferencia < 0,001), se convierte
  solo la primera vez (unos 20 s), suelta la memoria a los 10 min y no relee la biblioteca si nada ha cambiado.
- **Cronologías** (`chronicle.rs`): solo se leen enteros los textos que pueden serlo. **PDF de Calibre**: se recuerda dónde está.
- **Lector** (`Reader.tsx`): abre el texto sin esperar a buscar su PDF; al ir de un sitio a otro ya no puede llegar tarde lo anterior.
- **Arreglos**: los números de ficha y de texto no se reutilizan; deshacer una unión recupera también notas, grupos y
  carpeta; la carpeta de la Library se borra con su ficha; las fotos enormes se guardan reducidas, y «Ocupar menos espacio»
  reduce las que ya había y ahora sí devuelve el sitio al disco.

### Novedades de la 0.20.33 (22-12-2026) — sin cambios de código
- Misma app que la 0.20.32 (versión pedida por Whisper para publicar el trabajo del día). **Datos:** 8 fichas nuevas de discípulos de Bhaktisiddhānta Sarasvatī (#2453–#2460: Kusuma Śramaṇa, Vikāsa Hṛṣīkeśa, Bhūdeva Śrautī, Viveka Bhāratī, Gabhastinemi, Narahari Sevā-vigraha, Sundara-gopāla, Vijñāna Āśrama) con Texto principal #7037–#7044, líneas śikṣā/sannyāsa y enlaces en 9 textos — `scripts/datos/calibre/fichas-discipulos-3.mjs`.

### Novedades de la 0.20.32 (22-12-2026) — letra capital del lector Kindle
- **Letra capital** (lector Kindle): solo cuando el primer párrafo empieza por una letra; si empieza por «(», comillas, raya o cifra no se pone (`SectionView` marca el párrafo con `no-cap`; styles.css `…p:first-of-type:not(.no-cap)::first-letter`).
- **Datos (sin código):** libros de Calibre «con forma» (títulos, versos `::: verse`, recuadros, párrafos enteros, notas) — scripts `scripts/datos/ocr/pdfjs/` (`convertir-todos.cmd` fase A → `O:\CHECK PDFS\estructura`, `cargar-todos.mjs` fase B).
- **22-12-2026:** fase A terminada (673 listos, 316 se quedan como están —escaneados o letras con arreglos especiales—, 60 fuera); fase B: **673 cargados, 0 errores** (copia «antes de libros con forma 2 2026-12-22»). Los textos con faltas del propio PDF (p. ej. #6819) las siguen teniendo: solo cambia la forma.

### Pendientes tras la 0.20.31 (09-12-2026)
- Conversión WMV → MP4 relanzada con `--aceptar-fallidos` (los 21 se quedan con su MP4 algo más corto); al acabar, `node scripts/datos/videos/borrar-wmv.mjs --borrar` para los WMV que queden (ya se borraron 955, 110,8 GB). La app no tenía claves de vídeos en `audio_texts`/`audio_lists`: no hubo nada que migrar.
- Fichas nuevas de Calibre por completar; OCR con diacríticos; voice-isolator.

### Novedades de la 0.20.31 (09-12-2026) — arreglos de la Library, MP4 y libros «solo PDF»
- **Library de una ficha**: abrir un PDF de su carpeta rompía la vista (React #300: dos `useState` de las portadas iban después de `if (shown) return`); y `textOf` (PDF de la carpeta ↔ texto de la app) comparaba mal los títulos porque sus expresiones habían perdido las barras invertidas (`/s+/`, `` convertido en retroceso).
- **Duración de los MP4/M4A** (`duration.rs`, caja «mvhd» dentro de «moov»; `audio_durations` los incluye). Prueba `mp4_length`; `videos_mp4` (ignorada) lee 959/960 de la carpeta real.
- **Lector**: un libro de Calibre cuyo PDF está en el PC (`doc_source_pdf`) con la etiqueta «original» abre directamente en el PDF; «Abrir siempre como original» también para ellos.
- Datos (sin código): 106 libros de «rotos» (#6815–#6920; 71 descifrados con `calibre/rotos-preparar.mjs` + `narayana/decodifica.mjs`, 35 «solo PDF» con `cargar.mjs --solo-pdf=`, 35 repetidos fuera con `--saltar=`); «S = ś» en 8 libros (`calibre/s-sha.mjs`). 65 pruebas.

### Pendientes tras la 0.20.30 (07-12-2026)
- La «Whisper Library» de Calibre está ya en `O:\Gaudiya Vaisnavas DB\Biblioteca\Whisper Library` (copiada el 07-12; la de E: se queda como copia de seguridad hasta que Whisper diga). Calibre ya la usa.
- **PDF repetidos** (`scripts/datos/calibre/repetidos.mjs`, informe `repetidos.md`/`.json`, solo lectura): 428 de los 432 libros de las carpetas de autor de la Biblioteca (Nārāyaṇa 249, Gour Govinda 98, Śrīdhara 46, Prabhupāda 18, Jīva 15, Rāmānuja 1) son idénticos (SHA-1) a uno de Calibre: 15 GB. Esas carpetas son las Library de 7 fichas (meta `folder:<id>`) y tienen también charlas, mp3, vídeos. Propuesto a Whisper: cambiar cada copia por un **enlace duro** (hard link, mismo disco O:) al archivo de Calibre — nada se rompe, se ahorran 15 GB. Sin hacer: esperar su respuesta.

### Novedades de la 0.20.30 (07-12-2026) — la carpeta de Calibre en Ajustes
- La ruta de la Whisper Library ya no es fija: meta `calibre_library` (por defecto `library::CALIBRE_DEFAULT` = O:\…\Biblioteca\Whisper Library), `library::calibre_library(conn)`, `source_pdf(calibre, source)`; comandos `get_calibre_library` / `set_calibre_library(path|null)` (solo carpetas con metadata.db). Tarjeta «Biblioteca de Calibre» en Ajustes › Base de datos (`CalibreCard` en Settings.tsx): ruta, «Cambiar carpeta…», «Abrir la carpeta», «Volver a la de siempre». La de Nārāyaṇa (`narayana:<id>`) sigue fija (`NARAYANA_BOOKS`). 64 pruebas.

### Pendientes tras la 0.20.29 (07-12-2026)
- Conversión WMV → MP4 parada en 971/1060 (Whisper: no relanzar aún); los 21 fallidos se aceptan; los 6 no WMV ya en MP4.

### Novedades de la 0.20.29 (07-12-2026) — el ojo (Kindle ⇄ PDF) y «¿Dónde está este libro?»
- **Ojo** en el lector (sustituye a «Texto | Original»): pasa del texto al PDF y vuelta. Vale también para los libros cuyo PDF NO está en la BD: `library::source_pdf(source)` busca la carpeta de Calibre «… (<id>)» de `calibre:<id>` (autor/libro) o `narayana:<id>` (`CALIBRE_ROOTS`), o la ruta .pdf del origen (Anthology); se sirve por `bio://…/src/<docId>` (con rangos, `library::respond`); comando `doc_source_pdf`. El PDF se abre en la página del trozo que se lee («pp. 19–24» → `#page=19`).
- **«¿Dónde está este libro?»** (icono LibraryBig): su carpeta en la app, «Abrir la Library de …» (`libraryOf` desde `booksByPerson`), «Mostrar en el árbol» (`revealIn("doc")`), y la ruta en el PC con «Mostrar en su carpeta» (comando `reveal_file`, `explorer /select`).
- Scripts: `scripts/datos/calibre/comparar.mjs` (Calibre ↔ app, lista `faltan.md`), `scripts/datos/videos/convertir-otros.mjs` (.asf/.avi/.3gp → MP4). 64 pruebas.

### Pendientes tras la 0.20.28 (23-11-2026)

### Pendientes tras la 0.20.28 (23-11-2026)
- Conversión WMV → MP4 en segundo plano (`scripts/datos/videos/convertir.mjs`, ~25 vídeos/hora): al acabar, migrar las claves de `audio_texts`/`audio_lists` a .mp4, reproducir MP4 en «Vídeos» y proponer borrar los WMV.
- 141 PDF con letras rotas (`O:\CHECK PDFS\rotos`) a decodificar si Whisper los quiere; variante Harvard-Kyoto «S=ś» (~8 textos); fichas nuevas de Calibre por completar; mejorar el OCR con diacríticos.
- Lección: `set_section_text` guarda una copia del documento entero por llamada (usar `put_book` por documento); en PowerShell, `-LiteralPath` con nombres que llevan «[n]».

### Novedades de la 0.20.28 (23-11-2026) — Library de las fichas con los libros de la app
- **Library en toda ficha con libros** (`booksByPerson` en App.tsx: textos de `Libros/<nombre de la ficha>`; Nārāyaṇa Mahārāja → #1809): tarjetas con portada que abren el texto en el lector Kindle; en las fichas con carpeta del PC, sus PDF que ya son texto de la app (mismo título plegado, `textOf` en PersonLibrary.tsx) abren el texto (Ctrl/Mayús+clic = PDF). Los libros de la app que la carpeta no tiene salen en «Libros en la app (texto)».
- **Portada genérica** (`.lib-cover-ph`: icono de libro + título) para los libros sin portada, y **comando `set_doc_cover(doc_id, path)`** (store.rs; reduce con `small_cover`) con un botón en la tarjeta («Poner o cambiar la portada…») para subir la buena algún día.
- Datos (sin código): 820 libros de Calibre + 40 escaneados con OCR de Windows (`scripts/datos/ocr/`, `calibre/cargar.mjs --ocr=`), 17 fichas nuevas, 31 portadas (`calibre/portadas.mjs`), versos de SB 10–12 limpios, codificación Harvard-Kyoto (`calibre/hk.mjs`), Maps & Diagrams como JPG en la Biblioteca.

### Novedades de la 0.20.27 (23-11-2026) — lector «Kindle» y versos limpios
- **Estilo de lectura «Kindle»** (cuarto en Ajustes; **por defecto**, con migración única `bio.kindleDefault`): `.kindle-device` (marco de e-reader) alrededor de `.reader-scroll`, pantalla que sigue el tema (papel claro / negro), texto justificado, cabecera con ornamento, capitular y el título del libro grabado abajo (`.kindle-brand`). El lápiz y el menú «…» siguen arriba. `Reader.tsx`, `styles.css` (final), `kindleStyle` en i18n.
- **Leer un libro pliega el árbol y la lista de resultados** (vuelven al salir; no si el árbol está fijado): efecto en `App.tsx` (`docHid`).
- **Versos de vedabase.io con basura** (pie de la web + JavaScript de Next.js dentro de la traducción, 1.803 versos): `scripts/datos/versos/limpia-basura.mjs` (reemplaza cada documento entero con `put_book`; NO usar `set_section_text` en bucle: cada llamada guarda una copia de todo el documento en `history` y reescribe sus 600 secciones) y `cargar.mjs` ya recorta ese pie. BD vaciada (VACUUM): 2.103 → 1.741 MB.

### Novedades de la 0.20.26 (23-11-2026) — Balaram con pocas marcas
- `is_balaram` (extract.rs): el umbral baja de 1 marca por cada 400 letras a 1 por cada 2.500 (libros en inglés con pocas ä/ç, p. ej. `Art of Sadhana`, 740 «ä» en 455.000 letras). Casos más escasos (≈ 3 en 70.000, `Drops of Nectar 2`) → casilla «convertir de todos modos» del Convertor. 64 pruebas.
- **Biblioteca de Calibre** (solo scripts, `scripts/datos/calibre/`): `analiza.mjs` (informe, solo lectura), `autores.json` (autor de Calibre → ficha / nueva / carpeta temática), `cargar.mjs --db= [puerto] [--dry] [--autor=] [--limit=]` (libros a «Libros/<Autor>», origen `calibre:<id>`, fichas nuevas con `new_person`). Probado en copia: 820 libros, 141 con letras rotas (sobre todo ISKCON Media Vedic Library), 144 escaneados.

### Novedades de la 0.20.25 (22-11-2026) — Convertor PDF y libros con tipografías propias
- **Convertor PDF** (`finish_text` en main.rs; `convert_pdf(path, applyBalaram, force)`): quita siempre los guiones blandos (U+00AD) y,
  si no detecta Balaram, ofrece la casilla «Es Balaram: convertir de todos modos» (`convertorForce`). 64 pruebas.
- **Decodificador de tipografías propias** (`scripts/datos/narayana/`, solo scripts, nada en la app): un PDF con tipografía propia sale
  de pdftotext como símbolos sueltos («K¨§ÃaÕs» = «Kṛṣṇa’s»). `rotos.mjs` (mide cada PDF con `convert_pdf` de la app),
  `crudo.mjs` (pdftotext UTF-8 de los rotos), `vocab.mjs` (vocabulario de trozos con diacríticos desde la BD, solo lectura),
  `decodifica.mjs` (aprende el mapa símbolo→letra por VOTACIÓN contra el vocabulario, 5 rondas; puntuación por patrón —apóstrofo antes
  de s/t/d…, comillas en los bordes—; mayúsculas por contexto; en libros ingleses todo símbolo no ASCII es candidato),
  `cargar.mjs --decodificados=<carpeta> --ids=…` (importa el texto decodificado con `put_book`). Criterio de importación: ≤ 2,7
  símbolos sin resolver por mil letras y ≥ 84 % de trozos en el vocabulario. 21 de los 42 libros importados (#5934–#5954); los
  21 restantes (bengalí/devanāgarī mezclados, muchas tipografías) se dejaron. Control independiente: los .md SIN diacríticos de
  `E:\Gaudiya\Data Bases\Fetcher\Books\Gurudeva Books` (92–99 % de coincidencia en los ingleses).
- Idea abierta: llevar la votación al Convertor en Rust para que lea tipografías propias solo.

### Novedades de la 0.20.24 (22-11-2026) — el índice de versos se mantiene al día
- `verse_index::status` devuelve `{verses, stale, age_hours}`: la firma de la biblioteca (nº de textos, tamaño, última modificación)
  se guarda al construir (meta `verse_index_sig`, `verse_index_at`). `Verses.tsx`: sin índice → lo construye; caducado hace ≥ 24 h →
  lo rehace solo; caducado hace menos → aviso con «Ponerlo al día». Nota: `set_section_text` no toca `docs.modified`.
- Filtro de listas de términos (≥ 5 trozos con coma, 80 % de 1–2 palabras); las canciones con comas se quedan.
- 63 pruebas (`verse_index`: 6).

### Novedades de la 0.20.23 (22-11-2026) — «Versos» como buscador de versos de TODA la biblioteca
- **Índice de versos** (`verse_index.rs`, DERIVADO: tablas `verse_index` y `verse_index_places`, se borran y se rehacen; meta
  `verse_index`; sin DATA_VERSION). Semillas = los versos de la colección «Versos» (con su referencia); el resto se detecta en
  el texto corrido (tramos de ≥ 8 palabras sánscritas, ≥ la mitad con diacríticos; fuera índices con puntos, sinónimos palabra a
  palabra, listas; se recortan rótulos «dāsa:» y citas «(Gītā…»). Las escrituras del mismo verso se agrupan por ventanas de 36
  letras plegadas compartidas (los refranes en > 40 escrituras no unen). Se queda la mejor escritura (la de Vedabase si hay).
  Comandos: `build_verse_index` (≈ 20 s), `verse_index_status`, `search_verse_index`. En la copia de pruebas: 30.958 versos,
  4.619 en ≥ 2 textos. Prototipo y análisis: `scripts/datos/versos/indice-prueba.mjs`.
- **Pantalla** (`Verses.tsx`): al buscar por palabras, una tarjeta por verso (centrado) con «Sale en N textos» plegable (libro ›
  páginas, botón para abrir); los de Vedabase salen con su referencia («BG 18.66»). Se construye solo la primera vez; «Volver a
  hacerlo» lo rehace. Debajo, «También en la biblioteca» (búsqueda de frase exacta y de palabras en todos los textos).
- **Paso 4B** (`scripts/datos/versos/paso4b-analiza.mjs` / `paso4b-aplica.mjs`): en las charlas, los versos sin diacríticos que sean
  COMPLETOS una entrada del índice pasan a `::: verse` con la mejor escritura (conservando líneas; media cita no se toca).
  Probado en copia (79 secciones, 90 versos; 2.ª pasada = 0). Para aplicarlo a la BD real: tener la 0.20.23, construir el
  índice, copia de seguridad, app instalada con puerto de depuración, `--dry` y luego sin `--dry`.
- Pendiente: mantener el índice al día solo (hoy a mano), recortar listas de comienzos de verso mezcladas.

### Novedades de la 0.20.22 (22-11-2026) — paso 4 de los versos: las charlas con sus versos bien escritos
- Rust: **`set_section_text(docId, ordinal, text)`** (`store::set_section_text`): cambia el texto de UNA sección tal cual, sin
  volver a partirlo por sus títulos y guardando la versión anterior. `save_section` (el del editor) SÍ lo parte de nuevo
  por sus «#»: usarlo desde un script cambia el número de secciones (en la prueba, 49 textos pasaron de 1 a 4, de 26 a 30…)
  y desplaza las siguientes. `put_book` por origen tampoco sirve para las charlas sueltas (origen vacío o repetido).
- Scripts (`scripts/datos/versos/`): `paso4-analiza.mjs <biodata.db>` (solo lectura: cuenta y enseña muestras) y
  `paso4-aplica.mjs <puerto> <biodata.db>` (escribe por la app; `--dry`, `--solo=`, `--limit=`; idempotente). Reconoce el
  verso por su TEXTO sin acentos (solo a–z) contra los 25.800 de «Versos», sea cual sea el formato (`> `, cursiva, línea
  suelta, varias líneas) y lo cambia por el bloque `::: verse REF … :::` SOLO si es el verso entero y la línea no lleva ya
  diacríticos. Lo que cita solo un trozo, o difiere en alguna letra, no se toca. Probado en copia: 565 secciones, 244 textos,
  1.381 versos; ni metadatos, ni nº de secciones, ni encabezados cambian.
- Ojo: `read-only` + escribir a la vez da a veces «database is locked»: el script reintenta.

### Novedades de la 0.20.21 (22-11-2026) — «Convertor PDF» (Ajustes › Herramientas)
- **Convertor PDF** (`Convertor.tsx`, `ConvertorPane`): arrastra un PDF (o «elegir») → texto con **IAST correcto** si la
  fuente es Balaram (la misma tabla `balaram_to_iast` de `extract.rs`), vista previa, y dos salidas: **«Añadir a la
  biblioteca»** (`put_book`: todo en una sección o una por página; colección a elegir, por defecto «Libros»; el mismo PDF
  — origen `pdf:<ruta>` — se reemplaza a sí mismo) y **«Exportar .txt»** (`write_text_file`).
- Rust (`main.rs`): `convert_pdf(path, apply_balaram)` → `{ text, pages, is_balaram }` (páginas separadas por `\f`).
  Usa **pdftotext** si está en el PC (Git for Windows lo trae en `C:\Program Files\Git\ucrt64\bin`, también MSYS2/Xpdf): con
  fuente Balaram saca bytes Latin-1 sin tocar; con un PDF normal, UTF-8 (`-enc UTF-8`). **Sin pdftotext** cae al lector
  de la biblioteca (`extract::pdf_pages`, pdf-extract), así que funciona en cualquier PC. `extract::is_balaram` ahora es `pub`.
- El arrastre de la ventana (`onDragDropEvent` de `App.tsx`, que abre «Importar») se aparta mientras el convertor está
  abierto (`convertorState.active`), para que un PDF soltado ahí no abra también el diálogo de importar.
- v0.20.20 (misma función) salió con tres fallos que corrige la 0.20.21: `pdftotext` solo se buscaba en rutas de MSYS2,
  el arrastre abría además «Importar», y un PDF sin Balaram se decodificaba como Latin-1.
- Datos (22-11-2026): los libros de `Biblioteca\Sri Srimad Bhaktivedanta Narayana\Books` (formato Calibre) con
  `scripts/datos/narayana/cargar.mjs` (usa `convert_pdf`; título y portada del `.opf`; secciones de 6 páginas; origen
  `narayana:<id Calibre>`, así que repetirlo no duplica). **120 libros** en «Libros/Nārāyaṇa Mahārāja» (101) y
  «Libros/Nārāyaṇa Mahārāja · español» (19), solo texto y portada (los PDF no se guardan). **No entran** los ≈ 42 con
  tipografías sánscritas propias que `convert_pdf` aún no decodifica (salen «‚r”» por «Śrī»: el script los rechaza si hay
  > 0,4 % de caracteres rotos y los lista) ni el EPUB «Source of Inspiration». Los 10 mapas / folletos / escaneados sin texto
  están como PDF sueltos en la colección «Maps & Others» (import_sources con archivos sueltos: la importación de carpetas
  Calibre crearía una ficha de persona por título). La BD pasó de ≈ 950 a ≈ 1390 MB.
- Datos (fuera del repo, `O:\Whispers\versos\vedabase\`): `desde-sloka.mjs` extrae del PDF del *Śrī Ślokāmṛtam* los versos
  de BRS, Śikṣāṣṭaka, Manaḥ-śikṣā, Padyāvalī, HBV y Vilāpa (IAST por Balaram) a `datos\sloka\*.json`; `cargar-sloka.mjs`
  los carga en «Versos» con `put_book` (**`dir` = «Versos/<libro>»**: sin el prefijo `Versos/` el libro sale como colección propia).

### Novedades de la 0.20.19 (21-11-2026) — más versos (Vedabase Original), biblioteca de Śrīla Prabhupāda
- **«Versos»**: `refKey` entiende también «Īśo 3» / «isopanisad 3» y «NOI 2» / «upadesamrta 2»; ayuda con esos
  ejemplos. Datos (sin código de la app): el programa **«Vedabase Original»** (vedabase-studio, Tauri) guarda cada libro
  como un SQLite dentro de su IndexedDB (`%LOCALAPPDATA%\com.jaganat.vedabase\…\IndexedDB\…blob\1\00\*`: cabecera
  Chromium `ff 11 02` + snappy → «SQLite format 3»; tablas `meta`, `toc`, `content` con `text` = original +
  transliteración separadas por línea en blanco y «\» al final de cada línea, `synonyms`, `translation`, `purport`,
  `blocks` = párrafos HTML; inglés y español). De ahí: Caitanya-caritāmṛta completo, SB 1–10.13 (sustituye a los RTF:
  60 referencias más), Īśopaniṣad, NOI → `O:\Whispers\versos\vedabase\desde-original.mjs` → `cargar.mjs`.
  Colección «Versos»: 16 libros, 20.302 versos. SB 10.14–12 siguen bajando de vedabase.io.
- **Biblioteca de Śrīla Prabhupāda** (#125, carpeta `Biblioteca\Srila Prabhupada` enlazada): «Lectures & Classes»
  (1.619) y «Conversations & Walks» (1.989) como .md por sección y año (`scripts/datos/prabhupada/charlas-md.mjs`).

### Novedades de la 0.20.18 (21-11-2026) — buscador de versos, diacríticos en toda la biblioteca
- **«Versos»** (`Verses.tsx`, botón en la zona Biblioteca): por referencia (`refKey`: «sb 11.3.21», «bg2.13»,
  «Cc. M 20.57») o por palabras del verso / traducción (`searchIn(q, "Versos")`, la búsqueda normal pliega los
  diacríticos). Los versos están en la colección **«Versos»** (un libro por canto / līlā / la Gītā, una sección por
  verso, encabezado «SB 4.1.1»), cargados con `scripts/datos/versos/cargar.mjs` (put_book: repetir = reemplaza).
  Fuentes en `O:Whispersersos`: SB 1–9 de los RTF/DOC de «BibliotecaSrila Prabhupada» (`sb-rtf.mjs`, Balaram
  → IAST con `rtf.mjs`; 3 y 9 pasados a RTF con Word) y `vedabase/bajar.mjs` (vedabase.io, 1 petición/10 s:
  Gītā, Caitanya-caritāmṛta, SB 10–12; tarea «Versos vedabase»).
- **Bloque de verso** en Markdown: `::: verse REF` … líneas … `:::` → centrado, en cursiva, en sus líneas, con la
  referencia (`VERSE_BLOCK` / `verseHtml` en markdown.ts; también en la vista Editor).
- **Reemplazar** (replace.rs) ya no toca: las rutas de archivos ni los destinos de enlaces (`url_spans`: `<…>`,
  `](…)`, «O:…», file:) y, con una lista de palabras, las líneas de verso sin diacríticos (`verse_spans`: cursiva o
  «> », ≥4 palabras, <10 % inglés). Con eso se pusieron los diacríticos a toda la biblioteca de Whisper (~950.000
  palabras; `scripts/datos/diacriticos/lista.mjs`).

### Novedades de la 0.20.17 (21-11-2026) — filtros de la búsqueda, Ajustes, nombres cortos
- Búsqueda: los ~30 botones «Lectures Gurudeva/AAAA» son uno, «Charlas escritas» (`groupFacets` en Results.tsx);
  elegido, sus años en una fila debajo (`togglePart`: el primer clic deja ese año, luego varios).
- Nombres de colección en pantalla (`collectionLabel` / `setCollectionLabels` en ui.tsx, puestos por App según el
  idioma): «Lectures Gurudeva/2002» → «Charlas escritas · 2002», «Anthology» → «Antología».
- Ajustes en tres bloques con título: Personal (Apariencia, Barra de botones, Calendario) · Datos (Base de datos,
  Copias, Carpetas de origen, Papelera) · Herramientas (Reemplazar, Significado) · Ayuda. Pestañas nuevas
  `bar`, `calendar`, `data` (antes todo en «General»).
- Favoritas de Inicio: `shortName` (Home.tsx) quita «Śrīla»/«Śrī» delante y «Mahārāja» detrás; la ficha y el
  globo siguen con el nombre entero.

### Novedades de la 0.20.16 (21-11-2026) — la app ordenada en 5 zonas (Whisper: «un poco all over the place»)
- **Barra en 5 zonas** con título plegable (`bio.railFolded`): Vaiṣṇavas (Fichas, Linaje, Árbol Paramparā, Vaṁśa) ·
  Dhāma (Tīrthas, Deidades) · Tiempo (Calendario, Línea de tiempo, Panorama) · Hari-kathā (Buscar en todo, Charlas
  escritas, Antología, Audios, Vídeos) · Biblioteca (Biblioteca, Marcadores); Historial oculto; botón «Inicio».
  `Rail.tsx`: `RAIL_ZONES`, `RailPlace` = zona | "hidden", guardado en localStorage `railZones` (el `railLayout` de
  la 0.20.2 se ignora); Ajustes › «Botones de la barra» por zonas. Sin menús desplegables en la barra.
- **Ficha**: Notas · Linaje · «Ver en ▾» (la lista, Árbol, Vaṁśa, viajes) · «Buscar ▾» (en sus textos, menciones) · ⋯
  (`actMenu` en PersonView.tsx).
- **Hari-kathā** (`HariKatha.tsx`): vista `katha` — tarjetas y una búsqueda en charlas escritas, Antología (texto,
  `searchIn(query, dir)` en api.ts: por carpeta, porque la colección de las charlas es «Lectures Gurudeva/<año>»),
  audios y vídeos (título/lugar/fecha, `recMatch`, caché `allRecs`); `KathaTabs` encima de Antología/Audios/Vídeos
  (`.katha-wrap`). Arreglado: «Buscar también dentro de las charlas escritas» de Audios solo veía las de la raíz.
- **Inicio**: 5 «puertas» de las zonas (`.zone-doors`, `onZone`); «Del día» antes de «Hoy, en otros años».
  **Búsqueda principal**: `AlsoIn` encima de los resultados (Tīrthas que coinciden + «Hari-kathā: N audios y M
  vídeos… verlo todo junto» → vista `katha` con esas palabras).
- Nombres: «Charlas escritas» (Written lectures), «Antología», «Árbol Paramparā».

### Novedades de la 0.20.15 (21-11-2026) — favoritas en 8 columnas, ◎ en las fichas del Bhāgavatam
- Inicio › «Mis fichas favoritas»: 8 por fila (`.fav-grid` minmax 84px, nombre 11.5px y hasta 3 líneas).
- ◎ «Mostrar en el árbol» de una ficha del Bhāgavatam abría «Otros vaiṣṇavas» (donde no está): ahora abre su grupo
  «Bhāgavata-maṇḍala» (`sb`, Sidebar.tsx, el efecto de `reveal`).
- Datos (en la BD de Whisper): tandas 21 y 22 del Bhāgavatam (`scripts/datos/sb/fichas21.mjs` sabios #2400–#2409,
  `fichas22.mjs` demonios de Vraja #2410–#2421); `vamsa-records.json` con 83 nombres. `sb/vkeys.mjs <nombre>` da
  las claves de Vaṁśa de un nombre.

### Novedades de la 0.20.14 (21-11-2026) — arrastrar para ordenar, arreglado
- Las favoritas de Inicio y los textos de la ficha no se movían al arrastrarlos: en Windows Tauri se queda el
  drag-and-drop del navegador (`onDragDropEvent`, para soltar archivos del Explorador) y el `drop` nunca llegaba.
  Ahora `components/reorder.ts` (`useReorder(grupo, onMove)`, `moveId`): con eventos de puntero (pulsar, mover 6 px,
  soltar sobre otra tarjeta → ocupa su sitio); borde de puntos en la tarjeta de destino (`.drop-here`); el clic que
  acaba un arrastre no abre la tarjeta. Usarlo para cualquier otra lista que se ordene a mano.

### Novedades de la 0.20.13 (21-11-2026) — apartado «Vídeos»
- Botón «Vídeos» (icono Film) al final de la barra: el mismo `Audios.tsx` con `kind="video"` sobre
  `Biblioteca\Srila Gurudeva Videos` (biblioteca **-1** = `VIDEOS_LIB` en api.ts; `all_folders` solo cuenta ids > 0).
  `KINDS` / `STORES` (lo recordado de cada uno); `K` / `S` = el que está en pantalla (solo se ve uno a la vez);
  `scanAudios(fresh, kind)` (Inicio y la ficha siguen con los audios). Claves de localStorage con «.video» detrás.
  Todo vídeo se abre con el programa del PC (▶ de la fila y «Ver el vídeo»): casi todos son WMV. Comparte `audio_texts` y
  `audio_lists` (las claves son nombres de archivo). `audio_durations` lee también `.asf`.
- Idioma de los vídeos: `O:\Whispers\idioma-mp3\video\` (`idioma-video.mjs`, como `idioma.mjs`; `mover-video.mjs` →
  «Por escucha\<grupo>\…» como los mp3, así la app muestra los idiomas). Corre fuera de la sesión (Programador de tareas).


### Novedades de la 0.20.12 (18-11-2026) — enlaces de la ficha sin texto pegado
- `splitNotes` (notesLinks.ts): el texto que quede detrás del bloque `<!-- links -->` (también en la línea de un
  enlace) vuelve a las notas en vez de convertirse en enlace; las líneas sueltas solo cuentan como enlace si parecen una
  dirección o una ruta. Causa: `scripts/datos/snm/aplicar.mjs` añadía el resumen al final de las notas, detrás de los
  enlaces (#1809, #398; ya arreglado en la BD de Whisper); ahora escribe antes del bloque.
- Audios: Whisper lo da por terminado (18-11-2026); la transcripción con whisper.cpp queda anulada.

### Novedades de la 0.20.11 (18-11-2026) — Audios: listas propias; audios en la ficha de cada persona
- **Listas propias** («Kārtika», «para el coche»…): meta `audio_lists` = [{id, name, items: [clave del audio = nombre
  del archivo en minúsculas]}] (comandos `audio_lists` / `set_audio_lists`, sin cambio de formato; entra en las copias).
  `audioData.ts`: `useAudioLists`, `updateLists`, `setAudioLists` (un solo sitio que guarda). Audios.tsx: caja «Mis
  listas» (FacetBox `lists`, `OwnLists`), botón ＋ en cada fila y chip en la página (`AddToList`: casillas + nombre
  de una lista nueva con Enter, `NameBox`), filtro `list` = solo esa lista en su orden (sin los botones de orden),
  ↑ ↓ × en cada fila, cabecera `ListHead` (nombre con lápiz, total, borrar con `ask`, volver). «Escuchar todos» = en
  el orden de la lista. (Sin `window.prompt`: el nombre se escribe en una casilla.)
- **Audios en la ficha** (`components/PersonAudios.tsx`): sección plegable «Audios de Śrīla Gurudeva que lo nombran»
  (tras «Coincidieron en vida»); busca solo al abrirla. Nombres = nombre + aka sin «Śrī/Śrīla/Lord…» delante ni
  «(…)». (1) En el título: comparación «suelta» (w = v, sin la -a final: Goswami = Gosvāmī, Thakur = Ṭhākura).
  (2) En la charla escrita del mismo día (Lectures Gurudeva + Anthology, frase exacta por FTS; solo nombres de 2+
  palabras si los hay — «rūpa» es también «forma»), más los audios enlazados a mano a esa charla y sin las quitadas
  con «×»; ordenados por veces, 25 + «y N más». Botón «📖 N veces» abre la charla. Respeta los ojos de idioma.
  PersonView: props nuevas `docs`, `onAudio`, `onOpenLecture`.

### Novedades de la 0.20.10 (18-11-2026) — Audios: la duración de cada audio
- `src-tauri/src/duration.rs` (sin crates nuevos): lee solo el principio de cada archivo — MP3 (cabecera Xing/Info o
  VBRI; si no, tasa constante con el tamaño sin ID3), WAV (`fmt ` byte rate y `data`; 0/0xFFFFFFFF = resto del
  archivo), WMA/WMV (ASF «file properties»: duración − preroll). Comando `audio_durations(id)` (spawn_blocking, rayon).
  Caché derivada **`biodata-duraciones.json`** junto a la BD (`{folder, files: {rel: [tamaño, mtime, segundos]}}`):
  se puede borrar; un archivo cambiado se vuelve a leer. 6.628 de 6.634 con duración (~18 s la primera vez en release),
  comprobadas al segundo con el reproductor. Prueba ignorada `duration::tests::audios_folder` con la carpeta real.
- Audios: duración en cada fila y en la página (chip), total de la lista arriba, orden «Por fecha / Más largos / Más
  cortos» (`SortBy`, localStorage `bio.audioSort`; los botones esperan a que lleguen las duraciones).

### Novedades de la 0.20.9 (18-11-2026) — Retratos con marco de loto; foto del lugar en cada audio
- Ajustes › General › **«Retratos: Marco de loto / Sencillo»** (`usePersisted("lotusPortrait", true)`): con loto, App pone
  `data-portrait="lotus"` en <html> y las variables CSS `--temple-frame` (= `templeMandalaUrl(1)`) y `--lotus-mini`
  (= `lotusMiniUrl()`, nuevo en TempleMandala.ts). Ficha: la foto redonda (47 %) en el centro del mandala del templo;
  árbol lateral: `.row-av` de 24 px con el loto pequeño detrás. Todo en CSS; «Sencillo» = como antes.
- Audios: si el lugar del audio tiene foto en Tīrthas, de fondo en la tarjeta del reproductor (degradado hacia la
  izquierda) con un botón «📍 lugar» que abre el Tīrtha. `placePhotos()` en Audios.tsx: nombre plegado del Tīrtha,
  luego sin paréntesis, luego sus otros nombres (aka); props nuevas `places` / `onPlace` de Audios. Hoy coinciden
  Vṛndāvana, Govardhana, Mathurā, Varṣāṇā (Navadvīpa, Māyāpura y Purī no tienen foto aún).

### Novedades de la 0.20.8 (18-11-2026) — «Hoy, en otros años» y el calendario de las charlas
- Inicio, tras las favoritas: **«Hoy, en otros años»** (`components/TodayYears.tsx`): la aparición/desaparición del día
  según el calendario (con foto, clic = ficha) y, por años (del más reciente), los audios y las charlas escritas
  (Lectures Gurudeva + Anthology) de este día del mes. 4 por año + «y N más»; partes/copias con el mismo título, lugar y
  AM/PM en una fila («2 partes»); ▶ sigue con los demás del día; respeta los ojos de idioma. De Audios.tsx se exportan
  `scanAudios()` (lectura de la carpeta, con la caché de la sesión), `langShown()`, `writtenByDate()`, `Written`.
- Audios: caja plegable **«Calendario de las charlas»** encima de la lista (`components/LectureGrid.tsx`, FacetBox
  `grid`, abierta por defecto): años (solo los que tienen algo) × meses, más color donde hay más audios + charlas
  escritas (raíz cuadrada del máximo), total por año. Clic en un mes = filtro `month` («2007-11») de la lista y sus
  charlas escritas debajo de la cuadrícula; clic en un año = filtro de año. Cuenta con los demás filtros puestos.

### Novedades de la 0.20.7 (18-11-2026) — Audios: ojos de idioma y partes de una charla
- Junto al título, English · Hindi · Bengali · Sanskrit · Otros con un ojo cada uno (`EYES`, `seen()`; localStorage
  `bio.audioLangs`): cerrado = esos audios fuera de la lista, la búsqueda y las cuentas. Las mezclas siguen a sus
  idiomas; «Otros» = dudosos, música/ruido, sin clasificar. La página de un audio oculto se abre igual (`everything`).
- Partes de una misma charla (`partOf()`: «P1/P2», «Part 3a», «pt01», «Tape 2», «T11A/B», «side_b2», «ISK67A/B»,
  «Stuti-1/-2»; misma carpeta de origen; ≥2 partes — 551 series, 1.145 audios): en la lista juntas y en orden con
  «parte 1 de 2»; al escuchar una, «siguiente» = la parte que sigue; en la página, «Partes de esta charla».

### Novedades de la 0.20.6 (18-11-2026) — Audios: transcripciones, favoritos, escuchados, tiempos y marcas
- Todo lo que se añade a un audio va en meta `audio_texts` (clave: nombre del archivo en minúsculas) — `doc/ord` (charla
  enlazada), `title`, `hide` (charlas del día que no son suyas: «doc» o «doc:ord»), `fav`, `heard`, `marks` [{t, note}] —
  a través de `src/audioData.ts` (un solo sitio que guarda; el reproductor marca `heard` al terminar).
- «×» en cada charla del día = «No es de este audio» (y «volver a mostrarlas»). «Escribir la transcripción»: texto nuevo
  en la colección «Transcripciones» («AAAA-MM-DD · título»), enlazado y abierto en el editor (al guardar se queda en
  Audios). «Editar el texto» en la charla mostrada.
- Estrella y ✓ en cada fila y en la página; filtros «Favoritos» / «Sin escuchar».
- Tiempos en la charla escrita («[14:10]», «(1:05:12)», «14:10 » al principio de línea) → enlace que pone el audio ahí
  (`linkTimes` + MutationObserver; `player.playAt`).
- «Marcar aquí» (con nota) en la tarjeta del audio y 📍 en la barra de abajo; «Momentos marcados» con salto, nota y quitar.

### Novedades de la 0.20.5 (18-11-2026) — Audios: listas plegables y el mandala de «con charla escrita»
- «Por idioma / año / lugar» se abren y cierran con su cabecera (`FacetBox`, localStorage `bio.audioFacets`; por defecto
  solo idioma abierto); cerrada con un filtro puesto, la cabecera lo dice («Por año · 1996»).
- Un audio con charla escrita lleva un mandala pequeño (`LotusMark`, el loto del templo en miniatura) junto al título;
  también en la casilla «Con charla escrita».

### Novedades de la 0.20.4 (18-11-2026) — Audios: título editable y fondo de la charla escrita
- Lápiz junto al título de cada audio: el título propio se guarda en meta `audio_texts` (`{title}`, con o sin charla
  enlazada; `AudioTexts` = {doc?, ord?, title?}); ↺ vuelve al sacado del nombre del archivo. Se usa en la lista, la
  barra y el buscador.
- Fondo de la charla escrita (localStorage `bio.audioBg`): «Mandala» — `TempleMandala.ts`, el loto de un suelo de templo
  (foto de Whisper) dibujado en SVG, fondo `fixed` (quieto bajo el texto), dos opacidades claro/oscuro —, «Pergamino»
  (la regla `.parchment` de Lectures) o «Sin fondo». Con fondo, el texto siempre como libro (serif, Markdown dibujado).
- Con varias charlas escritas el mismo día, primero la que comparte más palabras con el título del audio.

### Novedades de la 0.20.3 (18-11-2026) — apartado «Audios»
- Botón **«Audios»** en la barra (al final; `Rail.tsx` `audios`). `components/Audios.tsx`: los audios de Śrīla Gurudeva
  de la carpeta `…BibliotecaSrila Gurudeva mp3` (ordenada por idioma: `Por escucha<Idioma - 1 seguro…>`,
  `Ingles`, `Bengali`; ver CONTINUAR, «IDIOMA DE LOS MP3»). La carpeta es la **biblioteca nº 0** (`folder:0` en meta,
  direcciones `lib/0/…`; `library::all_folders` la deja fuera); los archivos no entran en la BD.
- `readName()` saca del nombre la fecha (AAAAMMDD, AAAAMMXX, «12May92», el año; si no, la carpeta «Year 2001»), AM/PM,
  el lugar (tabla `PLACES`: alias → nombre) y el título. Listas «Por idioma» (con seguro / bastante / poco / por el
  nombre), «Por año», «Por lugar»; buscador por palabras y, si se marca, **dentro de las charlas escritas del mismo día**
  (búsqueda normal en «Lectures Gurudeva» + Anthology → fechas).
- Página de cada audio: reproductor, «Otros audios de ese día», y la **charla escrita** debajo: la del mismo día
  (Lectures Gurudeva «AAAA-MM-DD · título», o una charla de la Anthology — `anthologyVolumes()` exportado) o una
  enlazada a mano («Añadir la charla escrita…» / «Cambiar»): meta `audio_texts` = JSON {nombre del archivo en
  minúsculas: {doc, ord}} (comandos `audio_texts`/`set_audio_texts`; sin cambio de formato).
- `src/audioPlayer.ts`: un solo reproductor para la ventana (sigue sonando al navegar; barra `AudiosBar` abajo; ±15 s,
  anterior/siguiente, velocidad; recuerda la posición de cada audio en localStorage `bio.audioPos`). No suena a la vez
  que el de la Biblioteca de una ficha. WMA/WMV: solo «Abrir con el programa del PC».

### Novedades de la 0.20.2 (17-11-2026) — botones de la barra a gusto; Anthology con versos y 926 charlas
- Ajustes › General › **«Botones de la barra»** (`RailButtons` en `Settings.tsx`): cada botón en la barra, al final,
  dentro de «Árboles» o «Dhāma», u oculto; flechas para el orden; «Como venía». `Rail.tsx`: `RAIL_DEFAULT`,
  `railLayout(saved)` (añade botones nuevos en su sitio por defecto), `railEntries(t)`; los grupos y la línea («sep»)
  son entradas más (barra / final / oculto). Se guarda en localStorage `bio.railLayout`. La Biblioteca (icono) fija al final.
- Anthology recargada (mismos libros #5658–#5734, `put_book` reemplaza): **versos** como cita `> ` línea a línea con su
  referencia (`extraer/volume.mjs`: líneas cortas muy sangradas, ≥2 seguidas, distancias según el interlineado de la
  página, sin prosa inglesa ni la capital grande; firmas de cartas línea a línea; ~3000 versos) y las charlas
  **«Unknown date, 1999»** separadas (vol. 35 +5, vol. 44 +2 → **926 charlas**). Encabezado «título · lugar · Unknown
  date, 1999»: `parseLecture` da la fecha «1999» y `formatLecDate` «1999 (sin fecha exacta)».
- Páginas descifradas de los PDF en `scripts/datos/anthology/extraer/cache/` (no van a GitHub): `all.mjs` ya tarda segundos.

### Novedades de la 0.20.1 (17-11-2026) — la barra reordenada y el panel con pétalos
- Barra (`Rail.tsx`): Calendario · Vaiṣṇavas · **Árboles ▾** (Paramparā Tree, Línea de tiempo, Linaje, Vaṁśa, Panorama)
  · **Dhāma ▾** (Tīrthas, Deidades) · Marcadores · Historial … Lectures Gurudeva · Anthology · **icono de Biblioteca**
  (solo el icono `Archive`, clase `rail-icon`, al final). `Group` acepta `label`/`icon` propios (siempre muestra
  «Árboles» / «Dhāma»; i18n `groupTrees`, `groupDhama`). Sin botón «Libros»: los libros se ven en la Biblioteca
  (`COLLECTION_OF` ya sin `books`; un `sideTab` guardado «books» pasa a «library» en App.tsx).
- Panel lateral (CSS al final de styles.css): carpetas y bibliotecas con el «pétalo» de la barra (`--petal-*`), la
  abierta en rosa lleno; números en pastilla; marcas de color del árbol como pastilla redondeada entera; «Guru
  Paramparā» (`.group-head`) en rosa.

### Novedades de la 0.20.0 (17-11-2026) — Bhakta Bandhav Anthology
- Apartado nuevo **«Anthology»** (botón al final de la barra, `components/Anthology.tsx`): los 77 volúmenes de la
  *Bhakta Bandhav Anthology* (charlas de Śrīla Gurudeva, 1996–2003), 919 charlas. Rejilla de portadas; buscar palabras
  dentro de las charlas (la búsqueda normal, limitada a la colección «Anthology»), filtrar por año, lugar y tema (en los
  títulos). Cada volumen es un libro (colección y carpeta «Anthology»), un capítulo por charla con encabezado
  «título · lugar · 6 May 1996» (lo lee `parseLecture`). Se leen sobre el pergamino; menú «…» › «Abrir el PDF» abre el
  PDF original, que se queda en su carpeta (`O:\Gaudiya Vaisnavas DB\Biblioteca\Sri Srimad Bhaktivedanta Narayana\Anthology`,
  campo `source`); en la BD solo va el texto y la portada.
- Comando nuevo `put_book` (`store::put_book`): escribe un libro entero de una vez; el mismo `source` otra vez lo
  reemplaza (no duplica).
- Datos: `scripts/datos/anthology/extraer/` (`volume.mjs` + `decode.mjs` con pdfjs-dist: lee cada PDF, guarda las
  páginas descifradas en `cache/`, encuentra las charlas por sus líneas de fecha centradas — formatos A–D en
  `volume.mjs` —; `all.mjs` hace los 77 y compara con el índice de cada libro; `cmp.mjs`/`find.mjs`/`look.mjs` para
  revisar) → `anthology/cargar.mjs <carpeta> [puerto]` (corrige letras mal leídas y quita las páginas finales de
  «Centers and Contacts»). Cuadran 612 de las 613 charlas de los índices legibles. Libros #5658–#5734; copia «antes de
  Anthology 2026-11-17». Sin fecha («Unknown date», Vol. 35) → unida a la anterior.

### Novedades de la 0.19.0 (17-11-2026) — la barra nueva
- `Rail.tsx`: el nombre «Vaiṣṇava-kośa» lleva a Inicio (ya no hay botón Inicio); `Group` = un botón que despliega varios
  y muestra el que está en uso: «Paramparā Tree ▾» (Paramparā Tree, Línea de tiempo, Linaje, Vaṁśa, Panorama) y
  «Biblioteca ▾» (Biblioteca, Libros); «Lectures Gurudeva» al final.
- Ajustes › General › «Barra de botones»: a la izquierda o **arriba** (`barTop` en App.tsx → `data-rail="top"` en `<html>`;
  CSS al final de styles.css): una fila encima de la búsqueda, menús hacia abajo; la lista de la izquierda gana espacio.
- Inicio sin los botones Paramparā Tree / Línea de tiempo / Panorama bajo el título.
- Datos: textos de las conferencias de SNM en 14 fichas (tandas 2–12; además Gaṅgā-mātā, Śrīdhara Mahārāja,
  Rāmānujācārya, Raghunātha dāsa, Narottama).


### Novedades de la 0.18.9 (17-11-2026) — Libros y Lectures Gurudeva a mano; las charlas en pergamino
- Barra izquierda (`Rail.tsx`): abajo «Libros» y «Lectures Gurudeva» en lugar de Ajustes y Ayuda (siguen arriba a la derecha).
  Cada una abre su panel (`SideTab` «books» / «lectures», `COLLECTION_OF` en `Sidebar.tsx`) con buscador; las subcarpetas plegables.
  El panel «Vaiṣṇavas» queda con Guru Paramparā, Vaiṣṇava-maṇḍala, Bhāgavata-maṇḍala y Poetas.
- Las charlas de «Lectures Gurudeva» se leen sobre un **pergamino** (`Reader.tsx` `scroll-view`, CSS `.parchment`,
  `.parchment-roll`): papel dibujado con CSS (sin imagen que estirar), bordes rasgados con máscara, rollo arriba y abajo,
  título en caligrafía.
- Datos: textos «In the lectures of Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja» en 9 fichas (`snm/fichas2–9.mjs`):
  Prabhupāda, Bhaktisiddhānta, Bhaktivinoda, Rūpa, Jīva, Nityānanda (guru: Lakṣmīpati Tīrtha primero), Advaita, Gadādhara, Śrīvāsa.


### Novedades de la 0.18.8 (17-11-2026) — las charlas de Gurudeva, una a una
- Las 1.017 charlas de Śrīla Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja ya no van en «Libros» (un libro por año) sino como textos
  sueltos en la colección **«Lectures Gurudeva/<año>»** (`snm/gurudeva.mjs`; título «AAAA-MM-DD · título»; «Daily Quotes» en la raíz).
- Lateral (`Sidebar.tsx`): una colección con subcarpetas muestra primero sus textos y luego una carpeta plegable por subcarpeta.
- Tandas 18–19 del Bhāgavatam (106 fichas en «Bhāgavata-maṇḍala»), Bhṛgu en `vamsa-records.json`.

### Novedades de la 0.18.7 (16-11-2026) — más fichas del Bhāgavatam
- Tandas 15–17 (`sb/fichas15.mjs`…`fichas17.mjs`): 92 fichas en total (#2287–#2378), entre ellas Vṛtrāsura, Hiraṇyākṣa,
  Jāmbavān y las reinas, Sītā, Hanumān, Rāvaṇa, Vibhīṣaṇa, Pūtanā, Kāliya, Kubjā, Śrutadeva, Bahulāśva. `vamsa-records.json`: 66.

### Novedades de la 0.18.6 (16-11-2026) — el Bhāgavatam completo en fichas
- Fase 4 terminada: 75 fichas #2287–#2361 en «Bhāgavata-maṇḍala» (tandas `sb/fichas1.mjs`…`fichas14.mjs`, con `sb/comun-sb.mjs`;
  citas comprobadas con `sb/chk-citas.mjs`), cada una con el texto «In the Śrīmad-Bhāgavatam — <nombre>»; además ese texto en
  #2192 Vasudeva, #2197 Nanda, #2202 Yaśodā, #2203 Rohiṇī, #975 Nārada, #1891 Vyāsadeva. `vamsa-records.json`: 63 nombres de
  Vaṁśa unidos a su ficha («Ver en Vaṁśa»). Homónimos gauḍīyas: nombre con aclaración y «no son la misma persona».
- Lateral: «Poets» al final, debajo de las colecciones (Sidebar.tsx).

### Novedades de la 0.18.5 (16-11-2026) — el «Bhāgavata-maṇḍala»
- Apartado lateral **«Bhāgavata-maṇḍala»** (etiqueta fija `BHAGAVATAM` / `isBhagavatam` en api.ts, grupo `sb` en el
  Sidebar): las fichas de quien tiene historia propia en el Śrīmad-Bhāgavatam, aparte de la Guru Paramparā.
- Botón **«Ver en Vaṁśa»** en la ficha (`vamsaKeysOf` / `showInVamsa` en Vamsa.tsx); en Vaṁśa la ficha propia sale primero.
- `src/data/vamsa-records.json`: qué ficha es qué nombre de Vaṁśa (lo escriben las tandas `sb/fichasN.mjs`, con
  `sb/comun-sb.mjs`; citas comprobadas con `sb/chk-citas.mjs`). Tandas 1–2 aplicadas: #2287–#2299 (13 fichas).

### Novedades de la 0.18.4 (16-11-2026) — la Bhagavad-gītā en «Vaṁśa»; ir al verso y volver
- Un verso abierto desde Vaṁśa salta a su encabezado y lo resalta (`openDoc(docId, ordinal, terms)`: la frase «sb 1 9 13»).
- Lector: el mismo «Volver», también abajo a la derecha, amarillo y siempre a la vista (`.reader-back-float`).
- Vaṁśa recuerda el árbol, el nombre marcado y su «Volver» mientras la app esté abierta (`memo`): al volver de un verso
  se ve el mismo nombre con sus versos.
- La Bhagavad-gītā As It Is en «Libros» (#4478; `sb/parse-bg.mjs` → bg.json, `to-md-bg.mjs`, `libros-bg.json`;
  «### BG ch.v»). `sb/match.mjs` busca también en ella (refs «BG 1.20»); Vamsa.tsx `verseOf` la lee como «canto» 0.

### Novedades de la 0.18.3 (16-11-2026) — Vaṁśa: «Volver» y «Viene de»
- Vaṁśa: botón «Volver» (pila `back`: al saltar a otro árbol por una flecha, por la búsqueda o con el desplegable;
  vuelve al nombre desde el que se saltó) y línea «Viene de: Mahāviṣṇu › Brahmā › Aṅgiras (árbol)» (`cameFrom`: los
  nombres de otros árboles cuya flecha lleva a este; cada nombre se puede pulsar).

### Novedades de la 0.18.2 (16-11-2026) — el Śrīmad-Bhāgavatam en «Vaṁśa»
- Los 12 cantos del Śrīmad-Bhāgavatam (Prabhupāda) en «Libros» (#4466–#4477), con «## Chapter N: título», resumen y
  «### SB c.ch.v» por verso (`scripts/datos/sb/`: parse.mjs, to-md.mjs; libros-sb.json).
- Vaṁśa: panel «En el Śrīmad-Bhāgavatam» con los versos que nombran a cada uno junto a un pariente del árbol
  (`src/data/vamsa-sb.json`, solo referencias, de `sb/match.mjs`; el texto se lee de «Libros»); clic → el canto.
- Vaṁśa: en rosa (con punto) los nombres que tienen ficha; en azul, con «→ árbol», los que siguen en otro árbol; leyenda.
- Libros con OCR: Vraja-rīti-cintāmaṇi (#4464) y Vraja-bhāṣā Grantha-traya (#4465), `libros-texto.mjs`.

### Novedades de la 0.18.1 (16-11-2026) — iconos «Pétalo», esposos en «Linaje», portada de los PDF sueltos
- Iconos del menú «B · Pétalo» (Whisper eligió B de tres): detrás de cada icono una hoja en forma de pétalo rosa suave,
  trazo rosa con relleno dorado; el abierto, pétalo rosa lleno (bloque al final de styles.css, variables `--petal-*`).
- Líneas de esposo/esposa: una línea de familia con la palabra «wife» / «husband» / «spouse» (`isSpouse` en api.ts; en
  la ficha de la esposa, relative = el esposo). «Linaje» y las paramparās de familia ponen a los dos en la misma fila,
  juntos, con una línea doble rosa «═» (`wedPath`, clase `.wed`); con esposos, cada uno va a la fila de su generación.
  Datos: `ganoddesa/vraja-esposos.mjs` (27 fichas nuevas #2260–#2286 y 68 líneas: parejas de Vraja y esposos de las sakhīs).
- Biblioteca de la ficha: un PDF sin «cover.jpg» en su carpeta sale como libro con su 1.ª página de portada
  (`components/PdfThumb.tsx`, pdf.js `pdfjs-dist` 4.10.38 cargado solo cuando hace falta; lee el PDF a trozos por
  «Range»; la imagen se guarda en IndexedDB «pdf-thumbs», como VideoThumb). `src/vite-env.d.ts` declara «*?url».
- Vaṁśa: las líneas del dibujo con grosor fijo en pantalla (`vector-effect: non-scaling-stroke`) y color dorado.
- Datos: las ocho sakhīs y sus padres (22 fichas #2238–#2259, `ganoddesa/vraja-sakhis.mjs`).

### Novedades de la 0.18.0 (16-11-2026) — «Vaṁśa», las genealogías de los Purāṇas
- Apartado nuevo del menú, bajo «Calendario» (`components/Vamsa.tsx`, datos `src/data/vamsa.json`: el
  puranic_genealogy.json de Whisper, Puranic Encyclopaedia de Vettam Mani, apéndice «Genealogy», págs. 901–922; 33
  árboles, ~1.200 nombres). NO son fichas: son nombres. Pestañas «Lista» (plegable) y «Dibujo» (dagre, zoom, arrastrar);
  un matrimonio es un nodo «═ esposa» con los hijos de ese matrimonio; flechas a otros árboles (códigos del libro: K,
  A6, E…); buscador en todos los árboles; panel con su línea y las «Fichas con este nombre» (solo coincidencia de
  nombre). Plan de Whisper: con el Śrīmad-Bhāgavatam, sacar quién es quién y dar ficha (con su historia) a quien la
  tenga, unida a su sitio en el árbol. `tsconfig`: `resolveJsonModule`.
- Datos: Kāśīśvara del Caitanya-bhāgavata en #699 (`cb/cb26`); #2188 Mukunda Sañjaya y #2189 Chand Kazi bajo Mahāprabhu
  como asociados.

### Novedades de la 0.17.19 (16-11-2026) — las familias de Vraja en el desplegable de «Linaje»
- Dos paramparās nuevas (grupo «family», `paramparas.ts`): «Vraja: familia de Nanda (Kṛṣṇa)» desde Devamīḍha #2190 y
  «Vraja: familia de Vṛṣabhānu (Rādhā)» desde Mahībhānu #2206. Opción nueva `parents: true`: salen también los padres
  de los que se ven (esposas, madres), una fila por encima de su hijo, y los otros hijos de esos padres (los hermanos
  de Yaśodā, de Kīrtidā) en la fila de su hijo.
- «Linaje»: después de colocar el dibujo, dos personas de la misma fila con un hijo en común (líneas de familia) se
  ponen una al lado de la otra (Parjanya y Varīyasī, Nanda y Yaśodā…).
- Datos: 23 fichas nuevas de la familia de Vraja #2215–#2237 (hermanas de Nanda, Tuṅgī y sus hijos, hermanos de Yaśodā,
  Vṛka-gopa, Jaṭilā, Abhimanyu, Durmada, Kuṭilā, tíos y tías de Śrī Rādhā), `scripts/datos/ganoddesa/vraja-familia2.mjs`.

### Novedades de la 0.17.18 (16-11-2026) — la familia en «Linaje»
- «Linaje» (Lineage.tsx) dibuja también las líneas de familia (person_links kind 'family'): casilla «Familia»
  (localStorage `bio.lineageFamily`), siempre activa si la ficha está fuera del árbol y tiene familia (la familia de
  Vraja); la palabra de la línea («son», «daughter») va escrita en la línea, sin número ni nota en el margen.
- Datos (16-11-2026): textos del Caitanya-bhāgavata (129 fichas), Rāsa-pañcādhyāyī (9 + Śrīdhara Svāmī) y la familia de
  Vraja: 25 fichas nuevas #2190–#2214 unidas por líneas de familia y el texto «The family of Vraja» en Lord Kṛṣṇa #1889
  (`scripts/datos/cb/`, `scripts/datos/ganoddesa/rasa1.mjs`, `rasa2.mjs`, `vraja-familia.mjs`).

### Novedades de la 0.17.17 (16-11-2026) — botones 2×2 y armonía «B · Oro»
- Botones de color de la ficha (encima de la foto) en cuadrícula 2×2: «Gaṇoddeśa» | «Vraja-Nitya-līlā» arriba,
  «Imágenes» | «Biblioteca» abajo; uno solo ocupa la fila (PersonView.tsx `.infobox-row`).
- Armonía «B · Oro» (Whisper la eligió entre tres): menú lateral, columna del árbol y ficha con el mismo fondo, líneas
  rosadas finas, iconos dorados con relleno suave, marca verde del árbol en salvia, recuadro de la foto con borde
  rosado (variables `--lotus-line`, `--icon-gold`, `--mark-green-*`, `--infobox-bg` al final de styles.css). El loto de
  adorno queda solo arriba a la derecha (fuera el de abajo a la izquierda, App.tsx).
- Datos (16-11-2026): 5 libros de Info en «Libros» (Gopāla-campū Pūrva/Uttara, Rāsa-pañcādhyāyī, Caitanya-bhāgavata 1 y 2).

### Novedades de la 0.17.16 (15-11-2026) — «Vraja-Nitya-līlā», Inicio con loto y caligrafía, Gaṇoddeśa terminado
- Apartado nuevo por ficha, colección **«Vraja-Nitya-līlā»** (`api.VRAJA_LILA`): lo que la persona hace y dice en Vraja
  según el **Gopāla-campū** y el **Ujjvala-nīlamaṇi-kiraṇa** (Whisper: «esos dos mandan sobre todo»). Botón **azul**
  (`.vraja-btn`, icono Flower2) debajo del morado «Gaṇoddeśa»; solo sale si la ficha tiene ese texto. El lector lo
  abre como el Gaṇoddeśa, en azul (Reader.tsx `vraja` → clases `gano-view vraja-view`). «Unir sus textos» lo deja fuera.
  **Textos escritos (15-11-2026, aplicados en la BD de Whisper; copia antes: «… antes de Vraja-Nitya-lila 2026-11-15.db»):
  149 fichas**, tandas `scripts/datos/ganoddesa/vraja1…11.mjs` → `.json`, aplicadas con `aplicar-vraja.mjs <plan> [puerto]
  [--dry]` (= aplicar.mjs con la colección «Vraja-Nitya-līlā»; 2.ª pasada = nada). Bloques comunes en `comun.mjs`
  (clases de sakhīs, mensajeras, pastorcillos, sirvientes — se sacan de los json ya escritos: generar en orden 1→11).
  Whisper: textos largos, «más info mejor»; si los libros no nombran a la persona, **lo general** de su clase, dicho
  claramente. Herramienta `herramientas/gc.mjs <1|2|u> <regex>` (capítulo y verso del Gopāla-campū Pūrva/Uttara, página
  del Ujjvala = `herramientas/unk-iast.txt`; no va a GitHub). Al final del Ujjvala está el Svapna-vilāsāmṛtāṣṭaka (para
  Mahāprabhu). Sin apartado a propósito (~52: siddhis, nidhis, Jāyanteyas, Rāma-līlā, semidioses…): lista en CONTINUAR.md.
  Diferencias anotadas en los textos (manda el Ujjvala): vestido de Citrā azul y de Tuṅgavidyā blanco; Śaibyā *mṛdvī*.
- **Inicio**: «Vaiṣṇava-kośa» en caligrafía (Great Vibes, dorado) y el loto rosa (`LotusMandala`) en vez del cuadrado
  amarillo (Home.tsx `hero-lotus`/`hero-title`; la regla con `data-skin="fluent"` hace falta para ganar al estilo Windows 11).
- Datos (aplicados en la BD de Whisper, no van en la versión): **Gaṇoddeśa terminado** — tandas 5–15
  (`scripts/datos/ganoddesa/tanda5…15.mjs`, ~200 fichas en total), `corregir.mjs <plan>` (arreglos dentro de un texto
  Gaṇoddeśa ya escrito; ⚠️ si el texto nuevo contiene el viejo, una 2.ª pasada lo repite). Uniones de Whisper:
  #936→#439, #1439→#450, #1605→#1610, #1925→#260 (`scripts/datos/unir-*.json`). ⚠️ En `herramientas/rkgd-iast.txt`
  el Laghu-bhāga empieza en la línea 3020: antes es Bṛhad.

### Novedades de la 0.17.15 (15-11-2026) — «Gaṇoddeśa» de cada ficha
- Texto nuevo por ficha, colección **«Gaṇoddeśa»** (`api.GANODDESA`): quién es la persona en la Kṛṣṇa-līlā (gopī, mañjarī,
  sakhā…), según los libros de `Desktop\BIOGRAPHYS\Info`, que **mandan** sobre cualquier otro dato (Gaura-gaṇoddeśa-dīpikā,
  Rādhā-Kṛṣṇa-gaṇoddeśa-dīpikā, Mañjarī-svarūpa-nirūpaṇa…). La ficha no lo pone entre sus textos: botón morado
  **«Gaṇoddeśa»** (`.gano-btn`) encima de «Imágenes»; «Unir sus textos» lo deja fuera (store.rs `join_person_texts`).
- El lector abre esos textos siempre con el Markdown dibujado (Reader.tsx `gano`, estilo serif forzado), con un
  **rosetón propio** de fondo (`components/Mandala.tsx`, SVG dibujado por código, medio fuera por la izquierda, muy
  tenue en claro y oscuro), título en Great Vibes y encabezados en Cormorant cursiva con ❦ (CSS al final de styles.css).
- Datos (scripts, se aplican aparte con la app en el puerto 9334): `scripts/datos/ganoddesa/` — `aplicar.mjs <plan>`
  crea el texto si no hay y quita/cambia en las notas las frases «In Kṛṣṇa-līlā…»; planes `prueba1.json`, `tanda2-4.mjs`
  (→ .json), `decisiones.mjs` (respuestas de Whisper); `herramientas/` (textos de los libros: NO van a GitHub) con
  `ver.mjs` y `buscar.mjs`. Unión #217 → #216 Dhruvānanda (`scripts/datos/unir-dhruvananda.json`).

### Novedades de la 0.17.14 (15-11-2026) — nombres en caligrafía, pie de foto en la ficha
- **Ajustes › General › «Nombre de las fichas»**: Normal / Caligrafía (**Great Vibes**) / Clásica (**Cormorant
  Garamond** cursiva). Las dos letras van dentro de la app (`src/assets/fonts/`, licencia OFL) y tienen todas las letras
  IAST (casi ninguna caligráfica tiene ṇ ṣ ṛ ṭ: comprobado con fontkit). localStorage `bio.titleFont` → `<html
  data-title-font>`; el nombre va en `<span class="person-name">` dentro del h1 (CSS al final de styles.css).
- **Pie de foto editable en la galería de la ficha** (lápiz, como en los tīrthas): comando `rename_person_image`.
  El `useState` del pie va arriba en PersonView, antes del `return` temprano (si no: «Rendered more hooks»).
- Datos (scripts, se aplican aparte): `scripts/datos/nandgram/notas1-10.json` (155 fichas, un párrafo «Nandgram Dham:
  …» con lo nuevo) y `candrasekhara.mjs` (la vida «Chandrashekhara Acharya» es Candraśekhara Vaidya de Kāśī, no #166).


### Novedades de la 0.17.13 (15-11-2026) — favoritas ordenadas, botón rosa
- **Favoritas de Inicio**: por generación en la Guru Paramparā (nº de gurus por encima en `tree.parent`; las de fuera
  del árbol al final; luego por nombre) y **arrastrables** a gusto (localStorage `favOrder`, Home.tsx). 15 fichas
  añadidas a «Favoritas» (Mahāprabhu… Prabhupāda), ahora 20.
- Botón «Imágenes» de la ficha en **rosa** (`.gallery-btn`), como el naranja de «Biblioteca».

### Novedades de la 0.17.12 (15-11-2026) — galería de la ficha, «Volver», orden de los textos
- **Nandgram Dham** (datos, no código): las 161 vidas de nandgramdham.org/acharyas en sus fichas — un texto «Nandgram
  Dham — …» cada una (colección «Nandgram Dham»), fotos para 68 fichas sin foto, 789 imágenes en las galerías con su
  pie, 23 campos vacíos rellenados (scripts en `scripts/datos/nandgram/`: `casadas.json`, `fotos-galeria.mjs`,
  `textos-campos.mjs`).
- Galería de la ficha: **pie de foto** bajo cada imagen y al ampliarla (`Person.imageNames`, search.rs). Imagen
  ampliada con flechas ‹ › y teclas ← → / Esc y «3 / 12». Borrar o «usar como foto» **ya no sube arriba** (la ficha
  se relee sin `p.reload`, que vaciaba el texto; `onListsChanged` = refreshAll).
- Botones «Imágenes N» (baja a la galería, `#person-gallery`) y «Biblioteca» **encima de la foto** (`.infobox-tools`).
  «Editar ficha» pasó al menú «…»; «Buscar en sus textos» salió del menú a la vista.
- **«← Volver»** arriba de cada texto (Reader `onBack` = la flecha atrás de la barra).
- Los textos de una ficha se **arrastran** para ordenarlos (localStorage `docOrder:<id>`); «Unir sus textos en uno
  solo» sigue ese orden (`join_texts(personId, order)` → `join_person_texts(.., order, ..)`).

### Novedades de la 0.17.11 (15-11-2026) — fotos de las fichas
- **«Buscar foto en internet»** bajo el tilaka de las fichas sin foto: Google Imágenes con su nombre en el navegador de
  la app (`onOpenWeb`). **Ctrl+V** en la ficha pega una imagen copiada como su foto (comando `set_person_photo_bytes`
  en main.rs: los bytes pasan por un archivo temporal y `store::set_person_photo`).
- **✕ sobre la portada** de un texto que hace de foto: «No usar esta página como foto» (`coverHidden` en Logo.tsx,
  localStorage `bio.coverHidden`; también en Inicio). La ✕ de quitar la foto se ve siempre (antes solo con el ratón
  encima).
- Guru Paramparā lateral: sin las etiquetas dīkṣā/śikṣā/pārṣada al final de las filas; van en la tarjeta («Guru ·
  dīkṣā: …», «+ X (śikṣā)»).
- (La búsqueda automática de fotos en Wikipedia se probó y no sirve: bloqueos 429 y casi todo homónimos.)

### Novedades de la 0.17.10 (15-11-2026) — la Guru Paramparā lateral mejorada
Todo en `PersonList` de `src/components/Sidebar.tsx` (Whisper revisa fichas una tras otra):
- **Chincheta roja** junto a «Filtrar personas…» (`sidePinned` en App.tsx, `bio.sidePinned`): con ella la lista no se
  cierra al abrir una ficha.
- **Fotito redonda** en cada fila (solo foto de verdad; si no, el tilaka de `NoPhoto`).
- **Tarjeta al dejar el ratón** 450 ms sobre un nombre (`PersonCard`, `.hover-card`): foto, nombre, otros nombres,
  fechas, lugar, guru, comienzo de las notas (`api.getPerson`, con caché). Sustituye al `title` de la fila.
- **Flechas** tras un clic en la lista: ↑ ↓ abren la ficha de arriba / abajo, → despliega, ← pliega o sube al guru.
- **Años** tras el nombre (de `api.timeline()`, como la línea de tiempo), **«+N»** en las ramas plegadas.
- **«Mi paramparā»**: clic derecho › «Marcar como Mi paramparā» (`bio.myLine`, evento `bio-myline`): la línea desde el
  primer guru hasta esa ficha en dorado (`.my-line`) y siempre abierta; se quita con la ✕ de su etiqueta.
- **«Dónde estoy»**: encima del árbol, el camino desde el primer guru hasta la ficha abierta (si es largo: el primero,
  «…» y los tres últimos), cada paso se pulsa.

### Novedades de la 0.17.9 (15-11-2026) — lotos y fichas sin foto
- **Fichas sin foto**: en vez del hueco gris, fondo granate suave con el tilaka dorado del logo y las iniciales del
  nombre (sin Śrī, Ṭhākura, Gosvāmī…): `NoPhoto` / `initialsOf` en `src/components/Logo.tsx`; en la ficha, en «Mis fichas
  favoritas», en «Ficha del día» y (solo el tilaka) en la línea de tiempo.
- **Adornos de loto** (Whisper, con una imagen de Mahāprabhu ante un loto rosa): `LotusMandala` (tres coronas de
  pétalos rosas, corazón dorado, rayos) muy tenue en la esquina de arriba a la derecha y abajo a la izquierda, girando
  muy despacio (`.lotus-deco`, `pointer-events: none`); `LotusDivider` entre las secciones de Inicio. Se quitan en
  Ajustes › General › «Adornos de loto» (`bio.lotus` en localStorage; clase `lotus` en `<html>`).

### Novedades de la 0.17.8 (15-11-2026) — nombres en negrita, notas abiertas, viajes del Bhakti-ratnākara
- **Nombres en negrita que se pulsan**: en las notas de las fichas y en los textos de los tīrthas, `**bold**` se ve en
  negrita y `*cursiva*` en cursiva (antes salían los asteriscos); cada nombre en negrita que sea de una sola ficha es un
  enlace a ella («Vasudhā, Jāhnavā and Vīrabhadra» = tres enlaces). `boldPerson` en `src/personLinks.ts`: primero el
  nombre entero con títulos (sin «Śrī»/«(…)»), luego sin títulos (Ṭhākura, Gosvāmī, Paṇḍita, Mātā, Īśvarī…), luego la
  primera palabra; si hay más de una ficha posible, no enlaza. Las fichas con «(…)» en el nombre (homónimos menores)
  solo enlazan con el nombre completo; «Jagannātha», «Subhadrā», «Gopīnātha»… solos nunca (son el Señor / Deidades,
  `ALONE_NOT`). `WebLinks`/`BoldNames`/`noteMarks` en `PersonView.tsx`; `AboutText` en `PlaceView.tsx`.
- **Notas abiertas** en las fichas sin textos o con textos cortos (< 6000 bytes, `NOTES_OPEN_BELOW`): se lee todo del
  tirón sin pulsar «Ver notas».
- **Viajes** (`journeys.ts`): Śrīnivāsa y Narottama completados con el Bhakti-ratnākara 3–4 y 8 (etapas y quién los
  recibió); nuevos «Śrīnivāsa vuelve a Vraja y regresa con Rāmacandra» (BRK 9) y «Jāhnavā: a Kheturī y a Vraja» (BRK
  10–11).
- Datos (no código): etiqueta **«Dudas»** en las fichas con dudas pendientes (posibles repetidas, nombres del BRK sin
  ficha segura), con una línea «**Duda:** …» en sus notas: «Etiquetas: Dudas» en el lateral.

### Novedades de la 0.17.7 (14-11-2026) — nombre nuevo: Vaiṣṇava-kośa
- **Nombre en pantalla «Vaiṣṇava-kośa»** («tesoro / enciclopedia vaiṣṇava») y **logo nuevo**: libro abierto con el tilaka
  gauḍīya y la hoja de tulasī (granate, crema, oro). Dibujo en `src/components/Logo.tsx` (`LogoMark`, `APP_NAME`) y en
  `src-tauri/icons/source.svg` (iconos del programa con `npx tauri icon src-tauri/icons/source.svg -o src-tauri/icons`;
  borrar luego `android/` e `ios/`). Cambia: título de la ventana, pantalla de carga (`index.html`), barra lateral, i18n
  (`welcome`, `importTitle`, `updateAvailable`). **NO cambia** (a propósito): `productName` «Gaudiya Vaisnavas DB» (si
  cambia, Windows ve otro programa y el actualizador se lía), el identifier, la carpeta `Documentos\Gaudiya Vaisnavas DB`,
  los nombres de las copias, el repositorio.
- Prueba ignorada `library::tests::index_all_libraries` (`BIO_DB=<bd> cargo test index_all_libraries -- --ignored`):
  prepara el índice de búsqueda de todas las bibliotecas sin abrir la app (solo lee la BD).

### Novedades de la 0.17.6 (14-11-2026) — vídeos con imagen; textos y tīrthas desde el mapa
- **Vídeos de la biblioteca como tarjetas con imagen** (`src/components/VideoThumb.tsx`): un fotograma del propio vídeo
  (~10 % de su duración, entre 3 s y 2 min), sacado solo cuando la tarjeta se ve, dos a la vez, y guardado en el
  IndexedDB `video-thumbs` del WebView (clave ruta + tamaño): la segunda vez sale al instante. Si junto a «x.mp4» hay
  «x.jpg», se usa esa imagen. PersonLibrary: `.lib-vcard` en la rejilla `.lib-items.videos`. Un .mp4 solo de audio se
  queda con el icono.
- **Textos del lugar en el panel del mapa** (Panorama › Mapa, al pulsar un tīrtha): `MapPlaceTexts` — sus textos con
  título plegable, lápiz y «Añadir texto…» (el mismo `PlaceTextDialog` de PlaceView, ahora exportado con `AboutText`);
  se guardan en `place_texts`, igual que desde la página del lugar.
- **«Crear tīrtha aquí»** en los puntos del mapa sin tīrtha (amarillos de `PLACES` y grises de `DISTRICTS`): crea el
  lugar con ese nombre, su punto y sus personas (papel «other») tras preguntar. `mapPlaces`: un tīrtha con el nombre de un
  distrito ocupa su punto y se queda sus claves (no sale dos veces); el panel se queda en el lugar nuevo (`madeName`).
- Carpeta de Whisper movida (14-11): `Documentos\Gaudiya Vaisnavas DB` es ahora una unión de carpeta (junction) a
  `O:\Gaudiya Vaisnavas DB`; las bibliotecas apuntan ya a `O:\…`. Las copias automáticas siguen pasando por Documentos.

### Novedades de la 0.17.5 (13-11-2026) — las fotos de las conferencias de Obsidian
- Whisper copió su bóveda de Obsidian tal cual (fotos en «Lectures\_resources\Pic»). `library::attachment`: la foto de
  un «![[x.jpg]]» junto a la nota, en «_resources» / «attachments» de su carpeta o de las de arriba (sin distinguir
  mayúsculas), y si no, en toda la biblioteca; comando `library_attachments`. `TextFile`: en el estilo «editor» la foto
  va bajo su línea; un MutationObserver la vuelve a poner si SectionView reescribe el texto. Las carpetas «_resources»,
  «attachments» no salen como archivos de la biblioteca (test `note_pictures`).
- Los audios que citan las conferencias («Audio Link: ![[771008R2-VRNDAVAN.mp3]]», también en mitad de la línea):
  un reproductor debajo de la línea (o tras el «📎» en el estilo de libro), con el mismo buscador de archivos.

### Novedades de la 0.17.4 (13-11-2026)
- Las conferencias escritas (.md / .txt) de una biblioteca se leen con el lector de la app (`TextFile` en
  PersonLibrary.tsx: `SectionView` con el estilo de lectura y el tamaño de letra de Ajustes); antes, en un marco, salían
  en blanco (Whisper).
- El botón «Biblioteca» de la ficha, naranja de verdad: la regla `.person-view .ency .person-actions .btn:not(.ghost)`
  lo tapaba.

### Novedades de la 0.17.3 (13-11-2026) — un navegador dentro de la ventana; bibliotecas grandes; Inicio
- **Webs en una vista de navegador propia** (Whisper: «no puedo hacer clic en los enlaces de Pure Bhakti TV… en YouTube
  solo 1 vídeo, sería como ir al canal»): `web.rs` — una webview hija de la ventana («webpage», tauri feature
  `unstable`, `Window::add_child`) colocada sobre la caja de `WebPage.tsx` (`web_open`, `web_bounds` con
  ResizeObserver, `web_hide`/`web_show` — se oculta con un diálogo o menú encima —, `web_go` ◀ ▶ recargar,
  `web_current`). Script `SAME_TAB` (initialization_script): enlaces target=_blank y window.open siguen en la misma
  vista (WebView2 no pasaba esas peticiones a `on_new_window`). Las páginas de fuera no pueden llamar a la app (los
  permisos son solo para sus páginas). Fuera el iframe, `web_frame_check`, `youtube_channel_embed` y `embedUrl`.
- **Bibliotecas grandes**: .md = «Conferencias escritas» (1.021 de Nārāyaṇa Mahārāja); en «Todo» cada carpeta enseña 12
  con «Ver los N» / «Ver menos»; filtro por título junto a las pestañas.
- **Inicio**: Mis fichas favoritas → Del día → Hoy → Abiertos recientemente (5, «Borrar»).
- Botón «Biblioteca» de la ficha en naranja (`.btn.lib-btn`).

### Novedades de la 0.17.2 (13-11-2026) — webs dentro de la app, portadas, fichas favoritas
- **Webs dentro** (Whisper: «que las webs se abran como nuestros vídeos»): `WebPage.tsx` (Main `web` en App.tsx) con
  barra Volver · recargar · «Abrir en el navegador»; iframe con sandbox sin `allow-top-navigation`. `web_frame_check`
  (main.rs, ureq): X-Frame-Options / CSP frame-ancestors → aviso + botón al navegador. `embedUrl` (notesLinks.ts):
  vídeos y listas de YouTube → /embed/, SoundCloud → su reproductor; `youtube_channel_embed`: un canal (/@, /c/,
  /user/, /channel/) → la lista de sus vídeos (UU…), leyendo el «canonical» de la página.
- **Bibliotecas de Calibre**: library.rs `scan` — carpeta con cover.jpg + libro = portada (`Entry.cover`) y título
  (`Entry.title`, del metadata.opf o de la carpeta sin «(1234)»); el libro sube a la carpeta de arriba; .opf ocultos;
  «.original_epub» = libro. Tarjetas con portada (`.lib-items.covers`); botón «Actualizar»; EPUB/Word con su programa.
- **Fichas favoritas** (Whisper: «que salgan con la foto debajo de Del día»): estrella junto al nombre (etiqueta
  `FAVORITES` = «Favoritas», no se enseña como #etiqueta); Inicio › «Mis fichas favoritas» con las fotos.

### Novedades de la 0.17.1 (13-11-2026) — la ficha sin la lista; enlaces en la biblioteca
- Whisper: «una vez en una ficha la lista de Vaiṣṇavas no se necesita». Al abrir una ficha el panel lateral se pliega
  (`sideAutoHid` en App.tsx) y vuelve solo al salir de la ficha o de su biblioteca, salvo si se abrió o cerró a mano.
  Un clic en la pestaña ya abierta del panel la cierra (como en la barra de la izquierda); `toggleSide` = botón de
  arriba y Ctrl+B.
- Whisper: «en la biblioteca, arriba, una opción para añadir links, especialmente online». `LibLinks` en
  PersonLibrary.tsx: fila «Enlaces» bajo la ruta (abrir, quitar con ×, «Añadir enlace»). Son los mismos «Enlaces» de la
  ficha (al final de las notas, notesLinks.ts; `linkOpenTarget`).

### Novedades de la 0.17.0 (13-11-2026) — la biblioteca de una ficha (formato 10 sin cambios)
- Whisper: «desde su ficha… his books, his lectures mp3, videos mp4, images… que se abran dentro de la ventana».
  Una **carpeta del PC enlazada a la ficha** (los archivos se quedan en la carpeta: 35 GB no van en la BD; se aconseja
  `Documentos\Gaudiya Vaisnavas DB\Biblioteca\<persona>`, NO junto al programa). El enlace va en `meta`
  (`folder:<id>`): sin cambio de formato.
- `src-tauri/src/library.rs`: `scan` (sin las carpetas «_archivos» de páginas guardadas ni «cache»; .srt con su vídeo),
  dirección `bio://…/lib/<id>/<ruta>` solo dentro de la carpeta, con **Range** (trozos de 4 MB, 206: el vídeo salta) y CORS
  (para los subtítulos); .srt → WebVTT; índice **derivado** `biodata-biblioteca.db` junto a la BD (FTS5 sin diacríticos:
  páginas de PDF, trozos de .htm, minutos de .srt; solo relee lo nuevo o cambiado). Comandos `get_library`,
  `set_library_folder`, `library_ids`, `library_index`, `library_search`, `library_open`. Test `ranges_and_folders`.
- `src/components/PersonLibrary.tsx`: página «Biblioteca — X» (buscador «solo en su biblioteca»: libro + página, vídeo +
  minuto; pestañas Libros / Conferencias escritas / Audio / Vídeos / Imágenes / Otros, por subcarpeta), visor dentro de la
  ventana (PDF y .htm en iframe, vídeo con subtítulos, imagen) y `AudioBar` (abajo, sigue sonando al navegar).
  `prettyTitle`: quita el prefijo común («GGM»), versos («ŚB 1.2.7 — …», CC con 3 līlās), fechas con puntos y lugar.
- Ficha: botón «Biblioteca» si tiene carpeta; «⋯ › Biblioteca (carpeta del PC)…» para enlazarla.

### Novedades de la 0.16.8 (13-11-2026) — «Linaje» en columnas (formato 10 sin cambios)
- Whisper (con una captura del árbol de arriba abajo): «si los discípulos no tienen discípulos se podrían recoger en forma
  de columna». `Lineage.tsx`: los discípulos sin discípulos dibujados y con un solo guru en el dibujo van, si son
  `LIST_MIN` (3) o más bajo el mismo guru, en cajas de nombres en columna (`lin-list` / `lin-row`; columnas de
  `LIST_MAX` 20, una al lado de otra); cada fila con su relación y el número de nota; una línea del guru a cada caja.
  Los pasos de una paramparā y la persona del centro nunca se recogen.
- Datos (BD de Whisper, 13-11): `scripts/datos/lugares8.json` → 98 fichas con «Lugar» (de sus textos: «resident of»,
  «Sripata»…; y las unidas a un tīrtha). Quedan ~1.060 con «Lugar» vacío (textos sin lugar).

### Novedades de la 0.16.7 (13-11-2026) — paramparās y pies de foto (formato 10 sin cambios)
- **Paramparās** (Whisper: «varias opciones de paramparā… Gauḍīya, ISKCON…»): `src/components/paramparas.ts` —
  `PARAMPARAS` (Gauḍīya oficial: 31 pasos, lista de Bhaktivinoda / BG; ISKCON: 32 + discípulos de Prabhupāda; Gauḍīya
  Maṭha: de Jagannātha dāsa a Bhaktisiddhānta + 2 generaciones; familias y parivāras: Nityānanda, Advaita, Narottama,
  Śrīnivāsa, Śyāmānanda, con las líneas de familia). Pasos con `with` (compañeros en la misma fila). `paramparaMembers`:
  la cadena (si los datos no tienen la línea entre dos pasos, una línea «en la lista», a puntos) + los discípulos del
  último paso. «Linaje»: selector «Paramparā:», texto y fuente, «Discípulos del último», botón «Resaltar en el árbol».
  Paramparā Tree: selector «Resaltar:» (`pp-hi` / `pp-dim`; la vista va al último paso; `bio.treePp`).
- **Pies de foto** en la galería de los tīrthas: `places.rs` devuelve `images: [{id, name}]`; comando
  `rename_place_image`; `imageCaption()` en api.ts (sin «.jpg», oculta «anterior» / IMG_1234); lápiz para escribirlo.
- Datos (en la BD de Whisper, 13-11): `scripts/datos/pies-fotos.mjs` (acentos estropeados de 148 fotos y del crédito de
  47 tīrthas, 118 pies escritos con `pies116.json`); `lila6.json` + `plan-lila6.mjs`: 7 tīrthas nuevos #226–#232
  (Añjanauka, Caraṇa-pahāḍī de Choṭī-baiṭhana, Khelanvana, Vihāravana, Muñjāṭavī, Bandī-Ānandī, Garuḍa-Govinda).

### Novedades de la 0.16.6 (12-11-2026) — «Abrir siempre como original» (formato 10 sin cambios)
- Menú «⋯» del lector (solo PDF): **«Abrir siempre como original»** / «Dejar de abrir como original». Guarda la etiqueta
  fija `original` en `docs.tags` (`ALWAYS_ORIGINAL` en api.ts; comando `set_doc_tag` en store.rs/main.rs). Un texto
  marcado abre en la vista «Original» (el PDF dentro de la app) aunque se llegue desde una búsqueda; su texto sigue
  sirviendo para buscar. La etiqueta no se enseña como «#original». Para PDF de diagramas cuyo texto sale revuelto.
- Datos (en la BD de Whisper, sin código): doc #3808 «Árbol del Gauḍīya Vaiṣṇava Sampradāya» y #3809 «Purāṇic
  Encyclopaedia — Genealogy (Vettam Mani, pp. 901–922)» en Libros, marcados `original`; 173 fotos más del libro
  «Śrī Vraja-maṇḍala Parikramā» en 47 tīrthas (`scripts/datos/fotos-mas.mjs`).

### Novedades de la 0.16.5 (12-11-2026) — la ficha como artículo de enciclopedia (formato 10 sin cambios)
- Whisper: «más formal y serio; al darle a una ficha esté todo disponible». PersonView: `.person-inner.ency`; cabecera
  limpia; `aside.infobox` a la derecha (foto + filas `ib-row`); el **texto principal abierto siempre**, con su índice
  en una línea arriba (busca el título al pulsar); secciones `ency-sec` con filetes finos (Discípulos plegados a
  `DISC_SHOWN` = 6 con «Ver todos (N)», Coincidieron, Enlaces), «Otras versiones» en una línea, Imágenes.
- Notas detrás de «Ver notas» (encima del texto). Botones: Ver notas · Editar ficha · Buscar menciones · diana ·
  Árbol · Linaje · Viajes · ⋯. Estilos al final de styles.css («The record as an encyclopedia article»).

### Novedades de la 0.16.4 (12-11-2026) — seis viajes más (formato 10 sin cambios)
- `journeys.ts`: Raghunātha dāsa (de Saptagrāma a Rādhā-kuṇḍa), Rūpa y Anupama (de Rāmakeli a Vṛndāvana; `others`
  56), Sanātana (de la prisión de Gauḍa a Vṛndāvana), Śrīnivāsa (de Cākundī a Vṛndāvana), Narottama (Kheturī, Vraja y
  los lugares del Señor), Śyāmānanda (de Orissa a Vraja y de vuelta): sacados de sus fichas; 14 viajes en total.
- Panorama › Mapa: «Viajes:» es un desplegable agrupado por persona (`journey-pick`), no una fila de botones.

### Novedades de la 0.16.3 (12-11-2026) — Tīrthas por zonas y «Enlaces» en la ficha (formato 10 sin cambios)
- **Tīrthas en carpetas** en el lateral (Sidebar.tsx PlaceList): Navadvīpa-dhāma, Gauḍa-maṇḍala con sus distritos,
  Kṣetra-maṇḍala, Vraja-maṇḍala con sus partes, otros. La zona la calcula `placeZone` (places.ts) por coordenadas o por
  el distrito escrito; botón «A–Z / Por zonas»; con filtro, lista plana. i18n `placeZone`, `gaudaArea`, `vrajaArea`.
- **«Enlaces»** en la ficha (debajo de las notas) y en el editor (lista nombre + destino, «Archivo…», «Carpeta…»): se
  guardan al final de las notas tras la marca `<!-- links -->` (`src/notesLinks.ts`: splitNotes / joinNotes), así van
  con la ficha a versiones, copias, búsqueda y exportación sin tabla nueva. Los enlaces dentro del texto siguen igual.
- Datos (no es código): ~120 tīrthas nuevos de los libros «Śrī Navadvīpa-dhāma» y «Śrī Vraja-maṇḍala Parikramā»
  (`tirthas-plan.mjs`, `gauda1..6.json`, `vraja1.json`, `lila1..5.json`), ~230 fotos (`fotos-poner.mjs`), lugares de
  fichas (`lugar-poner.mjs`, `lugares1..7.json`).

### Novedades de la 0.16.2 (12-11-2026) — «Ver viajes» en la ficha (formato 10 sin cambios)
- Botón **«Ver viajes»** en la ficha (en el sitio de «Paramparā…», que pasa al menú «…»): solo si la ficha tiene viajes
  (`journeysOf` en `journeys.ts`; `others` = otras fichas del mismo viaje: el de los libros también para Narottama 1010
  y Śyāmānanda 1535). Con uno, abre Panorama › Mapa con él (`Main.panorama.journey`, `journeyFocus` en `PlacesMap`);
  con varios, una lista.
- Mapa: una etapa que vuelve al mismo sitio (Navadvīpa en Gayā, Purī…) es un solo punto con «1·4».
- Datos (no es código): campo «Lugar» de 113 fichas sacado de sus textos (`scripts/datos/lugar-poner.mjs`, solo si
  está vacío), distrito en 9 (`lugares2-campos.json`), tīrthas nuevos #103–#106 (`tirthas2.mjs`). Árbol en el mapa:
  406 → 534 de 1.258.

### Novedades de la 0.16.1 (12-11-2026) — más viajes (formato 10 sin cambios)
- `journeys.ts`, en orden de fechas: **Nityānanda por los tīrthas** (CB Ādi 9, de su ficha #1851), **Mahāprabhu a
  Gayā** (CB Ādi 17), **Sannyāsa: de Navadvīpa a Purī** (CC Madhya 3–6), el **sur revisado** con CC Madhya 9
  (Vṛddhakāśī antes de Tirupati, Siddhavaṭa y Dakṣiṇa-mathurā nuevas, notas en todas las etapas), **Nityānanda predica
  en Bengala** (CB Antya 5–6, c. 1516), **Mahāprabhu a Bengala (Rāmakeli)** (CC Madhya 1, 16), Vraja y los libros.
  Lugares aproximados (Picchaldā, Kānāi-nāṭaśālā, Chatrabhoga, Rāḍha) lo dicen en su nota.

### Novedades de la 0.16.0 (12-11-2026) — líneas y viajes sobre el mapa (formato 10 sin cambios)
- **«Seguir una línea»** (Panorama › Mapa): buscador con los nombres del árbol y 1–5 generaciones; flechas curvas del
  lugar del guru al de cada discípulo (`arcs` de `MapSvg`, color por generación; su guru en morado a rayas); quien no
  tiene lugar pasa la línea al siguiente. Panel: la línea por generaciones, con su lugar y «↳» para seguir otra línea.
- **El mapa cubre toda la India**: `mapData.ts` regenerado con `scripts/datos/mapa-make.cjs <out> <carpeta con los
  ne_10m_*.geojson de Natural Earth>` (caja 5,5–33 N, 66,5–97,5 E). El mapa usa `INDIA` y se abre en `NORTH`.
- **Viajes** (`src/components/journeys.ts`, `JOURNEYS`): etapas con lugar, nota (inglés) y fuente; `from` (el viaje se
  separa) y `untold` (tramo no contado, a rayas). Mahāprabhu por el sur (CC Madhya 7–9), a Vraja y vuelta (CC Madhya
  17–25), los libros de Śrīnivāsa, Narottama y Śyāmānanda (BRK 7). Fila «Viajes:», «▶ Recorrerlo etapa por etapa»,
  panel con las etapas. Para añadir un viaje: otra entrada en `JOURNEYS`.

### Novedades de la 0.15.0 (12-11-2026) — Panorama › Mapa nuevo (formato 10 sin cambios)
- **Un solo mapa grande** (Whisper: los tres pequeños no convencían): `PlacesMap` usa un `MapSvg` (width 900) con
  `cluster` (lugares a menos de 16 px en pantalla → un círculo con el nº de lugares y el total de personas, «Vṛndāvana
  +10 · 101»; clic = acercarse), `goto` (botones «Ir a: Todo · Bengala · Navadvīpa · Vraja · Purī») y `onView` (la
  zona a la vista). Panel `map-side` a la derecha: «Lugares a la vista» (cambia al mover el mapa) o las personas del
  lugar elegido («Abrir lugar», «Volver a la lista»). Fuera: los mapas pequeños de Bengala/Vraja y la lista de barras.
- **Épocas**: fila «Época:» (Todas + 7 épocas gauḍīyas, `ERAS`) y «▶ Ver pasar el tiempo». `lifeYears`: años de la
  ficha, o calculados desde el guru en el árbol (+25 por generación; +0 si la línea es «associate»), marcados como
  aproximados; una persona sale en una época si sus años de actividad (desde los 20) la tocan. El tamaño de los puntos
  no cambia con la época.

### Novedades de la 0.14.6 (12-11-2026) — Ajustes más sencillos; comprobación más fina (formato 10 sin cambios)
- **Ajustes: pestañas «Revisar» y «Rellenar fichas» ocultas** (Whisper: «más lío que ayuda»). Sus paneles
  (`ReviewPane`, `FillPane`) y comandos (`check_data`, `complete_back`, propuestas…) siguen: los scripts de
  `scripts/datos` los usan. Para volver a mostrarlas: ver el comentario en `Settings.tsx` (lista `tabs`).
- check.rs: «unknownGuru» no cuenta frases («A descendant of…», «Not given…», «His father…») ni nombres con ficha
  escritos «X of Lugar» («Siddha Kṛṣṇadāsa Bābājī of Govardhana» = «… (Govardhana)», también al relacionar); las
  líneas **discutidas** del árbol no sirven para decidir qué homónimo es un nombre (`backplan.mjs` igual).
- Datos (12-11): erratas de gurus y otros nombres (`comprobar5`–`comprobar8`), Śrīnivāsa sin su yerno como guru,
  Gauracaraṇa (Dāujī) bajo Siddha Caitanya dāsa, líneas śikṣā nuevas, Yādavācārya → Puruṣottama dāsa (discutida).
  «Comprobar los datos»: ~187 cosas.

### Novedades de la 0.14.5 (12-11-2026) — «Comprobar los datos»: solo nombres seguros (formato 10 sin cambios)
- `PersonIndex::candidates` (todas las fichas que un nombre puede ser) y `ends_with` (un nombre que termina en otro,
  pero no después de «of»: «Dayāla dāsa Bābājī of Vṛndāvana» ya no es la ficha «Vṛndāvana»).
- check.rs: cada nombre de los campos Guru / Discípulos se lee como (ficha, segura). Segura = solo puede ser esa
  ficha, o el árbol une a esta exactamente una de las posibles. Los avisos «su propio guru», «falta en el árbol» y
  «no lo dice al revés» solo salen con nombres seguros («Śrīnivāsa» también es Śrīvāsa Paṇḍita; «Śacīnandana», el
  Señor); y una ficha «lo dice al revés» si cualquiera de las fichas posibles es la otra.
- Datos (12-11): campos «Discípulos» al revés corregidos (Indumukhī, Kanakalatikā, Kāñcanalatikā, Mukunda Ojhā,
  Gaṅgādāsa #291). En la BD de Whisper la lista baja de 386 a ~262; lo que queda son sobre todo maestros de estudios,
  quien dio sannyāsa / nombre, fichas con varios gurus y versiones distintas: no son errores.

### Novedades de la 0.14.4 (12-11-2026) — «Comprobar los datos» más fino (formato 10 sin cambios)
- `calendar::year_of` (usado también por la Línea de tiempo y el Panorama): entiende los años **bengalíes** («1328 BS»,
  +593), los marcados **AD / CE** (mandan), «1302 (25 August 1895)» (el año bengalí seguido del de nuestra era) y un
  número suelto pegado a un año Śaka («1459 Śaka (another source: 1456)»). Tests nuevos en `calendar::tests`.
- `PersonIndex`: `tails` para «un nombre termina en el otro» sin los paréntesis que describen («Lalita Sakhī (disciple
  of Muralīdhara)» ya no es «Muralīdhara»: falsas alarmas de «su propio guru»); los otros nombres entre paréntesis
  («Kṛṣṇadāsa Premī (Kṛṣṇadāsa Vāṇī)») cuentan como homónimos (`plain`); `has_whole`: si dos homónimos están bajo el
  mismo guru, el de nombre exacto (Puruṣottama Tīrtha #1140 / #1946).
- Datos (12-11, en la BD de Whisper): rama de Raghunandana Ṭhākura corregida (Rāyaśekhara, Śaśiśekhara, Sulocana,
  Vanamālī Kavirāja movidos de Śrīnivāsa a Raghunandana; #711 Kaviśekhara unido a #1319 Rāyaśekhara), Vrajamohana
  separado (#2177 el poeta de 1875), gurus escritos de otra forma. Herramienta `scripts/datos/campos-editar.mjs`.
  «Comprobar los datos»: 781 → ~400.

### Novedades de la 0.14.3 (12-11-2026) — el árbol «De arriba abajo» ya no deja la ventana en blanco (formato 10 sin cambios)
- **Avisado por Whisper** («Ver en el árbol» → ventana en blanco, sin poder pinchar ni volver): con el árbol dibujado
  «De arriba abajo», dagre fallaba («Cannot read properties of undefined (reading 'dummy')») con 7 recuadros de grupo
  cuyas líneas cruzan entre ellos (Pañca-tattva, ramas de Advaita / Gadādhara / Nityānanda, discípulos de Mādhavendra
  Purī, seis Gosvāmīs, tres ācāryas), y el error tiraba toda la interfaz. `treeLayoutTB.ts`: si falla, se dibuja sin
  el recuadro de grupo más pequeño que lo resuelva (y, si ninguno basta, sin recuadros).
- `ViewGuard` (ui.tsx), alrededor de las vistas dibujadas en App.tsx (Línea de tiempo, Linaje, Panorama, Calendario,
  Paramparā Tree): si una falla, sale un aviso con «Volver al inicio» en vez de la ventana en blanco (`viewFailed*`).
- «Comprobar los datos»: entre homónimos con el mismo nombre («Ananta», «Rāmadāsa»…) toma el que el árbol une a esa
  ficha (`PersonIndex::same_name`, check.rs; test `namesakes_told_by_the_tree`); `without_kind` solo quita el
  paréntesis si todas sus palabras son de relación o años («Kṛṣṇadāsa Vāṇī (Vāṇī Kṛṣṇadāsa)» ya no se lee como
  «vāṇī» y no se escribe dos veces al completar). En la BD de Whisper: 781 → 434 cosas en la lista.

### Novedades de la 0.14.2 (11-11-2026) — el Paramparā Tree ya no se abre en blanco (formato 10 sin cambios)
- **Avisado por Whisper** («se queda en blank»): con un solo primer nivel (Lord Kṛṣṇa) el árbol dibujado de izquierda
  a derecha mide ~44.000 px de alto y Lord Kṛṣṇa queda a la mitad; la vista se abría en la esquina de arriba, vacía.
  Ahora (`TreeView.tsx`, efecto `startDone`) al abrir sin ficha que enseñar, o al cambiar Todo/Dīkṣā/Śikṣā o la
  dirección, la vista se coloca en el primer nivel (izquierda-derecha: a su altura; arriba-abajo: centrado en ancho).
- «Comprobar los datos» y «completar al revés» entienden los homónimos con paréntesis: `PersonIndex::find_whole`
  (calendar.rs: el nombre entero, «Govinda (disciple of Śyāmānanda)», si solo una ficha lo tiene) se mira antes del
  nombre corto en `check.rs`; `store.rs`: `without_kind()` quita «(śikṣā)» etc. del final, `names_record` mira primero
  el nombre entero, e `in_list` no parte por las comas que van dentro de un paréntesis. Test
  `check::tests::namesakes_in_brackets`.

### Novedades de la 0.14.1 (11-11-2026) — «Ver en linaje» con el clic derecho (formato 10 sin cambios)
- **Pedido por Whisper**: en el **Paramparā Tree dibujado** (y en el lateral y en Linaje) clic derecho en un nombre →
  **«Ver en linaje»**, que abre Linaje con esa persona en el centro (menú `person` de `App.tsx`; las cajas del árbol
  dibujado — también las filas de las cajas-lista — y las de Linaje llevan ahora `data-ctx="person"`, así que el
  árbol dibujado tiene por fin el menú de la persona). El botón de la ficha se llama **«Ver en linaje»** (antes «Ver
  linaje»), al lado de «Ver en el árbol».
- Datos de la sesión (sin cambio de programa): **todas las fichas fuera del árbol tienen ya Texto principal** (tandas
  31–47; las cortas de 15 en 15 con `gen-main.mjs`), salvo Koṭi Bābā #2168 y la Deidad #1305. Uniones 1369 → 1725
  Viśvarūpa, 814 → 281, 2022 → 2150, 703 → 893; fichas nuevas #2173–#2176 (entre ellas #2174 Siddha Caitanya dāsa
  Bābājī); 591 Janārdana Vipra movido bajo 758 Kṛṣṇadāsa Guñjamālī; borradas #955 y #487 (no eran personas).
  `tanda-arbol.mjs` hace también «move», «links» y líneas discutidas; `borrar-ficha.mjs <id> <nombre>`.

### Novedades de la 0.14.0 (11-11-2026) — «Linaje» y «Deidades» (sin cambio de formato: sigue el 10)
- **Pedido por Whisper** (2 ideas):
  1. **Vista «Linaje»** (`components/Lineage.tsx`), en el rail entre «Línea de tiempo» y «Panorama» (`RailView`
     «lineage», `Main {kind:"lineage", focus}`), y botón **«Ver linaje»** en la ficha (`PersonView.onShowLineage`).
     Buscador por nombre y aka (primero los del árbol con más relaciones); **hasta 5 generaciones arriba** (gurus) y
     **hasta 10 abajo** (discípulos); Todas / Dīkṣā / Śikṣā (`lineOfKind`). Relaciones = el sitio en el árbol
     (`tree.parent`) + los otros gurus (`links`), sin familia. Dibujo con **dagre** de arriba abajo (`minlen` = salto
     de generaciones), etiquetas ↑n / Centro / ↓n a la izquierda. **Dudas**: línea `disputed` con rayas largas y la
     caja del discípulo con borde discontinuo y «?»; cada línea con nota o discutida lleva un **número** en un círculo
     y su texto en el margen **«Notas y dudas»** (pasar el ratón ilumina los dos); casilla «Notas en las líneas».
     Clic = el linaje de esa persona; doble clic = su ficha; arrastrar y Ctrl+rueda como el Paramparā Tree. Tope 450
     personas (aviso). Preferencias en localStorage `bio.lineage*`. Estilos al final de `styles.css` («Linaje»).
  2. **Panel «Deidades»** entre Tīrthas y Biblioteca (Rail y pestañas del lateral, `DeityList` en `Sidebar.tsx`,
     icono Flower2): las fichas con la etiqueta fija **«Deidades»** (`DEITIES` / `isDeity` en `api.ts`) — una Deidad,
     no una persona (Śrī Rasikarāya #1305) —, fuera del Vaiṣṇava-maṇḍala; menú contextual «Llevar a / Sacar de
     «Deidades»»; abrir una Deidad lleva a su panel.
- Datos de la sesión (sin cambio de programa): Textos principales de 15 × 5 tandas de fichas fuera del árbol (tandas
  8–30, scripts `fN.json`, `fN/`, `fN-arbol.json`, `tanda-arbol.mjs`), separadas 1020, 1514, 893, 965, 1879; borradas
  las 7 fichas vacías de la importación y #545 (una secta).

### Novedades de la 0.13.0 (07-11-2026) — formato de BD 10: textos y galería de los tīrthas
- **Pedido por Whisper** (4 ideas + 1):
  1. El **texto de la ficha** (Texto principal o el único texto) sale **plegado**: solo su cabecera, con «Leer el texto»
     (o clic en el título / la flecha) para abrirlo. Se vuelve a plegar al cambiar de ficha (`textOpen` en `PersonView`).
  2. **Estrella** en la cabecera de ese texto: marcador sin abrir el lector (`onBookmark`, el mismo de `App.tsx`).
  3. **Textos de un tīrtha**: sección «Textos» en la página del lugar, cada uno con título y texto (Markdown, los
     nombres de sus personas enlazados), «Añadir texto…», lápiz y papelera. Tabla **`place_texts`**; van dentro de
     `PlaceFields.texts` (`Option`: `None` = no tocarlos, para scripts y versiones antiguas), así que se guardan con
     el lugar y entran en sus **versiones**.
  4. **Galería de un tīrtha** (más fotos, como la de las fichas): tabla **`place_images`**, `/placeimage/<id>`,
     «Usar como foto principal del lugar» (la anterior pasa a la galería).
  5. Lateral de la Guru Paramparā: un guru con **más de 4 discípulos de dīkṣā que tienen discípulos propios** los
     lleva a una carpeta **«Dīkṣā»** (además de «Discípulos» para los que no tienen). Bhaktisiddhānta: Discípulos 16,
     Dīkṣā 6. Arrastrar a la carpeta = discípulo de dīkṣā.
- **DATA_VERSION 10** (tablas nuevas vacías al abrir; un programa 0.12.x ya no abre la BD).

### Novedades de la 0.12.8 (06-11-2026) — apartado «Poetas» en el lateral de Vaiṣṇavas
- **Pedido por Whisper**: los poetas vaiṣṇavas (padakartās) sin guru claro llevan la etiqueta fija **«Poetas»**
  (`POETS` / `isPoet` en `api.ts`, como «Homónimos»). Fuera del árbol salen en su propio grupo **«Poetas»** del lateral,
  entre «Vaiṣṇava-maṇḍala» y los libros (cerrado al abrir la app), y no en el Vaiṣṇava-maṇḍala. Clic derecho en una
  ficha: «Llevar a “Poetas”» / «Sacar de “Poetas”». Si se coloca en el árbol, sale sola del grupo. Sin cambio de formato.
- Datos (scripts en `scripts/datos/`): tanda 1 de las fichas fuera del árbol, **336** colocadas bajo el guru o la rama
  que nombra su texto (`fuera-plan.mjs` + `colocar.mjs`: Rasikānanda, Narottama, Śrīnivāsa y su familia, Śyāmānanda,
  ramas de Caitanya, Nityānanda y Advaita); **79 poetas** con la etiqueta (`poetas-plan.mjs`, revisado a mano,
  `poetas.json`, `poetas.mjs`); grupo 7 (Madhva y Rāmānuja).

### Novedades de la 0.12.7 (06-11-2026) — elegir el guru en la ficha la coloca en el árbol
- **Pedido por Whisper**: una ficha fuera del árbol que ya tenía escrito su guru (p. ej. «Śrīnivāsa Ācārya») no se
  podía poner bajo él desde «Editar ficha»: al elegirlo de la lista no salía «Al guardar, … pasa a discípulo de …» ni
  el tipo de relación. Ahora el guru **elegido a mano** de la lista cuenta siempre (`guruPick` en `PersonDialog`,
  `Dialogs.tsx`), salvo que ya esté debajo de él.
- Datos (scripts en `scripts/datos/`): grupos 3 y 4 del Abhidhāna (Mādhavendra Purī y los sannyāsīs; Haridāsa Ṭhākura,
  Narahari Sarakāra, Śivānanda Sena, Vāsudeva Ghoṣa, Vakreśvara, Gopāla Guru, Vaṁśīvadana, Kavi Karṇapūra, Rāghava,
  Prabodhānanda); **125 fichas** fuera del árbol puestas bajo el guru que tenían escrito (`colocar-plan.mjs`,
  `colocar.mjs`); uniones: Vyāsatīrtha, Jayatīrtha, Govinda Ghoṣa, Devakīnandana, Kāśīśvara Paṇḍita.

### Novedades de la 0.12.6 (06-11-2026) — carpeta «Discípulos» en la Guru Paramparā
- **Pedido por Whisper**: en la Guru Paramparā lateral, un guru con **más de 4 discípulos** directos enseña los que
  **no tienen discípulos propios** dentro de una carpeta **«Discípulos»** (cerrada al principio, aparte de «Pārṣadas»
  y «Śikṣā»); los que tienen discípulos siguen a la vista bajo el guru. También en las vistas Dīkṣā / Śikṣā.
  «Expandir todo» y «Mostrar en el árbol» la abren; arrastrar a ella deja la relación (pārṣada / śikṣā → dīkṣā).
- Código: `Sidebar.tsx` (`MANY_DISCIPLES = 4`, `FolderKind` «disciples», en `walk` y en `expandAll`), textos
  `treeFolder.disciples` y `treeFolderHint.disciples` en `i18n.ts`.
- Datos (scripts en `scripts/datos/`, `grupo2*`): grupo 2 del Abhidhāna, la rama de Gadādhara Paṇḍita — 13 textos
  principales, 27 fichas de su rama puestas bajo él, Jayarāma Tarkālaṅkāra fuera (su maestro fue el lógico Gadādhara),
  Kavivallabha dāsa (#722, antes «Keśivallabha») bajo un Uddhava discípulo de Narahari, dos uniones de Vāṇīnātha.

### Novedades de la 0.12.5 (06-11-2026) — «Plegar hacia atrás» en la Guru Paramparā
- **Pedido por Whisper**: botón derecho sobre alguien de la Guru Paramparā lateral con dos o más gurus encima →
  **«Plegar hacia atrás»**: el árbol enseña el primero de la línea (Lord Kṛṣṇa), una fila «⋯ N más arriba ⋯» (al pasar
  el ratón, los nombres plegados) y debajo esa persona con sus discípulos. Un clic en «⋯» o en la flecha del primero,
  «Expandir/Plegar todo» o «Mostrar en el árbol» (de alguien que no está debajo) vuelven a todo el camino.
- Código: `App.tsx` (la opción solo sale si la fila tiene `data-back`; manda el evento `bio:tree-back`), `Sidebar.tsx`
  (estado `back`, guardado en localStorage `bio.sideTreeBack`; filas `type: "skip"`, clase `.tree-skip`), textos
  `collapseBack`, `treeSkipped`, `treeSkippedHint` en `i18n.ts`.
- **Datos (06-11, en la BD de Whisper):** rama nueva bajo Lord Kṛṣṇa «Other Vaiṣṇava lines (guru not in the
  Paramparā)» (#2027) y unos 40 «huérfanos» colocados bajo su guru (`otras-lineas*.json/.mjs`, `jagannatha-1828.mjs`:
  Jagannātha dāsa Bābājī — dīkṣā de Jagadānanda #2028, veśa de Madhusūdana #1848); uniones Jñāneśvara (622→1975) y
  Narahari Cakravartī (328→977); **grupo 1 del Abhidhāna** (Mahāprabhu y Nityānanda: texto principal, `grupo1*`; el
  libro de 383 KB que estaba dentro del texto de Nityānanda pasó a «Libros», doc 3411).

### Novedades de la 0.12.4 (06-11-2026) — enlaces a archivos en las notas
- **Pedido por Whisper** (para abrir el PDF de un libro desde la ficha): en las notas, una línea que sea una ruta del
  PC (`E:\…\libro.pdf`, `\\servidor\…`, `file:///…`, con o sin comillas) sale como enlace y se abre con su programa
  (`open_external` → `open_path`). También `[palabra](<ruta o web>)` y `[palabra](https://…)`: se ve solo la palabra.
  Código: `noteLinks` / `WebLinks` en `PersonView.tsx` (sirve también para las notas de los Tīrthas).
- En «Editar ficha», botón **«Enlazar…»** junto a «Notas» (`NotesEditor` en `Dialogs.tsx`): seleccionar la palabra,
  «Elegir archivo…» (o pegar la ruta / web) → «Crear enlace» escribe `[palabra](<ruta>)`. Textos `link*` y
  `notesHint` en `i18n.ts`; estilos `.notes-head`, `.link-maker`.
- **Datos (06-11, en la BD de Whisper):** Bhaktivinoda 3 y 4 (discípulos de Bhaktisiddhānta y de Keśava, con texto
  principal y fechas del calendario), libros recopilatorios repartidos en las fichas (`libros-saints.json`,
  `libros-acaryas.json` con `nit3-split.mjs`), `sindup.mjs --ficha` (quita lo que ya cuentan otros textos de la
  misma ficha), Sanatkumāra-saṁhitā pasada a libro, Raghunātha dāsa Gosvāmī sacado de la ficha #1207. Detalle en CONTINUAR.md.

### Novedades de la 0.12.3 (05-11-2026) — ir a una ficha por su número
- **Pedido por Whisper** (para ir a las fichas repetidas que Claude le nombra): en «Filtrar personas…», `#1139` (o
  `1139`) enseña solo esa ficha, sin mirar las etiquetas (`Sidebar.tsx`, en `shown`). La cabecera de cada ficha
  muestra su número en gris junto al nombre («Puruṣottama Ṭhākura #1139»; `PersonView.tsx`, `.record-number`,
  textos `recordNumberHint` / `filterPersonsHint`). Al hablar con Whisper: nombrar las fichas como «#1139».
- **Datos (05-11, en la BD de Whisper):** los doce gopālas y el círculo de Nityānanda con texto principal
  (`scripts/datos/nityananda1–4.json` + carpetas). Script nuevo `nit3-split.mjs <plan.json>`: corta trozos de un
  texto por el texto exacto (aunque estén en la misma línea) y los lleva a su ficha; separadas así Gaṅgā Devī,
  Mādhava Ācārya, Padmāvatī, otras Jāhnavās, Śrīdhara Svāmī (de Śrīdhara Brahmacārī). `tithi.mjs <puerto> fechas`
  da el mes y tithi de un día del calendario (comando `upcoming`). Fichas nuevas 1987–1996.

### Novedades de la 0.12.2 (05-11-2026) — las fichas primero en la búsqueda
- `search.rs` `order_by` (orden «Relevancia»): primero los textos de fichas del árbol (como antes), luego los de
  las demás fichas (`d.person_id IS NULL`) y al final los libros sin ficha, aunque coincidan más. Prueba
  `record_texts_before_books`.
- **Datos (05-11, en la BD de Whisper, no en el programa):** la Biblioteca tiene ahora las colecciones «Fichas»
  (todo texto con ficha; desaparecen «Obsidian Biografías» y «Calibre»), «Texto principal», «Libros» (17 textos
  sin ficha) y «Mis textos» (`scripts/datos/biblioteca-ordenar.mjs`); 9 copias exactas a la papelera. Fichas que
  mezclaban personas separadas con `govinda-split.mjs <plan.json>`: Govinda (420), Haridāsa (476), Jagadānanda
  Ṭhākura (525). Libros que eran fichas: `libros-sin-ficha.mjs`. Grupos Purī 1–3 con texto principal.

### Novedades de la 0.12.1 (05-11-2026) — la Guru Paramparā de la barra lateral, más ordenada
- **Carpetas «Pārṣadas» y «Śikṣā»** bajo cada guru (`Sidebar.tsx`: `FOLDERS`, `folderOf`, filas
  `type: "folder"`): sus asociados y sus discípulos de śikṣā/vāṇī **sin discípulos propios** (los que tienen
  rama siguen a la vista: Mahāprabhu es śikṣā de Lord Kṛṣṇa) van en una carpeta **justo debajo del guru**,
  cerrada al empezar (abiertas en localStorage `bio.treeFoldersOpen`). Solo es cómo se ve: nada en la BD.
  Soltar a alguien en una carpeta (o junto a uno de dentro) abre «¿Cómo se relacionan?» (`RelateDialog`, prop
  `as`) con esa relación marcada; mismo guru → sin «quitar del guru anterior». App `movePerson(id, place, as)`.
- **Interruptor «Todo / Dīkṣā / Śikṣā»** encima de la lista (`bio.sideTreeLine`): en Dīkṣā / Śikṣā cada uno va
  bajo su guru de esa línea (`arrange` exportado de `TreeView.tsx`), sin carpetas y sin arrastrar; «Ver en el
  árbol» de una ficha que no está en esa línea vuelve a «Todo».
- **«Expandir todo» / «Plegar todo»** (en «Todo» abre/cierra también las carpetas).

### Novedades de la 0.12.0 (04-11-2026, **publicada en GitHub**) — el árbol como un árbol impreso
- **Formato 9** (`DATA_VERSION 9`): `person_tree.grp` (grupo en que se dibuja: «Pañca-tattva»…),
  `person_tree.note/.disputed` y `person_links.note/.disputed` (palabra en la línea, «las fuentes no
  coinciden»); `person_links.kind` puede ser **`family`** (guru_id = el pariente mayor; note = cómo: «son»,
  «wife»). Las líneas de familia van aparte de los gurus: `store::set_family` (no las toca `set_links`,
  `relate` las ignora, `check.rs` las salta). Al mover una ficha bajo otro guru se borra la nota de la línea
  vieja. Comandos nuevos: `set_tree_group`, `set_line_info`, `set_family`, `save_tree_svg`. `api.listPersons`
  separa `links` (gurus) y `family`. Prueba `group_note_disputed_family` y `format_8_tree_gets_group_note_disputed`.
- **Paramparā Tree** (`TreeView.tsx`): botón **«De izquierda a derecha / De arriba abajo»** (localStorage
  `bio.treeDir`). De arriba abajo: `treeLayoutTB.ts` con **dagre 1.1.4** (npm, `@dagrejs/dagre`): grupos en un
  recuadro ajustado a sus miembros, los discípulos hoja de un guru (≥ 4, sin grupo ni otras líneas) en una
  **lista**, y las **cadenas** de un guru – un discípulo (Madhva → Padmanābha → …) en una caja. Líneas:
  continua dīkṣā, rayas śikṣā, **rayas largas + «?» discutida**, **verde de puntos familia**, palabras de las
  notas en la línea. Las líneas de los otros gurus se ven siempre (tenues, 35 %) y el deslizador las resalta.
  **«Exportar (SVG)»**: el dibujo tal cual, con los colores escritos (se abre en el navegador; PDF desde allí).
- **Ficha:** botón **«Ver en el árbol»** (App `main.focus`): abre el árbol dibujado con la ficha en el centro,
  resaltada 6 s (si no está en la vista de línea, pasa a «Todo»). **Al guardar una ficha**, los otros gurus
  escritos en «Guru» que están en el árbol se añaden como líneas (`gurusWithKind` en `Dialogs.tsx`: el
  paréntesis da el tipo — «(śikṣā)», «(dīkṣā)», «(sannyāsa)», «(veśa)», «(vāṇī)»; sin paréntesis:
  «discípulo sin especificar»), salvo los quitados a mano en «Otros gurus en el árbol».

### Novedades de la 0.11.4 (04-11-2026, **publicada en GitHub**) — «Texto principal»
- Colección **«Texto principal»**: si una ficha tiene un texto en ella, la ficha lo lee entero como libro y
  los demás textos van en «Otras versiones (N)». Los títulos largos del índice ya no se cortan.
- Sin cambio de formato (DATA_VERSION 8). Datos de los Seis Gosvāmīs: `scripts/datos/gosvamis*` +
  `scripts/datos/textoprincipal.mjs` (aplicar en la BD real tras instalar; ver CONTINUAR.md).

### Novedades de la 0.11.3 (04-11-2026, **publicada en GitHub**) — leer como un libro, satélite guardado en el PC
- Ficha de un solo texto: todo seguido como un libro (Literata 18 px, ~68ch, justificado, citas en cursiva,
  «❦ v.2 ❦» entre versiones) con índice «En este texto» a la izquierda; fuera tarjetas y «Leer todo».
- Mapa satélite: teselas guardadas en «biodata-mapa.db» (`tiles.rs`, protocolo `bio` asíncrono), sin
  parpadeo al acercar. Solo el estilo Windows 11. Detalle en §7 («✔ 1.º HECHO»). Formato 8 sin cambios.
- Enlazar un nombre a mano (`[[Nombre#ficha-ID|texto]]`), «Crear ficha con este texto» (el trozo a Notas y
  fuera del texto) y arreglo de `find_fragment` (cortaba desde una entrada anterior que empezaba igual).

### Novedades de la 0.11.0 (04-11-2026) — **Tīrthas**, satélite, Inicio nuevo — **DATA_VERSION 8**
- **Tīrthas** (lugares santos): tablas `places`, `place_persons` (formato 7) y `place_photos` (formato 8).
  Botón propio en el lateral; página de cada lugar (dónde está, qué hay, fuente, personas por relación
  —Śrīpāṭa, Samādhi, Āvirbhāva-sthāna, Vāsa-sthāna, Otros— con explicación al pasar el ratón; fichas que
  lo nombran en «Lugar»; **foto**); tarjeta «Tīrthas» en cada ficha. 50 lugares en la BD de Whisper
  (tandas 1–4 de `scripts/datos/lugares-N.json`, sacados del Abhidhāna); la tanda 5 (Purī) y la ficha de
  Kāśī Miśra (`kasi-misra.mjs`) se aplicaron tras actualizar Whisper a la 0.11.0 (copia «antes de Puri
  y Kasi Misra»): **62 tīrthas**, ficha 1952 Kāśī Miśra (sin discípulos: en la BD de Whisper aún hay tres
  Pratāparudra iguales —278, 1111, 1854—, sin unir ni marcadas como distintas).
- Mapa: «Dibujo / Satélite» (teselas Esri), mapa «Vraja de cerca», punto elegido en rojo, clic = acercar
  a los vecinos (≤10 km o pegados), doble clic = bajar a las fichas, zoom hasta ~1 km.
- Inicio: «Hoy», Seguir leyendo, Marcadores, «Del día»; cifras en Panorama › Estado. Lateral:
  «Paramparā Tree», «Vaiṣṇavas», «Tīrthas». Tarjetas de la ficha sin huecos.
- (0.10.0–0.10.6 fueron instaladores de prueba en el PC de Whisper, sin publicar.)

### Novedades de la 0.9.1 (03-11-2026) — foco en la **Guru Paramparā**, mapa con fondo
- **Mapa dibujado, sin internet** en Panorama › Mapa: tierra, mar, ríos (Gaṅgā, Yamunā…, con nombre),
  lagos, fronteras y estados de India/Bangladés (`components/mapData.ts`, generado de Natural Earth 10m
  con `scratchpad/geo/make.js`: simplificado, recortado a 72.5–95 E / 16.5–32 N, coordenadas en
  centésimas de grado codificadas por diferencias). **Zoom** con la rueda, doble clic y botones
  ＋ / − / encuadrar; arrastrar para moverse (`MAX_ZOOM` 10; nombres de lugares desde ×2.5).
- La app **se centra en la Guru Paramparā** sin quitar a nadie: Panorama empieza en «Guru Paramparā»;
  la búsqueda y el filtro ponen primero las fichas del árbol (`search.rs`: `IN_TREE`, columna `tree`
  en `Hit`/`PersonHit`) con un punto naranja; «Otros vaiṣṇavas» se abre plegado; sello
  «Guru Paramparā» encima del nombre en la ficha (lleva al árbol).
- «Sin tipo» en Discípulos → «Sin especificar».
- Arreglo: «Mover a otra ficha» fallaba con trozos de 7 a 11 palabras (`find_fragment`; con prueba).
- Sin cambios en el formato de la base de datos (DATA_VERSION 6).

### Novedades de la 0.9.0 (02-11-2026) — **Panorama**
- Vista nueva **Panorama** (barra de la izquierda y botón en Inicio; `Panorama.tsx`, datos de
  `overview.rs` → orden `overview`), con «Todas / Guru Paramparā / Vaiṣṇava-maṇḍala» y pestañas:
  - **Estado**: % de fichas con año, aparición, desaparición, día vaiṣṇava, guru, discípulos, lugar,
    obras, notas, texto, foto; cada barra abre la lista de las que lo tienen pendiente; fichas por siglo.
  - **Mapa**: lugares sagrados de la casilla «Lugar» (`PLACES`: ~40 con coordenadas y formas de
    escribirlos), mapa del norte de la India + «Bengala de cerca»; punto → quién; lista de lugares.
  - **Ramas**: guru con más discípulos directos, total debajo y generaciones.
  - **Año vaiṣṇava**: apariciones y desapariciones por mes vaiṣṇava, con su tithi. El día sale del
    **calendario .ics** de Whisper si lo tiene (`calendar::person_days` + `calendar::day`), si no del texto.
  - **Obras**: la casilla «Obras» por siglo.
- En cada ficha, **«Coincidieron en vida»**: las fichas de la Guru Paramparā cuya vida se cruza con la
  suya (de `timeline`; una vida con un solo año se toma de 60 años).
- En la copia de pruebas (Guru Paramparā, 262 fichas): 13 % con algún año, 98 % con guru, 55 % con
  lugar; 60 con día vaiṣṇava (37 sin el calendario). Ideas: más lugares en `PLACES`; rellenar años.

### Novedades de la 0.8.5 (02-11-2026)
- Ajustes › Revisar: al abrir una ficha o un texto desde Ajustes sale abajo **«← Volver a Ajustes ›
  Revisar»** (`backTo` en `App.tsx`; `onOpenPerson(id, tab)` en `Settings.tsx`), y la comprobación
  sigue como se dejó (`lastCheck` en `Review.tsx`: resultado, «solo árbol» y grupos abiertos); el
  botón dice «Comprobar otra vez».
- En «Su guru no lo tiene en Discípulos» / «Su discípulo no lo tiene en Guru», cada línea tiene
  **«＋ Escribirlo también en …»** (`store::complete_back(id, other)`: añade el nombre en la otra ficha,
  con su «(śikṣā)»… si lo llevaba; versión guardada). **Uno a uno a propósito**: hacerlo para todos de
  golpe se probó en una copia y metía errores (a Mahāprabhu le ponía como gurus a Gaṅgā Dāsa, Murāri
  Gupta…; a Narottama, Nārāyaṇī Dāsī, Vasanta Rāya…) porque los campos escritos a mano o por la IA no
  siempre son correctos.

### Novedades de la 0.8.4 (02-11-2026)
- Los nombres largos de guru / discípulos se parten dentro de su tarjeta (`.facts dd .name-link`
  tenía `white-space: nowrap`); medido de 1000 a 2000 px.

### Novedades de la 0.8.3 (02-11-2026)
- **Guru por tipo** en la ficha (idea de Whisper): «Guru de dīkṣā», «Guru de śikṣā», «Guru de sannyāsa»,
  «Guru por vāṇī», «Guru de bābājī veśa», «Asociado de», y «Guru» para lo escrito sin tipo. Salen del
  árbol (guru con el que cuelga + «otros gurus») y de lo escrito en la ficha («(śikṣā)»…), sin repetir
  (`looseName`: sin Śrī, sin la «a» final, dos primeras palabras). **Discípulos** en una fila ancha
  abajo, como Notas, agrupados por tipo con cuántos hay (del árbol: hijos y fichas que lo tienen como
  «otro guru»; y lo escrito). `splitList` parte por comas fuera de paréntesis. Solo forma de mostrar.
- La barra de arriba ya no esconde Ajustes en ventanas estrechas: el cuadro de búsqueda cede primero
  (`.topbar .searchbox { min-width: 140px }`, `.top-actions { flex-shrink: 0 }`); sin el nombre de la
  app por debajo de 1360 px; sin el orden de resultados ni el botón de idioma por debajo de 860 px.
  Medido de 640 a 1500 px (la ventana no baja de 900).

### Novedades de la 0.8.2 (02-11-2026)
- Filtro de Personas: primero las fichas que **se llaman** así; debajo, «Lo nombran en sus datos» (las
  que solo lo mencionan); la lista vuelve arriba al escribir.
- La comprobación de datos, el calendario y la línea de tiempo distinguen nombres que solo cambian en el
  título («Śrīnivāsa Ācārya» / «Śrīnivāsa Ṭhākura»): primero se busca el nombre completo exacto.

### Novedades de la 0.8.1 (02-11-2026)
- **Deshacer la unión** de fichas: aviso «Acabas de unir aquí: … · Deshacer la unión» durante una hora y,
  siempre, en el menú «⋯» de la ficha.
- «Otros vaiṣṇavas» y «Homónimos» son un solo grupo, **«Vaiṣṇava-maṇḍala»** (nombre elegido por
  Whisper), ordenado por nombre: los del mismo nombre van juntos con un subtítulo.

### Novedades de la 0.8.0 (02-11-2026)
- **Tarjetas** en el texto de la ficha: cuando el texto junta varias personas del mismo nombre
  (subtítulos «## BALARĀMA DĀS» repetidos) o varias partes unidas, cada entrada es una tarjeta, todas a
  la vista: 250 letras y «Leer todo» la abre ahí mismo; «Abrir todo / Cerrar todo»; lápiz por tarjeta;
  «igual que la entrada N» si el texto está repetido; papelera por tarjeta para borrar solo esa entrada.

### Novedades de la 0.7.9 (02-11-2026)
- La búsqueda principal busca también en los datos de las fichas (notas, fechas, lugar, obras…):
  arriba de los resultados, «Fichas que lo dicen» (5 a la vista, «Ver las N fichas», hasta 100).
  Es la preparación para pasar los textos cortos (≤ 500 B) a Notas sin perder la búsqueda.

### Novedades de la 0.7.8 (02-11-2026)
- Texto dentro de la ficha: la barra (título, partes) se queda fija arriba al leer; no salen las
  primeras líneas que solo repiten el nombre; botón «↑ Arriba»; índice de subtítulos al lado (solo si
  hay 3 o más de verdad: hoy casi ningún texto los tiene).
- «Homónimos» se ve siempre, aunque esté vacía.
- Ajustes › Revisar › «Marcadas como “No son la misma persona”»: deshacer la X con una flecha.

### Novedades de la 0.7.7 (02-11-2026)
- Carpeta **«Homónimos»** en el panel Personas (personas distintas con el mismo nombre: Haridāsa,
  Jagannātha, Govinda…), agrupada por nombre; cuadradito en cada ficha parecida, «Todas a Homónimos»
  y botón derecho › «Mandar a / Sacar de Homónimos». Ya no salen en rojo.
- Rojo de las fichas quizá repetidas también en el árbol dibujado.
- Al mover un trozo a otra ficha, el título propuesto es la primera línea del trozo.

### Novedades de la 0.7.6 (02-11-2026)
- Botón «Unir sus textos en uno solo» junto al título «Textos» de la ficha; X en cada ficha parecida.

### Novedades de la 0.7.5 (02-11-2026)
- «Mover a otra ficha…» un trozo de texto seleccionado; «No son la misma persona» en la ficha.

### Novedades de la 0.7.4 (02-11-2026)
- Árbol hondo: los nombres siempre a la vista; tipos śikṣā por vāṇī, sannyāsa y bābājī veśa; el árbol
  pasa a las fichas; fichas quizá repetidas en rojo; «Colorear su línea hasta arriba»; otros gurus
  fuera del árbol; «Comprobar los datos»; enlaces web en las notas (§7, «Hecho el 02-11-2026»).

### Novedades de la 0.7.3 (01-11-2026)
- Marcas de colores con doble clic en el árbol (§7, punto 10).
- Árbol dibujado: «Todo · Línea de dīkṣā · Línea de śikṣā» (§7, punto 11).

### Novedades de la 0.7.2 (01-11-2026)
- Árbol dibujado: acercar / alejar (botones, Ctrl + rueda), «Ver el árbol entero» y arrastrar el
  fondo para moverse; el árbol tiene su propio recuadro (§7, punto 9).

### Novedades de la 0.7.1 (01-11-2026)
- Árboles: primero los discípulos sin discípulos, después los que siguen la línea (§7, punto 7).
- Ficha: datos en tres columnas, Guru / Discípulos · Aparición / Desaparición · Lugar / Obras
  (§7, punto 8); los nombres largos del guru ya no se salen de la tarjeta.

### Novedades de la 0.7.0 (01-11-2026) — **DATA_VERSION 6**
- **Varios gurus en el árbol**: tabla `person_links` (gurus de śikṣā / asociados además del guru
  bajo el que está la ficha). Editar ficha › «Otros gurus en el árbol (śikṣā)»; «+ śikṣā» en el panel;
  líneas extra en el árbol dibujado con el **deslizador Dīkṣā ↔ Śikṣā** (idea de Whisper). Detalle
  en §7, punto 5. La 0.6.x no abre una base de datos de formato 6.

### Novedades de la 0.6.2 (01-11-2026)
- El tipo de relación se ve **siempre** (lo pidió Whisper): etiqueta «dīkṣā» / «śikṣā» / «pārṣada»
  junto a cada discípulo en el árbol del panel (śikṣā y pārṣada en el color de acento) y en el árbol
  dibujado (`TreeView.tsx`: etiqueta en el cuadro y línea de rayas / puntos como en el panel).
  Nota: el 01-11-2026 las 46 relaciones de la BD eran dīkṣā; no se había perdido nada.

### Novedades de la 0.6.1 (01-11-2026)
- «Rellenar fichas con IA»: **el modelo se elige** en Ajustes › Rellenar fichas (meta `ai_model`);
  por defecto **`qwen3.5:4b`** (el doble de rápido que `qwen2.5:7b` y sin inventar; ver §7).
  Al cambiar de modelo las fichas se vuelven a leer (el hash incluye el nombre del modelo).
- `ai::keep`: lugar, guru, discípulos y obras se aceptan sin frase de prueba si el nombre está
  en el texto; fechas y notas siguen necesitándola; una edad («106 years old») no es una fecha.

### Novedades de la 0.6.0 (01-11-2026; DATA_VERSION sigue en 5)
- **Estilo «Windows 11»** (`data-skin="fluent"`), inspirado en K-Desktop; **es el estilo por defecto**
  (al actualizar se cambia una vez, `bio.skinFluentOnce`; luego se respeta lo que elija el usuario).
  Acento amarillo `#f5c542` con letra oscura (`--on-accent`); «VS Code» y «Clásico» siguen en Ajustes.
- Barra de la izquierda (`components/Rail.tsx`): Inicio, Calendario, Guru Paramparā, Línea de tiempo;
  paneles Personas / Biblioteca / Marcadores / Historial; Ajustes y Ayuda abajo. Solo iconos con
  ventana < 1200 px.
- **Calendario** con página propia (90 días, todos los eventos).
- **Ajustes** a pantalla completa: secciones con icono y explicación, bloques con filas
  (`Card` / `Row` en `Settings.tsx`; en los otros estilos se ven como antes pero en filas).
- Ficha, lector, Inicio, resultados, menús y diálogos en tarjetas, títulos en letra normal.

### Novedades de la 0.5.2 (01-11-2026) — **DATA_VERSION 5**
- **Tipo de relación en el árbol** (`person_tree.kind`: `diksa` por defecto | `siksa` | `associate`;
  `db::init_schema` añade la columna a los archivos viejos; `store::set_tree_kind`, comando
  `set_tree_kind`). Editar ficha › «En el árbol, con su guru» (si la ficha está en el árbol o va a
  estarlo). En la barra lateral: línea continua / de rayas / de puntos hasta su guru y etiqueta
  «śikṣā» / «pārṣada» a la derecha. Mover la ficha conserva su tipo. Motivo: el usuario quiere que
  los asociados de Mahāprabhu (Śrīvāsa, Svarūpa Dāmodara…) no parezcan discípulos iniciados. **La
  colocación de cada uno la decide el usuario.** Pendiente: el árbol dibujado (TreeView.tsx) aún no
  distingue los tipos.
- **Guru ↔ discípulo en las dos fichas** (`store::relate`, comando `relate`): al soltar una ficha bajo
  otro guru (encima o antes/después de un discípulo de otro guru) sale `RelateDialog` (dīkṣā / śikṣā /
  asociado + «quitarlo de los discípulos de su guru anterior», marcada). Escribe el guru en la ficha
  del discípulo («X (dīkṣā)» si ya había otro, «X (śikṣā)»), el discípulo en «Discípulos» del guru
  («Y (śikṣā)»), y con la casilla quita a ambos lados al guru anterior. Un asociado no se escribe.
  Reconoce el nombre aunque esté escrito distinto (plegado o `PersonIndex::find`): no lo repite.
  Desde Editar ficha y «Paramparā…» solo **añade** en la otra ficha (no quita nada). Cada ficha guarda
  su versión anterior (`update_person`).
- **Cronologías de la biblioteca → línea de tiempo y Rellenar fichas** (`chronicle.rs`, comando
  `chronicle`). Se leen **del texto cada vez** (nada se copia; sin cambio de formato): un texto con ≥ 20
  entradas «1534 AD / 1456 S' Jaiṣṭha--…» o «1455 S Pansi … (1533 AD).» es una cronología (hoy solo el
  **Vaiṣṇava Digdarśanī**, texto 2155). Lo de antes de «--» (≤ 45 letras) es el día lunar. Si el año AD y
  el Śaka (+78) no cuadran, gana el que encaja con la entrada anterior (el libro tiene erratas en los
  dos). Nacimiento / desaparición: «Birth of X», «disappearance / passing of X», «X passes away / is
  born» al principio de la entrada; X → ficha con `find_person` (el principio más largo del nombre, o
  sin la primera palabra: «Gopāla Gaurīdāsa», «Yavana Haridāsa»). Repetidos (la lista y el relato del
  mismo suceso) → uno. En la copia: 757 sucesos, 244 nacimientos/desapariciones, 130 con ficha, < 1 s.
  Línea de tiempo: interruptor «Sucesos del Digdarśanī», año, día lunar, texto con nombres enlazados
  (`linkNames`), botón de la ficha y del libro (abre la sección). Rellenar fichas: fuente `chronicle`,
  valor «Jaiṣṭha, 1534 AD / 1456 Śaka (Digdarśanī)», solo si el campo está vacío; si el libro da dos
  fechas (Gopāla Bhaṭṭa: 1578 y 1585) salen las dos. Prueba real: `cargo test chronicle_real -- --ignored
  --nocapture` con `BIO_DB`.

### Novedades de la 0.5.1 (01-11-2026)
- **Líneas en el árbol de la Paramparā** (barra lateral): cada discípulo queda unido a su guru con
  ├ / └ y una línea │ baja por cada guru que tiene más discípulos debajo (`treeLines` en Sidebar.tsx,
  sangría `INDENT` = 16 px; estilos `.tree-lines` en styles.css).
- **Editar ficha › Guru / Discípulos vacíos**: se rellenan al abrir con los del árbol (antes la ficha
  los mostraba desde el árbol pero el campo estaba vacío y no se podían cambiar). Si se quita de la
  lista uno que está debajo en el árbol, avisa de que sigue ahí (para moverlo: ponerlo en los Discípulos
  de su guru, o arrastrarlo).
- **Editar ficha › Guru y Discípulos con la lista de fichas** (`NamesInput` en Dialogs.tsx): al
  escribir o pinchar en el campo sale la lista de todas las fichas (las de la Paramparā con el icono del
  árbol), filtrada por el nombre que se está escribiendo (lo que hay entre comas / punto y coma).
  En Discípulos se pueden elegir varios seguidos. Debajo avisa de lo que pasará al guardar, y al
  guardar: si **el primer guru** es una ficha y es nuevo, la ficha pasa en el árbol a su último
  discípulo (si el guru no estaba en la Paramparā, se añade al final); y cada **discípulo nuevo** que sea
  una ficha pasa a discípulo de esta (si esta no estaba en la Paramparā, se añade al final). Luego la
  marca en la barra lateral. Un nombre cuenta como ficha si se eligió de la lista o si es exactamente el
  nombre de una sola ficha. No cambia los campos de la otra ficha (el guru no recibe al discípulo en su
  campo «Discípulos»).
- **Rellenar fichas con IA local** (`ai.rs`, panel «Con IA local» en `components/Fill.tsx`): modelo
  **`qwen2.5:7b`** de Ollama (4,7 GB, cabe entero en la RTX 3050; descargado el 01-11-2026). Por cada ficha
  con texto (≥ 250 letras) y algún campo vacío manda sus textos (los más cortos primero, hasta 16.000
  letras; contexto 8192, respuesta ≤ 900 tokens, temperatura 0) con un esquema JSON de los campos vacíos
  `{value, evidence}`. Se descarta lo que dice «unknown / not mentioned…», lo que tiene una prueba
  (`evidence`) cuyas palabras no están en el texto (≥ 80 %), y lugar / guru / discípulos / obras cuyos
  nombres no están en el texto. Lo demás va a `fill::add(…, "ai", …)` (con `guru_id` si el guru es una
  ficha). Recuerda lo ya leído en la tabla `ai_read` de `biodata-propuestas.db` (hash de modelo + texto +
  campos pedidos): se puede parar y seguir. Comandos `ai_status / ai_start(limit) / ai_stop / ai_pull`,
  eventos `ai-progress / ai-done / ai-error / ai-pull / ai-pull-done`. Botones «Probar con 10 fichas» y
  «Leer todas las fichas» (991 fichas en la copia del 01-11-2026). Prueba suelta de una ficha:
  `cargo test ai_real -- --ignored --nocapture` con `BIO_DB=<copia>` y `BIO_ID=<id>` (sin `BIO_ID` lista
  candidatas).

### Novedades de la 0.5.0 (31-10-2026)
- **Biblioteca › botón derecho en una carpeta › «Mandar a la papelera…»**: todos sus textos (y los de
  sus subcarpetas) van a la Papelera (`store::trash_folder`, comando `trash_folder`); se recuperan
  en Ajustes › Papelera.
- **Buscar en el árbol**: cuadro «Buscar en el árbol…» arriba de la Biblioteca (carpetas y títulos;
  deja solo las ramas que coinciden, abiertas). Y **«Mostrar en el árbol»** en el botón derecho de un
  texto o una ficha: quita el filtro, abre las carpetas / los gurus de la Paramparā, baja hasta la
  fila y la hace parpadear (`Reveal` en Sidebar.tsx).
- **Ficha › «Paramparā…»** (también en el botón derecho de una ficha: «Lugar en la Guru Paramparā…»):
  dice dónde está ahora, sugiere los gurus escritos en su campo «guru» y permite elegir uno
  escribiendo su nombre → pasa a ser su último discípulo (`GuruDialog` en Dialogs.tsx). Si el guru no
  está en la Paramparā, se añade antes al final. También «Quitar de la Paramparā». Al terminar la
  marca en la barra lateral. Botón con la diana (al lado) = «Mostrar en el árbol» para arrastrarla.
- **Ajustes › Rellenar fichas** (`fill.rs`, `components/Fill.tsx`): propuestas para campos vacíos,
  que el usuario acepta (✓) o descarta (✕) una a una o «Aceptar las N que se ven». Fuentes:
  **calendario** (`calendar::person_days`: día lunar de la fecha del .ics, escrito «Viṣṇu Kṛṣṇa Aṣṭamī
  (Gauḍīya calendar)», que `parse_day` vuelve a leer) y **discípulos** (los nombres del campo
  «Discípulos» de las fichas de la Paramparā → guru de esas fichas; al aceptar, la ficha pasa al árbol
  bajo ese guru). Se guardan en **`biodata-propuestas.db`** junto a la BD (no es dato de la biblioteca;
  no va en copias): lo descartado no vuelve. Al aceptar, solo campos vacíos, con `update_person`
  (versión anterior). En una copia: 93 propuestas (88 fechas, 5 gurus).
  **Siguiente paso (pendiente, lo lanza el usuario):** fuente «ia» con un modelo local de Ollama que
  lea los textos de cada ficha y proponga fechas, lugar, guru, obras… con la frase de donde lo saca.
- **Ficha con un texto de varios apartados** (textos unidos): se ve como en el lector, un apartado
  cada vez con la barra ◀ lista ▶ «1 / 3»; el lápiz edita el apartado que se ve.
- 31-10-2026: **unidos los textos de la biblioteca real** a petición del usuario (166 fichas, 476
  textos, 12 repetidos fuera; 2.920 → 2.610 textos). Copia previa: «Gaudiya Vaisnavas DB antes de unir
  textos 2026-10-31 2324.db» en Documentos.
- Ajustes › Copias: ya no lista «biodata-significado.db» ni «biodata-propuestas.db» como copias.
- **Editar texto › Colección**: lista desplegable con las colecciones que hay + «Nueva colección…».
- **Ajustes › Copias de seguridad › Versiones anteriores**: cuántas hay y cuánto ocupan, y botón
  «Vaciar las versiones anteriores» (`store::clear_versions` + VACUUM, en segundo plano, con copia
  «… antes de vaciar versiones …»).
- **Actualizar sin bajar el instalador**: plugins `tauri-plugin-updater` y `tauri-plugin-process`.
  Si la release tiene `latest.json`, el aviso de la barra de estado y Ayuda › Buscar actualizaciones
  ofrecen «Actualizar ahora»: descarga el instalador firmado, lo instala en modo pasivo (sin preguntas)
  y vuelve a abrir la app. Si no (releases antiguas), como antes: abrir la descarga.
  La 0.4.2 instalada no tiene esto: **la 0.5.0 hay que instalarla a mano**; desde ella, las siguientes se
  instalan solas.
- **Arreglo importante: las confirmaciones no esperaban la respuesta.** El plugin de diálogos de Tauri
  cambia `window.confirm` por una función que devuelve una promesa; `if (!window.confirm(…)) return`
  la tomaba siempre por «sí» y hacía la acción antes de contestar (borrar ficha, vaciar la papelera,
  restaurar copia, reemplazar todo…). Ahora todas usan **`await ask(…)`** (`components/ui.tsx`).
  **No usar `window.confirm` directamente nunca.** (`window.prompt` sí es el normal y espera.)

### Novedades de la 0.4.2 (31-10-2026)
- **Un texto por ficha** (Ajustes › Copias de seguridad, y menú «…» de cada ficha: «Unir sus textos en uno
  solo»): `store::join_person_texts`, comando `join_texts` (con copia previa si es para todas). Cada
  ficha con ≥2 textos pasa a tener uno, título = nombre de la ficha, colección «Fichas»; cada texto
  anterior es un apartado `# título` y sus trozos se llaman «título · 2», «· 3» en el índice. PDF →
  `pdf_markdown`; un texto cuyas palabras ya están en otro apartado se deja fuera. Los anteriores van a
  la Papelera; los marcadores pasan al texto nuevo; la primera portada pasa a ser la foto de la ficha
  si no tenía. **Solo toca textos con ficha: Goswami Grantha (103, sin ficha) no se toca** — el
  usuario quiere revisarlo él (hay libros por capítulos). En una copia: 164 fichas, 472 textos, 3,7 s.

### Novedades de la 0.4.1 (31-10-2026)
- **Personas**: tras «Otros vaiṣṇavas», un grupo plegable por cada colección cuyos textos no son de
  ninguna ficha (p. ej. «BHAJAMS & KIRTANS», «Goswami Grantha»), con sus textos (`topics` en Sidebar.tsx;
  empiezan plegados: en `personGroups` se guarda la clave `col:…` al abrirlos).
- **Importar › «Guardar solo el texto (como nota Markdown)»** (marcado por defecto): no guarda el PDF
  ni la portada; el texto pasa por `extract::pdf_markdown` (quita «## p. N», las líneas repetidas en
  muchas páginas y los números de página; une párrafos cortados por el salto de página) y queda
  con kind `md`. La huella para duplicados se calcula antes de limpiar.
- **Ajustes › Copias de seguridad › Ocupar menos espacio** (`store::slim_library`, comando
  `slim_library`, en segundo plano con copia «… antes de ocupar menos …»): portadas a miniaturas
  JPEG de 480 px (crate `image`), texto de los PDF a Markdown (con versión anterior, kind → `md`) y
  quitar los PDF originales salvo los que no tienen texto (size < 200) y los de la papelera; luego
  VACUUM. Los Word originales se quedan. En una copia: 240 MB → 146 MB en 27 s (380 PDF; quedan
  54 MB de «versiones anteriores»).

### Novedades de la 0.4.0 (31-10-2026; DATA_VERSION sigue en 4)
- **Ajustes › Reemplazar › Buscar y reemplazar**: en textos, títulos y/o fichas; palabra completa,
  distinguir mayúsculas (si no, respeta las del texto: sri→Śrī, SRI→ŚRĪ), expresión regular ($1).
  «Ver los cambios» enseña los 300 primeros; «Reemplazar todo» hace antes una copia
  («Gaudiya Vaisnavas DB antes de reemplazar …db» en la carpeta de copias) y guarda la versión
  anterior de cada texto/ficha cambiados. Trabajo en segundo plano (fase «replace»).
- **Ajustes › Reemplazar › Diacríticos sánscritos**: lista las palabras sin diacríticos que tienen
  forma IAST conocida (Krishna/Krsna→Kṛṣṇa, Thakur→Ṭhākur, Vaishnavas→Vaiṣṇavas,
  Krsnadasa→Kṛṣṇadāsa). Las de «Diccionario» (sanskrit.rs) salen marcadas; las de «Biblioteca»
  (aprendidas de los textos con IAST, solo letras IAST válidas) sin marcar. Se pueden corregir.
  En la copia de prueba: 2.027 palabras, 1.957 marcadas → 332.836 cambios en ~20 s. La búsqueda no
  cambia (el plegado ignora los diacríticos) y los nombres de fichas siguen enlazando.
- **Búsqueda por significado** (botón «Significado» en la barra de búsqueda, Ajustes › Significado):
  necesita **Ollama** instalado (`winget install Ollama.Ollama`) y el modelo `embeddinggemma`
  (botón «Descargar el modelo» o `ollama pull embeddinggemma`). Prompts de EmbeddingGemma:
  documentos «title: … | text: …», preguntas «task: search result | query: …». ~21.000 trozos;
  con la RTX 3050 ~9 min la primera vez; luego solo lo nuevo (hash FNV de cada trozo). Se pone al
  día 60 s después de arrancar (si ya se preparó y Ollama responde) y después de cada reemplazo.
  Resultados: el mejor trozo de cada texto, 100 como mucho, con los mismos filtros.


La 0.3.1 solo cambia el nombre a **Gaudiya Vaisnavas DB** y lleva las copias automáticas a
Documentos (ver Historial). Novedades de la 0.3.0 (formato de base de datos 4):
- **Copias de seguridad** automáticas y **restaurar** desde Ajustes (ver punto 1).
- **Versiones anteriores** de cada texto y ficha (menú «…» del lector y de la ficha, y botón derecho):
  se guarda cómo estaba antes de cada cambio (una versión cada 10 min como mucho, las 30 últimas);
  volver a una versión también se puede deshacer.
- **Calendario vaiṣṇava** en Inicio: hoy y los próximos 30 días. El usuario sigue un calendario
  Gauḍīya que exporta en **.ics** (`gaudiya_calendar.ics`): se importa en Ajustes › General o
  arrastrándolo a la ventana, y **sus fechas mandan** (Ekādaśī, Pāraṇa, festivales, Āvirbhāva /
  Tirobhāva enlazados con las fichas por el nombre; si hay fichas repetidas, gana la de la Paramparā).
  Lo que no está en él se calcula (marcado ≈): tithi al amanecer en Māyāpur, leído de los campos
  Aparición / Desaparición. Ajustes muestra los nombres del calendario que no tienen ficha.
- **Ficha**: día lunar bajo las fechas; guru y discípulos como enlaces (también «Rupa Gosvami (diksa);…»),
  y si el campo está vacío, los de la Paramparā; **etiquetas** (filtro en la barra lateral);
  **galería de imágenes** (ampliar, usar como principal, quitar); exportar con sus textos; imprimir.
- **Ajustes › Revisar**: ayudante de **fichas repetidas** (57 grupos; uno a uno: unir / son distintas /
  saltar; nunca marca nada solo), **títulos dudosos** (renombrar ahí mismo) y **textos vacíos**.
  Los títulos «ÃTHE…» y en fuente Balaram se arreglan solos al abrir.
- **Línea de tiempo** y **árbol dibujado** de la Paramparā (botones en Inicio).
- Búsqueda: filtros **Solo Guru Paramparā** y **Notas / PDF / Word**.
- **Exportar todo a Markdown** (Ajustes › General): carpetas Fichas/ y Textos/ para Obsidian.
- **Aviso de versión nueva** (GitHub, una vez al día) y botón en Ayuda; abre la descarga del instalador.

Lo de antes:

- **Fichas**: nombre, otros nombres, aparición, desaparición, lugar, guru, discípulos, obras,
  notas y **una imagen** (pinchar en el cuadro grande; se guarda en `person_photos`).
- **Personas en dos grupos**: **Guru Paramparā** (árbol guru → discípulos, plegable) y
  **Otros vaiṣṇavas** (por orden alfabético). Se ordena **arrastrando con el ratón**: encima de una
  ficha = su discípulo; en el borde de arriba / abajo = antes / después; a «Otros vaiṣṇavas» = sacarla
  (sus discípulos suben a su lugar). También en el menú del botón derecho. Tabla `person_tree`
  (DATA_VERSION 3); al unir o borrar fichas el árbol se mantiene. La primera vez se rellena sola con
  la línea habitual desde Śrī Caitanya (`PARAMPARA` en `store.rs`, meta `parampara_seeded`;
  `seed_parampara_once` en `main.rs`, al arrancar y al terminar una importación, solo si ya hay fichas).
  El arrastre está hecho a mano (mousedown/mousemove): el arrastre del navegador no funciona porque
  Tauri lo usa para importar archivos.
- **Estilo de la app** (Ajustes › General): **«VS Code» por defecto** (colores Dark/Light Modern de
  VS Code, letra Segoe UI, esquinas rectas, sin degradados) o «Clásico (anterior)». Es solo CSS:
  bloque `data-skin="vscode"` al final de `styles.css`; `index.html` lo aplica antes de pintar.
- **Una ficha con un solo texto** lo muestra directamente; con varios, tarjetas.
- **Unir fichas** (sugiere nombres parecidos; nunca marca nada solo). Al unir, los textos y la
  imagen pasan a la ficha que queda y los nombres van a «otros nombres».
- **Nombres como enlaces**: si un texto menciona a alguien con ficha, el nombre se subraya y
  lleva a su ficha. Solo nombres de **2 o más palabras** (los de una, como «Yamuna» o «Rupa»,
  darían enlaces falsos), la primera vez que aparecen, y nunca la propia ficha del texto.
- **Lector** con tres estilos (Ajustes): **«Editor» por defecto** (Markdown visible como en
  VS Code: letra de ancho fijo, `##` azul, `código` naranja), Literata e Inter.
  Resaltado de la búsqueda, marcadores, índice de secciones, visor del **PDF original**.
- **Atrás / Adelante**: flechas de la barra superior, `Alt+←/→` y botones laterales del ratón;
  al volver a un texto se abre en la sección que se estaba leyendo.
- **Notas de Obsidian limpias**: sin `> [!example]` ni `>` (`text::strip_callouts`): el título del
  callout pasa a `## NOMBRE`. Se aplica al importar y se aplicó una vez a todo lo ya importado.
- **Importar** carpetas o archivos (también arrastrando a la ventana), **editar** textos y datos,
  **papelera**, **copia de seguridad**, español / inglés, tema claro / oscuro, ventana estrecha.

### Datos importados la primera vez (en este orden)
`Obsidian\Biografias` (1.810 notas en carpetas A–Z), `Vaisnava's Biographies` (Calibre, 388 PDF),
`Calibre\Yogi Library\Vaisnava's Biographies` (6), `Obsidian\Goswami Grantha\BIOGRAPH` (103 .DOC).
Resultado: 2.301 textos, 1.883 fichas, 7 duplicados omitidos, 0 fallos.

---

## C. Planes y sesiones antiguas

### ▶▶▶ Siguiente (después del 15-11-2026): las vidas de Nandgram Dham
Descargadas sin conexión las 161 vidas de <https://nandgramdham.org/acharyas/> (paramparā, Pañca-tattva, asociados,
Gosvāmīs, ācāryas posteriores y recientes; ~885 000 palabras con fuentes) en `O:\Gaudiya Vaisnavas DB\Nandgram Dham\`
(fuera del repositorio; `LEEME.md` allí): páginas HTML, textos Markdown limpios, `datos.json` (tabla «de un vistazo»),
imágenes con pie y origen. Scripts en `scripts/datos/nandgram/` (`bajar.mjs`, `convertir.mjs`, `imagenes.mjs`,
`casar.mjs`). Falta: casar cada vida con su ficha (revisar homónimos a mano), añadirla como texto «Nandgram Dham — …»
(colección «Nandgram Dham», con la dirección de la fuente), rellenar solo campos vacíos, y proponer sus imágenes como
foto de las fichas que no tienen. Detalle en CONTINUAR.md.

### ▶▶▶▶ IDEA (Whisper, 22-11-2026): «Versos» como un MOTOR DE BÚSQUEDA DE VERSOS — pendiente
- **Lo que quiere Whisper:** que la página «Versos» use TODA la biblioteca como base —los libros de Nārāyaṇa Mahārāja
  (120 ya dentro), SB, CC, BG, las charlas, la Anthology…— y encuentre cualquier verso, no solo los de la colección.
- **El fallo de hoy:** buscar «bhaktyā vihīnā aparādha» no da nada. El verso (Vṛndā-devī, «bhaktyā vihīnā aparādha-lakṣaiḥ
  kṣiptaś ca kāmādi-taraṅga-madhye…») está 23 veces en la biblioteca (2 charlas, 3 Anthology, 18 libros) pero 0 en «Versos»:
  esa colección es solo lo de Vedabase (SB, CC, BG, Īśo, NOI) + 74 versos del Ślokāmṛtam, y `Verses.tsx` busca solo ahí.
- **Qué hacer (a pensar con calma):** (1) construir un ÍNDICE DE VERSOS de todo el texto: detectar los versos en libros y
  charlas (bloques `::: verse`, líneas en cursiva o con `> `, varias líneas cortas seguidas, referencia al lado o bajo el
  verso) y quedarse, por cada verso distinto (texto plegado a–z), con su mejor escritura (la que más diacríticos tiene), su
  referencia y en qué textos sale (con enlace). (2) Que la búsqueda de Versos lea ese índice: por palabras con o sin
  diacríticos, también un trozo suelto, y por referencia. (3) Lo que hoy es el paso 4 (cambiar los versos de las charlas
  por el bloque bueno) pasa a usar el mismo índice, y entonces los versos que no son de Vedabase (stotras, Gītāvalī,
  Vṛndāṣṭaka, Prema-bhakti-candrikā, Padma Purāṇa, Hari-bhakti-vilāsa…) también se pueden arreglar.
- **Cuidado:** los libros de Nārāyaṇa Mahārāja traen sus versos con diacríticos pero maquetados como párrafo (la extracción
  de PDF junta las líneas), y 42 libros siguen sin importar por tipografías propias rotas (ver más arriba).

### ▶▶▶ Para la próxima sesión (después del 07-11-2026) — LEER CONTINUAR.md
**Terminados los Textos principales de las 38 fichas del árbol** que no lo tenían (tandas 1–10, scripts `tp*.json`,
`tp*/`, `tp*-arbol.mjs`, `tp-unir.json`, `tp-separar.json`, `tp9-separar.json`). Quedan para preguntar a Whisper: las
fichas vacías desde la importación (119, 412, 1301, 1556, 1558, 1616, 1957 — la 1956 Rādhikāvilāsa ya **no** se
borra: es el guru de Ramahari #1860), la propuesta 1776 (Kānāi Ṭhākura #665 ¿= Kānu #677?) y las líneas del árbol
marcadas «discutidas» el 07-11 (332, 522, 308, 160, 1956). Siguiente trabajo posible: Textos principales de las
fichas más largas **fuera** del árbol, o las ~600 del Vaiṣṇava-maṇḍala por fuentes. Detalle en `CONTINUAR.md` (local).

### ▶▶ (antiguo) Para la próxima sesión (después del 05-11-2026) — LEER CONTINUAR.md
Publicada la **0.12.3** (ir a una ficha por «#número»). Biografías por grupos: hechos Purī 1–3 y el círculo de
Nityānanda (doce gopālas, familia); siguiente, **los asociados de Advaita**. Fichas repetidas pendientes de que
Whisper las una: #5/#6, #207/#208/#1814, #1139/#1129, #576/#574, #1703/#1880/#1701, #664/#677, #1437/#1833.
Detalle en `CONTINUAR.md` (local).

### ▶ Para la próxima sesión (después del 04-11-2026) — dónde nos quedamos
- **Publicada la 0.11.0** en GitHub (Tīrthas, satélite, Inicio nuevo; formato 8). Whisper actualiza desde
  la app (actualizador). La 0.11.1 (puntos de distrito en el mapa + arreglo de «Abiertos recientemente»)
  se prepara al final del 04-11: comprobar si quedó publicada (`gh release list`).
- **Tīrthas en la BD de Whisper: 86** (tandas 1–8 de `scripts/datos/lugares-N.json`). Versión publicada:
  **0.11.2**. Cómo se hace una
  tanda: leer el Abhidhāna (`C:\Users\Yoges\Desktop\BIOGRAPHYS\Abhidhana_Part4_Tirthas_Bengali.txt`; scripts
  en `scripts/datos` `heads2.mjs` (cabeceras), `look.mjs`, `ctx.mjs` (líneas alrededor), `grepnear.mjs`
  (términos con contexto)) → buscar ids de fichas en la app de
  pruebas → escribir `lugares-N.json` en **inglés** (solo lo que dice el libro; coordenadas aproximadas
  puestas por Claude) → ensayo en la copia (2 pasadas) → tabla resumida a Whisper → Whisper cierra la app →
  copia «antes de …» (`backup.mjs`: VACUUM INTO en Documentos › … › Copias de seguridad) → abrir su app con
  `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9334` → `node scripts/datos/lugares.mjs
  <json> 9334` (2 pasadas) → recargar.
- **✔ 1.º HECHO (04-11, sin publicar): cómo se leen los textos en la ficha.** Se le enseñaron 3 propuestas
  (página HTML con el texto de Śrīvāsa: A libro Literata, B editor más pequeño, C libro con índice) y eligió
  **«A con la C»**: en la ficha de un solo texto, todo seguido (fuera tarjetas y «Leer todo»), Literata
  18 px fijos, ~68ch, justificado con guiones (`lang="en"`), títulos en versalitas de color, párrafos que
  son una cita entera en cursiva con sangría (`SectionView book` → `p.quote`), adorno «❦ v.2 ❦» entre
  versiones (los trozos «v.3 · 2» siguen sin adorno), índice «En este texto» a la izquierda (`.book-nav`;
  versiones o, si no hay, los títulos), lápiz/papelera de cada versión al pasar el ratón; personas del mismo
  nombre numeradas («Isana 1, 2, 3»). El lector completo sigue con su estilo de Ajustes. Código:
  `PersonView.tsx` (`cardLabels`), `Reader.tsx` (`book`), CSS `.book-layout/.book-orn` (sustituye a
  `.entry-card*` e `.inline-outline`).
  **También (Whisper):** fuera los estilos de app «VS Code» y «Clásico»: solo **Windows 11** (`skin`
  fijo `"fluent"` en `App.tsx`, quitada la fila de Ajustes y el CSS `data-skin="vscode"`).
  **Mapa satélite más fluido (Whisper: «al hacer zoom va lento y petea, ¿una caché?»):** las teselas van
  por la app: `http://bio.localhost/tile/z/x/y` → `tiles.rs` las busca en **«biodata-mapa.db»** (junto a la
  BD; derivado, no va en copias, se puede borrar) y si no están las baja de Esri (ureq con feature `tls`) y
  las guarda; solo las que se ven, nada por adelantado. El protocolo `bio` es ahora asíncrono (un hilo por
  petición). En `Panorama.tsx` las teselas siguen la vista 140 ms después de parar la rueda (`tileView`) y
  las anteriores quedan debajo (`layers.under`) hasta que llegan las nuevas: sin huecos ni parpadeo.
  Medido: 1.ª vez ~210 ms, desde el disco ~4 ms; sin internet salen las ya vistas.
  **Enlazar un nombre a mano (pedido por Whisper, después de hacer el instalador 0.11.3):** texto seleccionado
  (≤ 80 letras) en la ficha o el lector → botón derecho «Enlazar con una ficha…» / «Crear ficha «X»…» →
  `LinkNameDialog` (`Dialogs.tsx`): escribe en ese sitio `[[Nombre#ficha-ID|texto]]` (`findSpot` busca la
  aparición cuyo texto alrededor se parece más a lo visto; salta las que ya son enlace; `saveSection` guarda
  versión). Whisper eligió: por defecto solo ahí, con casilla «Enlazar también en todos los textos» (añade el
  nombre a «otros nombres»; los de una palabra no se enlazan solos, `personLinks.ts`). `markdown.ts` (`FICHA`)
  convierte `#ficha-ID` en `data-person` (abre esa ficha aunque haya un texto o una persona del mismo
  nombre); en Obsidian es un enlace normal. Probado en la copia: «Śacīdevī» → Śacī Devī (1336).
  Pendiente menor: tras enlazar, la ficha vuelve arriba del texto.
  **«Crear ficha con este texto» (Whisper: «cortar y borrarlo del sitio, así iría organizando»):** trozo largo
  seleccionado (no parece un nombre) → menú «Crear ficha con este texto…»; y botón 👤+ en cada entrada de la
  ficha (junto al lápiz). Abre el formulario normal de ficha nueva (`PersonDialog` con `prefill` {nombre del
  texto, notas = el trozo} y `from`), con la casilla «Quitar este trozo del texto de X» marcada: al guardar,
  `cut_text` (`store::cut_text`/`take_fragment`, versión anterior guardada) lo saca del texto.
  **Arreglado un fallo de `find_fragment`** (también afectaba a «Mover a otra ficha»): buscaba por las 6
  primeras palabras y en Govinda («GOVINDA He was a disciple of…» ×9) cortaba desde la entrada anterior.
  Ahora busca el trozo entero palabra por palabra y, si no está tal cual, por el principio (6) y el final
  (3) eligiendo el tramo de largo más parecido. Prueba `a_piece_is_found_whole_not_by_its_start`.
- **✔ 2.º, grupo 1 HECHO EN LA COPIA (04-11, sin aplicar en la BD de Whisper): los Seis Gosvāmīs.**
  Decisión técnica: el texto principal es un doc más de la ficha en la colección **«Texto principal»**
  (`MAIN_TEXT` en `api.ts`), SIN cambio de formato. `PersonView`: si la ficha tiene uno, se lee él (como libro,
  todas sus partes seguidas, sin tarjetas ni barra de partes, sin quitar títulos) y los demás textos van
  debajo en `<details>` «Otras versiones (N)». Textos en `scripts/datos/gosvamis/main-<id>.md`; cambios de
  campos en `scripts/datos/gosvamis.json`; se aplican con `node scripts/datos/textoprincipal.mjs
  gosvamis.json gosvamis [puerto]` (comprueba nombres; 2 pasadas = la 2.ª no cambia nada; ojo: un texto
  > 24 KB se guarda en varias partes: el script compara todo y al reemplazar vacía antes las partes viejas).
  **Regla nueva de Whisper (04-11): el Abhidhāna manda** — su versión va al campo y al texto, la otra se anota
  con su fuente, y se corrige sin preguntar (memoria `abhidhana-source`). Cambios de campos del grupo 1:
  Jīva fechas 1433–1518 Śaka y discípulos (fuera Gopāla Bhaṭṭa, era un error de lectura); Rūpa aka Dabira Khāsa
  (no Sakara Mallika) y fechas de la tabla del Abhidhāna 1392–1476 Śaka; Sanātana aka Sākara Mallika; Raghunātha
  Bhaṭṭa aka Bhaṭṭa Raghunātha; Raghunātha dāsa guru dīkṣā Yadunandana Ācārya (Abhidhāna) y fecha 1428 Śaka;
  Gopāla Bhaṭṭa desaparición Āṣāḍha **Śukla** Pañcamī 1507 Śaka y discípulo Gopīnātha Pūjārī. El Abhidhāna
  se contradice: título de Sanātana (entrada Jīva: Sākara Mallika; entrada Sanātana: su puesto era «Dabir Khās»)
  y fecha de Sanātana (entrada ~1410 Śaka; tabla 1383): se usó la entrada y se anotó lo otro.
  Para aplicarlo en la BD de Whisper hace falta antes la versión con la vista del texto principal (0.11.4).
- **✔ Grupo 1 aplicado en la BD de Whisper (04-11, tras instalar la 0.11.4).** **Grupo 2 (círculo de los
  Gosvāmīs) HECHO EN LA COPIA:** Anupama 56, Kumaradeva 808, Lokanātha 844, Kṛṣṇadāsa Kavirāja 759,
  Bhūgarbha 150, Gopīnātha Pūjārī 386 (`circulo.json` + `circulo/`). Del Abhidhāna: Lokanātha n. ~1405 Śaka,
  salió de casa Agrahāyaṇa 1431, m. 1510 Śaka, guru Mahāprabhu (Prema-vilāsa 20; la ficha tenía Sanātana),
  4 hermanos; Bhūgarbha = tío paterno de Lokanātha; Kavirāja n. 1428 Śaka, discípulos Mukunda dāsa y
  Viṣṇudāsa (fuera Mīnaketana Rāmadāsa: era sirviente de Nityānanda); Kumudānanda (o Mukundānanda).
  El último texto de Lokanātha lleva pegada la biografía de Locana dāsa (ya está en la ficha 1845).
- **▶ 2.º «Texto principal» por ficha + Abhidhāna, JUNTOS y por grupos (Whisper: «Junto, por grupos»),
  primero los Seis Gosvāmīs.** Fichas como Śrīvāsa tienen varias versiones que repiten lo mismo (v.1, v.2,
  v.3, v.3·2). Plan acordado: Claude (no la IA local: qwen 4B se inventa cosas) lee todas las versiones y
  escribe UN texto principal en inglés, ordenado (vida, familia, guru y discípulos, obras, identidad en
  Kṛṣṇa-līlā), sin repetir y sin perder datos; si las versiones discrepan, las dos con su fuente; añade lo
  del Abhidhāna. La ficha muestra ese texto directamente; **las versiones originales NO se borran**: quedan
  tras «Otras versiones (N)» y la búsqueda las sigue encontrando. Hace falta en la app: marcar un texto
  como principal (¿campo nuevo → DATA_VERSION 9, o una etiqueta/colección «Texto principal» sin cambiar el
  formato? decidir) y la vista «Otras versiones». Por grupo: Whisper revisa → copia → guardar.
- **▶ 3.º el Abhidhāna de BIOGRAFÍAS** (dentro del 2.º) (`Abhidhana_Part3_Biographies_Bengali.txt`,
  ~130.000 líneas para los scripts; OCR a dos columnas). Whisper da por terminados los lugares (Part4).
  Método acordado: **por grupos, empezando por los Seis Gosvāmīs** (Rūpa 1325, Sanātana 1353, Jīva 618,
  Raghunātha Bhaṭṭa 1202, Raghunātha dāsa 1206, Gopāla Bhaṭṭa 343) y su círculo (Anupama 56, Kumāra,
  Śrī Vallabha, Lokanātha 844, Kṛṣṇadāsa Kavirāja 759…). Por persona: sacar su entrada (OJO: las de los
  grandes son ensayos largos repartidos; buscar la cabecera «Nombre—» con `heads2.mjs` cambiando el archivo
  a Part3, y `grepnear.mjs`), comparar con la ficha (fechas, guru, discípulos, lugar, obras, familia) →
  tabla a Whisper: «lo que añade» (solo campos vacíos, en inglés, con la fuente «Gauḍīya Vaiṣṇava
  Abhidhāna») y «dónde no coincide» (solo avisar: el Abhidhāna NO corrige a B. V. Tīrtha ni a la
  Gaura-gaṇoddeśa-dīpikā; si es conflicto real, las dos versiones en notas con su fuente) → Whisper
  decide → script en `scripts/datos/` (2 pasadas) con copia antes, en su app (puerto 9334).
- **Lo siguiente en lugares** (más adelante): (1) más pueblos de Bengala de las fichas sin punto (lista con
  `unmapped.mjs`: Talakhaḍi (ilegible en el OCR), Guptipāḍā, Teṅga-Vaidyapura, Khālihāṭi, Sandvīpa…);
  (2) sitios de toda la India donde estuvo Mahāprabhu (Vārāṇasī, Prayāga, Gayā, viaje al sur: Śrī Raṅgam,
  Uḍupī, Paṇḍharapura…); (3) Navadvīpa: Śrīvāsāṅgana y otros sitios disputados (anotar las dos versiones).
- **Pendiente de Whisper (unir o no):** Jayakṛṣṇa dāsa Bābājī 606/1830 (samādhi en Kāmyavana sin enlazar),
  Śaṅkarāraṇya 1368/1369 (Cātarā), Rāmāi 1242/1268/1859, Viṣṇupriyā 1715/1881, Śacī 1336/1864, Gaura Kiśora
  1819/314, Sārvabhauma 1381/1657, Sāraṅga 1378/1379, Narahari 979/980, Anupama 55/56, Gadādhara dāsa
  272/1815, Bhāgavata Ācārya 105/1791, Jayadeva 597/598. Nārāyaṇī (1006/1007) sin enlazar en Māmagāchi.
- **Criterios de Whisper** (memoria `conflicting-sources`): fuentes que no coinciden → la versión más
  aceptada en el campo y la otra en notas con su fuente; si la ficha mezcla varias personas → separar.
- Recordar: el número de un punto del mapa son **fichas**, no lugares. Un clic acerca, doble clic baja.

### Hecho el 04-11-2026 (sin publicar): **Lugares**, DATA_VERSION 7
- Whisper eligió «apartado propio». Tablas nuevas `places` (name, aka, region, location, about, source,
  lat, lon) y `place_persons` (place_id, person_id, role ∈ sripata|samadhi|birth|lived|other).
  Código: `src-tauri/src/places.rs` (+3 pruebas), `src/places.ts` (reconocer un lugar escrito de varias
  formas: palabras sin «a» final y sin espacios), `components/PlaceView.tsx`, `PlaceDialog` en `Dialogs.tsx`.
- Uniones / deshacer unión / borrar ficha llevan también sus lugares (`MergeUndo.places`, con
  `serde(default)` para uniones viejas). Versiones: `history.kind = 'place'` (borrar un lugar se deshace
  desde «Versiones anteriores»). `restore_version` ya no trata un tipo desconocido como ficha.
- Barra lateral: grupo «Lugares» (con +) debajo de «Vaiṣṇava-maṇḍala»; el filtro busca también en lugares.
  Ficha: tarjeta «Lugares» (los que la listan + los que nombra su campo «Lugar»). Mapa: los lugares con
  coordenadas se suman a `PLACES` (o ocupan su punto); «Ver en el mapa» / «Abrir el lugar».
- Ficha: las tarjetas cortas fluyen en columnas (`.facts-flow`, CSS `columns`): sin huecos (lo pidió Whisper).
- Mapa: zoom hasta ×40; desde ×2 los puntos no crecen (los pueblos cercanos se separan).
- Después de instalar la 0.10.0 (sin instalador aún): al pulsar un punto del mapa la página baja lo justo
  para ver sus personas (`.map-picked`, `scrollIntoView` «nearest»); antes quedaba fuera de la pantalla.
- Probado en una copia (scratchpad) con app:dev. Versión **0.10.0** (instalador hecho el 04-11, sin publicar).
- **Lugares, tanda 1** (Whisper la revisó: «sí, así»; textos en **inglés**): `scripts/datos/lugares-1.json`
  (12 lugares: Jājigrāma, Kāñcanagaḍiyā, Āṭapura, Budhurī, Saptagrāma, Māliháṭi, Varāhanagara, Khānākula,
  Jhāmaṭapura ×2, Kenduli, Khaḍadaha) + `scripts/datos/lugares.mjs <json> [puerto]` (por nombre; dos
  pasadas = la segunda no cambia nada). **Aplicada en la app de Whisper** (0.10.0 instalada el 04-11
  con «Do not uninstall»; copia «antes de la 0.10.0» en Documentos).
  Búsqueda en el libro: scripts del scratchpad `look.mjs` (cabeceras), `ctx.mjs` (líneas alrededor).
- **Datos cambiados en la BD de Whisper (04-11, copia «antes de Jayadeva y Ravi Raya»)**, script
  `scripts/datos/jayadeva-ravi.mjs`: 598 Jayadeva (el poeta, s. XII) sin guru y fuera de la Paramparā
  (estaba bajo Śrīnivāsa: imposible; venía del *Jayadeva-caritra* de Vanamālī dāsa, discípulo de
  Śrīnivāsa; no hay un Jayadeva discípulo de Śrīnivāsa en las fuentes; sí un Jayadeva dāsa discípulo de
  Rasikānanda, sin ficha); 597 Jayadeva Gosvāmī sin guru «Lakṣmaṇ Sen» (era su rey); 1317 Ravi Rāya guru =
  Narottama + en notas la variante del Abhidhāna (Śrīnivāsa) — Whisper: registrar las dos con su fuente.
- **Hecho (sin instalador aún):** punto elegido en rojo con aro y encima de los demás; lista «Lugares»
  ordenada sin diacríticos; **modo satélite** (`tilesFor` en `Panorama.tsx`: teselas Esri por sus cuatro
  esquinas, capa gruesa (nivel −2) debajo de la fina, ≤60 teselas, zoom hasta ×400; sin internet → aviso y
  dibujo; `localStorage bio.mapStyle`). CSP es `null`: no hizo falta tocar `tauri.conf.json`.
  Probado: a ×400 se ve Jājigrāma junto a la vía Kāṭwā–Bardhamān.
- **Lugares, tanda 2** (Whisper: «vale»): `scripts/datos/lugares-2.json`, 12 lugares grandes de Bengala
  (Ekacakrā, Kheturī, Pānihāṭi, Kumārahaṭṭa, Kulīnagrāma, Śrīkhaṇḍa, Kāṭwā, Ambikā-Kālnā, Śāntipura,
  Rāmakeli, Gopīvallabhapura, Viṣṇupura). Va con la **0.10.1** (satélite + rojo + lista ordenada).
  Avisado sin tocar: repetidas? Narahari 979/980, Anupama 55/56, Gadādhara dāsa 272/1815; Rāmadāsa 1264
  guru Bhūgarbha vs Abhidhāna «discípulo de Śrīnivāsa»; Vṛndāvana dāsa nació en Nati (Abhidhāna) vs Māmagāchi.
  Siguiente: Navadvīpa–Māyāpur (entrada enorme) y luego Vraja / Purī.
- **Aplicado en la BD de Whisper (0.10.1 instalada; copia «antes de Ramadasa y lugares-2»)**:
  tanda 2 de lugares + `scripts/datos/ramadasa.mjs`: 1264 «Rāmadāsa» mezclaba 10 entradas → se queda
  el discípulo de Bhūgarbha (está bajo él en la Paramparā); nuevas 1948 R. (disciple of Śrīnivāsa,
  Viṣṇupura), 1949 R. (son of Śivānanda Sen), 1950 R. (Kuraṅgākṣī), 1951 R. (disciple of Rasikānanda,
  Janhagram; con las 3 citas del Rasika-maṅgala, decidido por Whisper); la entrada «sakhā de Caitanya,
  ver Abhirāma» → Abhirāma Ṭhākura (6) con aka «Rāmadāsa». 1740 Vṛndāvana dāsa: Lugar = Māmagāchi + nota
  «según el Abhidhāna, nació en Nati» (en Kumārahaṭṭa enlazado como «other»). `lugares.mjs` acepta
  también el nombre exacto de la ficha en lugar del id.
- **0.10.2 (04-11):** Inicio nuevo (Whisper eligió «Hoy + leer + del día»): línea «Hoy» (`Calendar`
  con `onOpen`: solo hoy + botón al calendario), Seguir leyendo, Marcadores, «Del día» (una ficha de la
  Paramparā y un lugar con texto, `ofTheDay` por fecha); fuera las cifras (→ Panorama › Estado,
  `StatTiles`), «fichas con más textos» y colecciones. Lateral y árbol: «Paramparā Tree». Mapa: un punto
  de `PLACES` solo lo ocupa el lugar que nombra su **primera** clave (Godrumadvīpa no se queda Navadvīpa).
- **Lugares, tanda 3 (Navadvīpa, 13)**: `scripts/datos/lugares-3.json` (Whisper: «sí, así»). **Aplicada**
  en la BD de Whisper con la 0.10.2 instalada (copia «antes de lugares-3 Navadvipa»): 37 lugares en total.
  Siguiente: Vraja (Vṛndāvana, Rādhā-kuṇḍa, Govardhana…) y Purī / Orissa.
- **0.10.3 (04-11)**: lo de abajo + en «Qué hay allí» los nombres enlazan también sin «Śrī/Śrīla/Śrīmatī»
  y sin importar mayúsculas. **Lugares, tanda 4 (Vraja, 13)**: `scripts/datos/lugares-4.json` (Whisper: «sí»):
  Vṛndāvana, templos de Govindajī, Madana-mohana, Rādhā-Dāmodara, Rādhā-ramaṇa, Gokulānanda, Gopīnātha,
  Śyāmasundara (con sus samādhis), Dhīra-samīra, Kāliya-daha, Keśī-ghāṭa, Rādhā-kuṇḍa, Govardhana.
  Coordenadas de los templos aproximadas (comprobar con satélite). **Aplicada** con la 0.10.5 instalada
  (copia «antes de lugares-4 Vraja»): **50 lugares** en la BD de Whisper. Siguiente: Mathurā, Nandagrāma,
  Varṣāṇā, Gokula…; luego Purī / Orissa.
- **0.10.5** (la 0.10.3 y la 0.10.4 se compilaron pero no se instalaron): además, en el mapa **un clic**
  selecciona y, si hay otros puntos pegados (a menos de 40 px), **acerca el mapa al grupo** (`zoomReq`;
  otro clic, más cerca); **doble clic** baja a sus personas; «Ver en el mapa» también acerca. Zoom máximo
  ≈ 1 km de lado en cualquier mapa (`(e − w) / 0.01`), también en el dibujo. Probado: dos clics en
  Vṛndāvana enseñan los templos separados.
- **Lugares, tanda 5 (Purī y Orissa, 12)**: `scripts/datos/lugares-5.json` (ensayada en la copia; falta el
  visto bueno de Whisper). Jagannātha Purī (fiestas, maṭhas gauḍīyas, tīrthas), Gambhīrā, samādhi de
  Haridāsa, Ṭoṭā-gopīnātha, Guṇḍicā, Narendra-sarovara, Ālālanātha, Beṇṭapura (Rāmānanda Rāya), Kaṭaka,
  Sākṣi-gopāla, Remuṇā (samādhi de Mādhavendra Purī), Jājapura. Kāśī Miśra no tiene ficha.
- **Después de publicar la 0.11.0 (04-11), aplicado en la BD de Whisper:** 278 Gajapati Pratāparudra Deva
  (Whisper unió las tres) ↔ Kāśī Miśra guru/discípulo (`prataparudra.mjs`) y enlazado a Jagannātha Purī;
  **tanda 6** (Vraja II: Mathurā, Madhuvana, Mahāvana-Gokula, Nandagrāma, Jāvaṭa, Varṣāṇā, Kāmyavana) y
  **tanda 7** (Bengala: Cākundi, Agradvīpa, Bāghnāpāḍā, Phuliyā, Kāñcrāpāḍā, Buḍhan, Cātarā, Cāṁpāhāṭi):
  **77 tīrthas**. Avisado: Jayakṛṣṇa dāsa Bābājī 606/1830 vacías, Śaṅkarāraṇya 1368/1369, Rāmāi
  1242/1268/1859; padre de Haridāsa «Smṛti/Sumati» (OCR); Talakhaḍi ilegible.
  `unmapped.mjs` (scratchpad): de 386 fichas con «Lugar», 176 sin punto en el mapa (muchos distritos:
  Faridpur, Pabna, Barisal, Noakhali, Chittagong…; y pueblos sueltos de toda la India).
- **0.11.1 (04-11, publicada en GitHub):** «Abiertos recientemente» olvida los textos que ya no existen
  (daban «Query returned no rows»); **puntos de distrito/región** en el mapa (`DISTRICTS` en
  `Panorama.tsx`, gris azulado, leyenda): una ficha cae en su distrito solo si ningún lugar santo la
  reconoce. Con ellos el mapa pasa de 242 a 319 de las 386 fichas con «Lugar».
- **0.11.2 (04-11, publicada en GitHub):** tipo de relación nuevo **«Discípulo, sin especificar»**
  (`disciple` en `store::TREE_KINDS` y `api.ts`; línea gris en el árbol; no entra en las vistas «solo
  dīkṣā / solo śikṣā»; «(discípulo)» / «(disciple)» tras un nombre lo marca). Lo pidió Whisper: las fuentes
  a veces solo dicen «disciple». Sin cambio de formato. **Tanda 8** (viajes de Mahāprabhu: Gayā,
  Vārāṇasī, Prayāga, Kūrmasthāna, Jiyaḍa-nṛsiṁha, Śrī Raṅgam, Uḍupī, Paṇḍharapura, Rāmeśvara)
  **aplicada** en la BD de Whisper con la 0.11.2 (copia «antes de lugares-8 viajes»): **86 tīrthas**.
- **0.10.6:** tercer mapa **«Vraja de cerca»** (`VRAJA` en `Panorama.tsx`), con su recuadro en el mapa
  grande (`frames`), como el de Bengala (lo pidió Whisper). El clic en un punto enseña primero los lugares a menos de ~10 km (si el mapa muestra mucho
  más que ellos: Navadvīpa y sus islas), y después los que están pegados (< 40 px). Recordar a Whisper:
  el número de un punto son **fichas** (personas), no lugares.
- **(En la 0.10.5)** botón **«Tīrthas»** (lugares) en el lateral y en las
  pestañas de la barra lateral, debajo de «Vaiṣṇavas» (antes «Personas/People»); Whisper eligió estos
  nombres. Los lugares salen ya solo ahí (`PlaceList` en `Sidebar.tsx`: por letras, su filtro, «Nuevo
  lugar»); el grupo «Lugares» de la lista de personas se quitó. Sello y tarjeta de la ficha: «Tīrthas».
- Relaciones con un lugar en sánscrito: Śrīpāṭa, Samādhi, **Āvirbhāva-sthāna**
  (antes «Nació aquí»), **Vāsa-sthāna** (antes «Vivió aquí»), Otros; con su explicación al pasar el ratón
  (`placeRoleHints` en i18n; la de Śrīpāṭa es el texto que pidió Whisper). Los valores guardados no
  cambian (`birth`, `lived`…): solo los nombres que se ven.
  Avisado sin tocar: repetidas? Viṣṇupriyā 1715/1881, Śacī 1336/1864, Gaura Kiśora 1819/314, Sārvabhauma
  1381/1657, Sāraṅga 1378/1379; Nārāyaṇī (1006 nodriza / 1007 vacía) sin enlazar; Mādhava dāsa 860 dice
  Phuliyā (no Kuliyā); el samādhi de Gaura Kiśora: el Abhidhāna lo pone en la ciudad de Navadvīpa.
- **Criterio de Whisper para fuentes que no coinciden:** no «corregir» una con otra; dejar lo más
  aceptado y anotar la otra versión con su fuente. Antes, mirar si la ficha mezcla personas distintas
  (entonces se separa, no es un conflicto).
- (Plan que se siguió) **mapa en modo satélite.** Interruptor «Dibujo / Satélite» en
  Panorama › Mapa; teselas de Esri World Imagery (con su atribución), necesita internet (sin conexión,
  el dibujo); zoom mucho mayor para comprobar las coordenadas de los lugares. Ojo: las teselas son
  Mercator y nuestro mapa es lineal en latitud → o se reproyecta o se usa Leaflet; permitir la URL en la
  CSP de `tauri.conf.json`. Hacerlo después de aplicar los lugares.
- Avisado, sin tocar: 597 y 598 parecen la misma persona; Bhāgavata Ācārya 105 = 1791? (las une Whisper).
- ⚠ Kaspersky bloqueó `bash.exe` (PDM:Exploit.Win32.Generic) por un `node -e` largo: usar PowerShell +
  scripts en archivos.

### Para el 04-11-2026: el **Abhidhāna** en bengalí y la sección «Lugares»
Whisper dejó en `C:\Users\Yoges\Desktop\BIOGRAPHYS\` el *Śrī Śrī Gauḍīya Vaiṣṇava Abhidhāna* (Haridāsa Dāsa)
en texto: `Abhidhana_Part3_Biographies_Bengali.txt` (5,7 MB, biografías) y `Abhidhana_Part4_Tirthas_Bengali.txt`
(2 MB, lugares). Es OCR: columnas mezcladas y letras mal leídas → **no se importa tal cual**, se consulta
entrada por entrada. **Si el Abhidhāna no coincide con una ficha, solo avisar a Whisper** (no cambiar).
Para buscar en él: plegar con NFD, quitar el nukta (়), ī→i, ū→u, quitar ঁ; las entradas empiezan por
«Nombre__distrito…» (o `_`, `-`). Scripts de prueba del 03-11 en el scratchpad (`places.mjs`, `look2.mjs`).

**Plan pedido por Whisper (03-11, noche):**
1. **Sección nueva «Lugares» en el árbol, debajo de «Otros vaiṣṇavas»**: una entrada por sitio con
   **dónde está y qué hay allí**, sacado del Abhidhāna. Ejemplo que dio Whisper:
   - Jājigrāma: en Bardhamān, a 2 millas de la estación de Kāṭwā; es el śrīpāṭa de Śrīnivāsa Ācārya.
   - Kāñcanagaḍiyā: en Murshidabad, a una milla de la estación de Bājārsāhu; es el śrīpāṭa de Dvija
     Haridāsa y de sus hijos Śrīdāsa y Gokula Dāsa, y allí está su samādhi.
   - Āṭapura: en Hugli; es el śrīpāṭa de Parameśvara Dāsa Ṭhākura.
   - Budhurī: en Murshidabad, cerca de la estación de Bhagavāngolā; es el śrīpāṭa de Rāmacandra Kavirāja.
   Por decidir al empezar: cómo guardarlos (¿fichas de un tipo «lugar»? ¿tabla nueva → DATA_VERSION 7 +
   migración?), enlazar cada lugar con las fichas que viven/tienen śrīpāṭa allí, y con el mapa.
2. **Mapa** (`PLACES` en `Panorama.tsx`): de 382 fichas con «Lugar», solo 174 salen en el mapa
   (60 de las 208 que faltan son de la Guru Paramparā). Añadir formas de escribir («Śrī Khaṇḍa», «Kuliā»,
   «Katoa», «Vishnupura», «Khaḍadaha») y lugares nuevos (Khaḍadaha, Saptagrāma, Jājigrāma, Kāñcanagaḍiyā,
   Māliháṭi, Budhurī, Jhāmaṭapura, Bodhakhānā, Āṭapura, Varāhanagara, Kenduli, Khānākula…). Las
   coordenadas no vienen en el libro: las pone Claude (aproximadas) y el libro confirma el sitio.
3. Luego, **los seis Gosvāmīs** (abajo) usando también las biografías del Abhidhāna.

### Para la próxima sesión (después del 03-11-2026) — dónde nos quedamos
Publicada la **0.9.1** (§5). El 03-11-2026 se trabajaron los **datos** de Whisper por grupos, leyendo
notas y textos de cada ficha (detalle en §8, entradas «datos» del 03-11): libros de B. V. Tīrtha y
*Gaura-gaṇoddeśa-dīpikā* (Whisper confía en ambos: si dicen otra cosa, se corrige la ficha), círculos de
Gadādhara, Advaita, Nityānanda y Śrīnivāsa–Narottama–Śyāmānanda, y **15 fichas mezcladas separadas**
(25 nuevas). Cada ronda: copia «antes de …» en Documentos › … › Copias de seguridad.

**Método por grupos (repetirlo igual):** leer en una copia (`node:sqlite`, solo lectura) las fichas
del grupo (nombre, guru, discípulos, notas, textos, sitio en el árbol) → script de CDP que (a) pone en
Guru/Discípulos los **nombres exactos** de las fichas, (b) escribe la familia en Notas con nombres
exactos («Father: …. Son: ….»), (c) quita «discípulos» que eran familia, (d) da un apellido entre
paréntesis a los homónimos para que cada enlace vaya a quien toca («Vīrabhadra (disciple of
Śyāmānanda)») → **ensayo** en otra copia con `npm run app:dev` (dos pasadas: la segunda no debe
cambiar nada) → Whisper cierra → copia → se aplica en su app (puerto 9334). Uniones: se proponen
con tabla «Quedarse con / Unir en ella»; **las hace Whisper**. Fichas que mezclan personas (entradas
«1. 2. 3.» del diccionario): la ficha conserva a quien ya apuntan el árbol o las notas; las demás,
ficha nueva con apellido (Whisper: «sí, todas», aunque sean de una línea). Scripts en
[scripts/datos/](scripts/datos/) (`adv.js`, `nit.js`, `sri.js`, `split.js`, ayudantes y LEEME.md).
⚠ Para cerrar la app de pruebas, matar el proceso por **ruta** (`…\src-tauri\target\…`), nunca por
nombre: `taskkill /IM gaudiya-vaisnavas-db.exe` cierra también la app de Whisper (pasó el 03-11).

**Uniones pendientes que tiene que hacer Whisper** (se las di en tablas):
Kamalākṣa → Śrī Advaita Ācārya Prabhu; Vīrabhadra Gosvāmī + Vīracandra → Vīracandra (Vīrabhadra
Gosvāmī); Duhkhini Kṛṣṇa Dāsa → Śyāmānanda Paṇḍita; Jāhnavā Matta → Jāhnavā Devī (Mātā); Abhirāma Gopāl
Ṭhākura → Abhirāma Ṭhākura; Dhananjaya Paṇḍita,Śrī + Dhananjaya Paṇḍit → Dhananjaya; Paramesvari → Parameśvara
Dāsa Ṭhākura; Kholāvecā → Kholāvecā Śrīdhara; Kāla-Kṛṣṇa → Kālīya Kṛṣṇa Dāsa Ṭhākura; Rāmacandra (Ramai
Gosāi) → Rāmacandra Gosvāmī (Ramai). Comprobar al empezar cuáles hizo (`SELECT id,name FROM persons WHERE id IN (…)`).
⚠ **Śrīnivāsa Ṭhākura (1465) ≠ Śrīnivāsa Ācārya (1466)**: lo decidió Whisper el 02-11. El 03-11 propuse
por error unirlas (el texto de la 1465 cuenta la vida de Śrīnivāsa Ācārya: padres Gaṅgādhara y
Lakṣmīpriyā). Retirada la propuesta: preguntar a Whisper si ese **texto** se mueve a la 1466 y qué
persona es la 1465 (guru: Mahāprabhu).

**Lo siguiente (orden que pidió Whisper):**
1. **Los seis Gosvāmīs de Vraja** (Rūpa, Sanātana, Jīva, Raghunātha Bhaṭṭa, Raghunātha dāsa, Gopāla
   Bhaṭṭa) y su círculo: familias (Kumāra, Anupama/Vallabha, Govardhana Majumdar…), discípulos, homónimos.
2. **Los devotos de Navadvīpa** (Śrīvāsa y sus hermanos, Murāri Gupta, Mukunda Datta, Gaṅgādāsa,
   Candraśekhara, Jagannātha Miśra/Śacī, Viṣṇupriyā…). Por mirar ya anotado: Vāṇīnātha 1641/1638/265,
   Gopāla 365 vs Gopāla Miśra 358, Bholanātha 147/148.
3. **El resto**: otros grupos (asociados de Purī, de Orissa, la línea de Viśvanātha/Baladeva, los del
   siglo XIX–XX), y luego lo de abajo (revisar, años, mapa).

### Antes: para la sesión después del 02-11-2026, noche
Publicada la **0.9.0** (DATA_VERSION 6, sin cambio de formato desde la 0.7.0). El 02-11-2026 fue un
día largo: se publicaron de la 0.7.4 a la 0.9.0 (§5 «Novedades», §8 «Historial») y se arreglaron
muchos datos de Whisper con su app (§8, entradas «datos»). Whisper dice: «ya estamos casi».

**Hecho hoy, en resumen.** Programa: Homónimos → «Vaiṣṇava-maṇḍala» (un grupo por nombre); tarjetas
en el texto de la ficha (una por persona/entrada, «Leer todo», papelera por tarjeta); barra fija y
«Arriba»; búsqueda en notas/datos de las fichas; deshacer «No son la misma persona» y **deshacer la
unión**; filtro de Personas con el nombre primero; guru **por tipo** y discípulos agrupados en la
ficha; Ajustes siempre visible; volver a Revisar sin perder la comprobación y «＋ Escribirlo también
en…» por línea; **Panorama** (Estado, Mapa, Ramas, Año vaiṣṇava, Obras) y «Coincidieron en vida».
Datos (con copia antes de cada cambio en Documentos › … › Copias de seguridad): fechas de 20 fichas;
1.227 textos cortos → Notas y 7 fichas nuevas; deshecha a mano la unión de Nārāyaṇa; otros nombres
de gurus; nombres raros unidos; árbol corregido (Mādhavendra, Keśava Bhāratī = sannyāsa, Prabhupāda,
Sāraṅga Gosvāmī, 15 asociados de Mahāprabhu, Nityānanda con las dos versiones); «Por verificar».

**Decisiones de Whisper que hay que respetar:**
- Śrīnivāsa Ācārya (1466, de Gopāla Bhaṭṭa) y **Śrīnivāsa Ṭhākura** (1465, de Caitanya) son personas
  distintas (Whisper las renombró así); también los tres Vīrabhadra y los dos Vṛndāvana dāsa.
- Nityānanda: Mādhavendra Purī como línea principal + Lakṣmīpati Tīrtha como «otro guru» (dīkṣā
  según el Bhakti-ratnākara), con nota. Ramahari ← Jagannātha dās Bābājī y Gaura dāsa bābājī
  (Nandagrāma) ← Sanātana: etiqueta «Por verificar» hasta tener la fuente.
- Las fichas repetidas las une Whisper (ahora con «Deshacer la unión»). Nunca unirlas Claude sin
  que lo pida.

**Lo siguiente (orden propuesto):**
1. **Whisper revisa** con la 0.9.0: Ajustes › Revisar › Comprobar los datos, línea a línea con
   «＋ Escribirlo también en…» (los dos grupos grandes: «Su guru no lo tiene en Discípulos» ~290 y
   «Su discípulo no lo tiene en Guru» ~107). **No hay botón para todos a propósito**: probado en una
   copia, metía errores de los campos (Gaṅgā Dāsa como guru de Mahāprabhu, etc.).
2. Después, **Pasar la Guru Paramparā a las fichas** (copia el árbol, ya revisado, a las fichas). Si
   Whisper pega la lista que enseña, revisarla antes como el 02-11 (errores del árbol → corregir el
   árbol primero; el botón es todo o nada).
3. **Años**: Panorama › Estado muestra que solo ~13 % de la Guru Paramparā tiene algún año (98 %
   tiene guru, 55 % lugar). Es lo que más falta; con años mejoran «Coincidieron en vida», la línea de
   tiempo y el Año vaiṣṇava. Se puede hacer como las 20 fechas del 02-11 (Whisper da una lista
   verificada → Claude la aplica con versión) o con la IA de Rellenar fichas.
4. **Mapa**: de 144 fichas con «Lugar», 85 salen en el mapa; añadir lugares a `PLACES` en
   `Panorama.tsx` (mirar qué escriben las que no salen).
5. Ideas pendientes: en las tarjetas, fuentes (CC, Bhakti-ratnākara…) aparte y «Hacer ficha propia»
   por tarjeta (con `move_text`); limpiar subtítulos «## p. 1» de los PDF; Rellenar fichas con IA
   (iba por ~600 de 986); OCR del único PDF escaneado; firma digital del .exe.

**Cómo se cambiaron los datos de Whisper (para repetirlo):** Whisper cierra su app → copia de
`%APPDATA%\com.whispers.biodata\biodata.db*` a Documentos › Gaudiya Vaisnavas DB › Copias de
seguridad › «antes de …» → se abre **su** app instalada con
`$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9334'; Start-Process
"$env:LOCALAPPDATA\Gaudiya Vaisnavas DB\gaudiya-vaisnavas-db.exe"` → un script por CDP llama a las
órdenes de la app (`update_person`, `set_links`, `set_tree_kind`, `new_person`, `merge_persons`…;
cada ficha guarda su versión) **comprobando antes** que cada ficha es la esperada → se comprueba →
Whisper cierra y vuelve a abrir la app normalmente. Siempre ensayar antes en una copia con
`BIO_DB` + `npm run app:dev`. Para leer sin app: `node:sqlite` (Node 24) sobre una copia, solo lectura.

### Hecho el 02-11-2026, publicado en la 0.8.2
1. `Sidebar.tsx`: el filtro separa `shown` (nombre / otros nombres) y `mentions` (solo `searchPersons`
   por sus campos), con el título `t.filterMentions`; `listRoot` sube la lista al cambiar el filtro.
2. `calendar::PersonIndex` guarda también `whole` (la clave entera, con títulos) y `find` la prueba antes
   que `loose_words` si un solo registro la tiene. Prueba en `calendar.rs` (Śrīnivāsa Ācārya / Ṭhākura).
   Con los nombres nuevos de Whisper los avisos de la comprobación bajaron de 559 a 471.

### Hecho el 02-11-2026, publicado en la 0.8.1
1. **Deshacer la unión** (`store::merge_snapshot`, `list_merges`, `undo_merge`): antes de unir se guarda
   en `history` (kind `merge`, target = la que se queda) un `MergeUndo` en JSON: campos de la que se
   queda, y de cada ficha que se va sus campos, textos, imágenes, foto (hex), parejas distintas; y las
   filas de `person_tree` alrededor (ellas, sus discípulos y sus hermanos) y sus `person_links`. Deshacer
   vuelve a crear las fichas **con su mismo número**, devuelve todo y la que se queda vuelve a sus campos
   (lo de ahora como versión). Prueba `a_merge_can_be_undone`. Sin cambio de DATA_VERSION (solo filas de
   `history`). Las uniones hechas antes de la 0.8.1 no se pueden deshacer así.
2. **Vaiṣṇava-maṇḍala** (`Sidebar.tsx`, `mandala`): todas las fichas fuera del árbol agrupadas por
   `namesakeKey`; grupos de 2 o más con subtítulo (`.namesake-group`). La etiqueta «Homónimos» ya solo
   significa «otra persona con el mismo nombre: sin rojo» (textos `toNamesakes…` cambiados).

### Hecho el 02-11-2026, publicado en la 0.8.0
1. **Tarjetas** (`PersonView.tsx`, idea de Whisper con Balarāma Dās): si el texto tiene partes unidas
   (≤ `MAX_CARD_PARTS` = 40, y no son páginas «p. N» de un PDF) se cargan todas; `entriesOf` las corta
   otra vez donde un subtítulo solo repite el nombre de la ficha o de la parte. Con 2 o más entradas
   (`cards`) se ven como tarjetas en vez del desplegable de partes. Vista previa de `CARD_PREVIEW` = 250
   letras en texto plano (`plainText`); las cortas (≤ 310) se ven enteras. `same`: misma frase de inicio
   que una tarjeta anterior → «igual que la entrada N» (en Balarāma Dās, la 4 y la 5 están repetidas en
   los datos). El índice lateral no sale con tarjetas. Papelera por tarjeta (idea de Whisper):
   `deleteCard` quita sus líneas [`from`, `to`) de la parte y la guarda con `save_section` (guarda la
   versión anterior); `store::save_section` ahora **quita la parte si queda vacía** (y hay más de una).

### Hecho el 02-11-2026, publicado en la 0.7.9
1. `search::search` devuelve también `persons: Vec<PersonHit>` (id, nombre, fragmento de sus campos)
   desde `persons_fts`, solo en la primera página de una búsqueda de texto sin filtros de colección,
   carpeta, texto, ficha o tipo (con «Guru Paramparā» filtra por el árbol). `Results.tsx` las muestra
   arriba («Fichas que lo dicen»). La búsqueda por significado no las da (`persons: vec![]`).
2. **Textos cortos → Notas** (datos, con un script por CDP en la app de Whisper, no es código de la
   app): fichas con un solo texto Markdown de ≤ 500 B; se quitan las líneas que repiten el nombre, varias
   entradas del mismo nombre van numeradas («1. … 2. …»), se añaden a las notas que hubiera (salvo si ya
   lo decían) y el texto va a la Papelera. 5 textos mezclaban a otra persona: se crearon fichas nuevas
   (Amulyadhana Rāya Bhaṭṭa, Bālaka, Bālakadāsa Vairāgī, Balarāma Oḍra, Bhīmalocana Sānyāl, Rādhākṛṣṇa
   Ācārya (Gosvāmī) y (Ṭhākura)); en esas 5 las notas de la IA (que mezclaban) se sustituyeron.
   En la copia de pruebas: 1.227 fichas, 7 nuevas. Los PDF cortos (5) no se tocaron.
   **Aplicado en los datos de Whisper el 02-11-2026** con la 0.7.9 instalada: 1.227 fichas, 7 nuevas,
   sin errores (1.880 fichas; 613 con texto). Copia previa en Documentos › … › Copias de seguridad ›
   «antes de textos cortos a notas 2026-11-02».

### Hecho el 02-11-2026, publicado en la 0.7.8
1. **Texto dentro de la ficha** (`PersonView.tsx`): `.inline-sticky` (cabecera + barra de partes) con
   `position: sticky`; por eso `.inline-doc` usa `overflow: clip` (con `hidden` no funciona).
   `withoutRepeatedTitles`: quita las primeras líneas cuyo `coreName` es el de la ficha, el título o la
   parte (solo al mostrar, el texto no cambia). Botón `.to-top` cuando se ha bajado más de 900 px.
   Índice `.inline-outline` (columna de 210 px, `@container` lo esconde si la tarjeta mide < 680 px):
   solo con ≥ 3 subtítulos que no sean «p. N» ni el nombre; en 70 textos largos de la copia, ninguno.
   Al cambiar de parte, la tarjeta vuelve a su principio.
2. «Homónimos» siempre a la vista (vacía, con `t.namesakesEmpty`).
3. **Deshacer «No son la misma persona»**: Ajustes › Revisar › «Marcadas como “No son la misma
   persona”», parejas con flecha (`store::unmark_distinct`, orden `unmark_distinct`) → vuelven en rojo.

### Hecho el 02-11-2026, publicado en la 0.7.7
1. **Homónimos** (idea de Whisper): muchos Haridāsa, Kṛṣṇadāsa, Govinda, Jagannātha… que son personas
   distintas de otras épocas. Es la etiqueta fija `NAMESAKES = "Homónimos"` (`api.ts`, `isNamesake`;
   **sin cambio de DATA_VERSION**), puesta con `store::set_tag` (orden `set_tag`). En el panel, grupo
   «Homónimos» entre la Guru Paramparā y Otros vaiṣṇavas, con un subtítulo por nombre (`namesakeKey` /
   `namesakeLabel` en `Sidebar.tsx`: el primer nombre sin títulos, con su «dāsa» — «Kṛṣṇa dāsa» =
   «Kṛṣṇadāsa»; los Jagannātha juntos y los Jagannātha Dāsa aparte). Salen de Otros vaiṣṇavas (si
   están en el árbol, siguen también en él). Nunca salen en rojo ni como repetidas (`duplicateGroups`,
   `possibleRepeats`, «¿La misma persona?»). Para mandarlas: cuadradito (icono de personas) junto a cada
   ficha parecida, «Todas a Homónimos» (esta y las parecidas), y botón derecho › «Mandar a Homónimos» /
   «Sacar de Homónimos». También se quita borrando la etiqueta al editar la ficha.
2. Rojo de las repetidas también en el árbol dibujado (`TreeView` usa `possibleRepeats`, clase
   `.tree-node.repeated`; el título dice a cuál se parece). En la copia: 22 de 261.
3. Al mover un trozo, título propuesto = su primera línea sin marcas Markdown (`firstLine` en
   `Dialogs.tsx`, máx. 80 letras).

### Hecho el 02-11-2026, publicado en la 0.7.6
1. «Unir sus textos en uno solo» (ya existía en el menú «⋯», `join_person_texts`) sale también como botón
   a la derecha del título «Textos» cuando la ficha tiene más de uno (`joinMe` en `PersonView.tsx`).
2. «¿La misma persona?»: una X en cada ficha parecida (`notSame([s])`) para quitarla sola.

### Hecho el 02-11-2026, publicado en la 0.7.5
1. **Mover un trozo de texto a otra ficha** (idea de Whisper, para textos como «Haridāsa» que juntan
   a varias personas del mismo nombre): seleccionar en el lector o en el texto de la ficha › botón
   derecho › «Mover a otra ficha…» (`MoveTextDialog`): ficha existente o nueva. `store::move_text`
   busca el trozo por sus palabras (`find_fragment`: primeras y últimas 6, líneas enteras; las marcas
   Markdown no importan), lo quita (el texto guarda su versión) y crea un texto nuevo para la otra ficha
   en la misma carpeta. Probado en la copia: Haridāsa → Haridāsa Dvija.
2. Ficha › «¿La misma persona?» › **«No son la misma persona»**: guarda cada pareja en `person_distinct`;
   la sección deja de proponerlas y el rojo del panel se quita (`PersonView` lee `listDistinct`).

### Hecho el 02-11-2026 (publicado en la 0.7.4)
1. **Árbol hondo en el panel** (`Sidebar.tsx`): la sangría por nivel baja de 16 a 6 px según lo hondo
   del árbol abierto y el ancho del panel (`INDENT`, `MIN_INDENT`, `NAME_ROOM`, ResizeObserver); si aun
   así no cabe, el árbol se desliza (margen negativo `shift`, `.parampara { overflow: hidden }`) hasta
   la fila pulsada o la rama abierta. El nombre tiene `min-width: 7em`.
2. **Tipos de relación nuevos**: `vani` (śikṣā por vāṇī: sin trato en vida — Narottama → Viśvanātha;
   Whisper eligió el nombre), `sannyasa`, `vesa` (bābājī veśa). Solo valores de `kind`
   (`store::TREE_KINDS`, `api.ts TREE_KINDS / lineOfKind`): **sin cambio de DATA_VERSION**. vāṇī va en
   la «Línea de śikṣā»; sannyāsa y veśa en ninguna línea (solo árbol completo / deslizador). Color
   `--saffron` para sannyāsa (continua) y veśa (rayas); vāṇī de rayas tenue.
3. **Árbol → fichas**: `store::Pending` (lee cada ficha una vez, cambia en memoria y escribe al final)
   lo usan `relate`, `unrelate` (nuevo: al sacar a alguien del árbol o subirlo al primer nivel, la app
   pregunta si quitarlo también de las fichas) y `sync_tree` (nuevo: Ajustes › Revisar › «Pasar la
   Guru Paramparā a las fichas», primero muestra la lista y luego escribe; solo añade). Nombres con
   coma se escriben dados la vuelta (`in_list`: «Nityānanda Prabhu, Śrīla» → «Śrīla Nityānanda Prabhu»).
   En la copia de pruebas: 46 fichas, 200 discípulos y 24 gurus. **Antes de pulsarlo** conviene que
   Whisper una las fichas repetidas (saldrían dos veces: «Bhakti Dayita Mādhava» y «Dayita Mādhava
   Gosvāmī Mahārāja»…) y revise tipos (Prabhupāda está como dīkṣā de Keśava: debería ser sannyāsa).
4. **Fichas quizá repetidas en rojo** en el panel Personas (`Review.tsx possibleRepeats`: los grupos de
   `duplicateGroups` y, en el árbol, mismo nombre sin títulos `looseKey`); el título dice a cuál se
   parece. Botón derecho › «No es una ficha repetida» guarda cada pareja en `person_distinct`
   (`markDistinct([id, otro])`). En la copia: 136 en rojo, 45 en el árbol; ninguna pareja estaba
   guardada como distinta (las 13 del 31-10 vuelven a salir hasta que Whisper las marque).
5. Botón derecho › **«Colorear su línea hasta arriba»** (`markLine` en `App.tsx`): la ficha y todos sus
   gurus del árbol con su color (verde si no tiene).
6. **Otros gurus fuera del árbol**: en «Otros gurus» se puede elegir cualquier ficha; `store::set_links`
   mete en el primer nivel del árbol al guru que no estaba (para dibujar p. ej. Bipin Bihārī → Bhaktivinoda).
7. **Comprobar los datos** (`check.rs`, Ajustes › Revisar): solo lee. Tipos en `check::KINDS` (textos en
   `t.checkGroup` / `t.checkItem`): nombres-trozo, gurus distintos árbol/ficha, gurus o discípulos de la
   ficha no unidos en el árbol, vidas que no coinciden (salvo vāṇī / asociado), fechas imposibles, gurus
   sin ficha, y (al final, largos) relaciones que solo dice una de las dos fichas. Las listas se parten
   por comas fuera de paréntesis. En la copia: ~400 avisos, casi todos del árbol.
8. **Enlaces web en Notas** (`WebLinks` en `PersonView.tsx`): https://… se abre en el navegador.

### Hecho el 01-11-2026 (tarde)
1. Whisper actualiza a la 0.5.2 (comprueba que la actualización automática desde la 0.5.1 funciona) y la
   revisa: árbol con tipos de relación, arrastrar bajo otro guru, Digdarśanī en la línea de tiempo,
   propuestas del Digdarśanī en Rellenar fichas.
2. **Comparar dos modelos para «Rellenar fichas con IA»**: `qwen2.5:7b` (el actual, 4,7 GB, ~14 s por
   ficha) y **`qwen3.5:4b`** (más pequeño y más nuevo; comprobar el nombre exacto en Ollama antes de
   descargarlo). Pasar **las mismas fichas** por los dos (p. ej. 974, 332, 556, 1089 con `ai_real`,
   en una copia) y comparar aciertos, errores (fechas confundidas, discípulos inventados) y tiempo.
   Whisper elige. Hacer el modelo **elegible en Ajustes** en vez de la constante `ai::MODEL`.
   Con la RTX 3050 (8 GB): hasta ~8B cabe entero; 12–14B no cabe y con el i5-7500 sería muy lento.
   **Hecho el 01-11-2026 (publicado en la 0.6.1; Whisper eligió qwen3.5:4b):** el modelo se elige en Ajustes › Rellenar fichas (meta
   `ai_model`, por defecto `qwen3.5:4b` desde la 0.6.1; `ai::SUGGESTED`; `"think": false` para los qwen3).
   Comparación (BIO_MODEL en `ai_real`): qwen2.5:7b ~13 s/ficha, copia párrafos enteros como prueba,
   inventó discípulos en 1089 (Bhakta y Menaka solo vivían en el templo), puso la misma fecha de
   aparición y desaparición, y en 332 la respuesta se cortó (JSON roto). qwen3.5:4b ~6 s/ficha,
   respuestas cortas y correctas (332 muy bien), sin inventar discípulos, pero a menudo deja la
   prueba («evidence») vacía y entonces el filtro descarta el dato; en 1089 puso «106 years old»
   como desaparición (una edad, no una fecha).
3. Luego Whisper lanza «Probar con 10 fichas» y, si le convence, «Leer todas las fichas».
4. **Estilo «Windows 11»** (publicado en la 0.6.0): tercer estilo de la app
   (`data-skin="fluent"`, junto a «VS Code» y «Clásico»), inspirado en K-Desktop
   (github.com/Kobayashi82/K-Desktop, C#/WPF: solo se copia el aspecto). Acento amarillo `#f5c542`
   con letra oscura (`--on-accent`). Hecho: Ajustes ocupa la ventana; columna de secciones con icono
   en cuadro y una línea de explicación (`t.settingsHints`); bloques (`Card`) con filas (`Row`:
   nombre + explicación a la izquierda, control a la derecha) en `Settings.tsx`; CSS al final de
   `styles.css`. Whisper lo aprobó. Hecho también: barra de la izquierda (`components/Rail.tsx`,
   solo en este estilo): Inicio / Guru Paramparā / Línea de tiempo, luego los paneles Personas /
   Biblioteca / Marcadores / Historial (pulsar el abierto lo cierra) y abajo Ajustes / Ayuda;
   solo iconos si la ventana mide menos de 1200 px (`railW` en `App.tsx` resta su ancho al
   repartir los paneles). En este estilo se ocultan las pestañas de la barra lateral y el logo
   de arriba. Hecho también: «Calendario» en la barra (vista `main.kind = "calendar"`: el mismo
   `Calendar.tsx` con `page`, 90 días y todos los eventos); ficha y lector en tarjetas sobre el
   fondo gris (títulos de apartado grandes, foto vacía en amarillo suave, títulos Markdown del
   estilo «Editor» en amarillo). Whisper lo aprobó. Hecho también: Inicio, resultados, menú
   contextual y diálogos (títulos en letra normal en vez de versalitas, esquinas de 6–8 px, sin
   sombras ni brillos; resultado elegido con raya amarilla). El estilo «Windows 11» cubre ya toda
   la app y es el estilo por defecto desde la 0.6.0. **Siguiente:** que Whisper lo use y diga qué
   retocar.
5. **Varios gurus en el árbol — HECHO y publicado en la 0.7.0 (DATA_VERSION 6).** Tabla
   `person_links`, `store::set_links` (sustituye la lista; ignora al guru del árbol), al unir fichas
   pasan a la que queda, al borrar se quitan; `PersonListItem.links`; Editar ficha › «Otros gurus en
   el árbol (śikṣā)» (componente `MoreGurus`, solo personas del árbol); panel: «+ śikṣā» con los
   nombres al pasar el ratón; árbol dibujado: líneas extra y **deslizador Dīkṣā ↔ Śikṣā** (`mix`):
   la Paramparā de dīkṣā y los cuadros que no están en una relación de śikṣā se aclaran; si el guru
   está en la misma columna o más a la derecha, la curva va por la izquierda. Probado en una copia
   (Nārāyaṇa Mahārāja 1809 ← Prabhupāda 125 y Vāmana 1810). Publicado en la 0.7.0 (Whisper lo pidió
   con la IA en 600 de 986 fichas). Texto original de la idea:
   **Idea aplazada (Whisper: «todavía no», 01-11-2026): varios gurus en el árbol.** Hoy cada ficha
   está bajo un solo guru (`person_tree`). Ejemplo: Śrī Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja
   (1809): dīkṣā de Bhakti Prajñāna Keśava, śikṣā de Bhaktivedānta Svāmī Prabhupāda (125) y de
   Vāmana Mahārāja. Propuesta: tabla nueva `person_links(person_id, guru_id, kind)` (DATA_VERSION 6
   + migración), apartado «Gurus de śikṣā en el árbol» en Editar ficha (elegir de la lista) y/o
   menú contextual; línea de rayas extra en `TreeView.tsx`, «+ śikṣā» con los nombres al pasar el
   ratón en el panel. Opcional: proponer los śikṣā leyendo el campo «Guru» (es prosa libre:
   «śikṣā: A and B», «(śikṣā guru)», «studied under…»), que Whisper acepte uno a uno.
   **Idea de Whisper para mostrarlo:** en el árbol dibujado, un **deslizador** (como el de volumen o
   brillo): a la izquierda solo la Paramparā de dīkṣā; al moverlo, el árbol de dīkṣā se aclara
   (opacidad) y van apareciendo las líneas de śikṣā (de rayas, en color de acento) hasta quedar
   resaltadas. En el centro se ven las dos.
7. **Orden en los árboles — publicado en la 0.7.1** (idea de Whisper): primero los
   discípulos sin discípulos y después los que tienen (sus ramas siguen debajo); dentro de cada grupo,
   el orden de arrastrar. Solo cambia cómo se muestra (`sortDisciples` en `api.ts`, usado por
   `Sidebar.tsx` y `TreeView.tsx`); no toca `person_tree.pos`.
8. **Datos de la ficha en tres columnas — publicado en la 0.7.1** (lo pidió Whisper):
   Guru / Discípulos · Aparición / Desaparición · Lugar / Obras; Notas a lo ancho debajo
   (`PersonView.tsx`: `facts` por columnas, clases `.facts-col` y `.fact`). Los nombres largos del
   guru ya no se salen de su tarjeta (`.facts dd .chip` con salto de línea).
9. **Acercar / alejar el árbol dibujado — publicado en la 0.7.2** (lo pidió Whisper):
   botones − % + y «Ver el árbol entero», Ctrl + rueda (acerca donde está el ratón; listener no
   pasivo), arrastrar el fondo para moverse; el árbol tiene su propio recuadro que llena la pantalla
   (`.tree-page`); el tamaño se recuerda (`bio.treeZoom`).
10. **Marcas de colores — publicado en la 0.7.3** (idea de Whisper): doble clic en un nombre
   (panel o árbol dibujado): amarillo → verde → azul → sin color. Se guardan en `meta` «tree_marks»
    (JSON {id: color}; comandos `tree_marks` / `set_tree_marks`): no cambia el formato.
11. **Tres vistas del árbol dibujado — publicado en la 0.7.3** (idea de Whisper): «Todo» (con
    el deslizador) · «Línea de dīkṣā» (cada uno bajo su guru de dīkṣā: su sitio si es dīkṣā o un
    «otro guru» dīkṣā; sin guru de dīkṣā en el árbol = rama propia) · «Línea de śikṣā» (solo quien
    está en una relación de śikṣā y los gurus que llevan hasta ellos, subiendo por el árbol para que la
    línea no se corte). `arrange()` en `TreeView.tsx`; la vista se recuerda (`bio.treeLine`). Para
    alargar la línea de śikṣā hay que añadir las relaciones que faltan (p. ej. Narottama ← Kṛṣṇadāsa
    Kavirāja, Viśvanātha ← Narottama, Bhaktisiddhānta ← Bhaktivinoda).
12. **Árbol corregido en los datos de Whisper (01-11-2026)**, con `fixtree.cjs` (scratchpad) y copia
    previa «Gaudiya Vaisnavas DB antes de corregir el árbol 2026-11-01.db»: 14 tipos (Caitanya dīkṣā de
    Īśvara Purī; Sanātana, Gopāla Bhaṭṭa, Raghunātha Bhaṭṭa, Raghunātha dāsa, Kṛṣṇadāsa Kavirāja,
    Śyāmānanda, Baladeva, Jagannātha dāsa, Bhaktivinoda, Gaura Kiśora → śikṣā; Svarūpa, Rāmānanda,
    Haridāsa → pārṣada) y 10 discípulos de Narottama movidos de Lokanātha a Narottama. Quedan para
    Whisper: Lokanātha y Śrīvāsa (¿pārṣadas de Caitanya?), fichas repetidas y campos raros.
6. **Fichas repetidas de la misma persona** (Whisper, 01-11-2026): 1809 / 995 (Nārāyaṇa Gosvāmī
   Mahārāja) y 125 / 1516 (Prabhupāda) son la misma persona; **las une Whisper**. Idea para más
   adelante: marcar en otro color las fichas que podrían estar repetidas (p. ej. «Apellido, Nombre»
   al revés de otra) para que Whisper las examine y las una. Nunca unir sin que lo decida Whisper
   (ver las 13 «uniones claras» rechazadas el 31-10-2026).

### Plan acordado el 31-10-2026
1. **Probar la actualización automática** (01-11-2026: publicada la 0.5.1 para ello). El usuario instala la 0.5.0 a mano (la 0.4.2 no sabe
   actualizarse; al desinstalar, **no marcar «Borrar los datos»**). Para probar que se actualiza sola
   hace falta publicar después una 0.5.1 (con `npm run app:build` y subir `latest.json`): la 0.5.0
   instalada debería ofrecer «Actualizar ahora» en la barra de estado.
2. **Rellenar fichas con IA local** (fuente «ai» en `fill.rs`): un modelo de Ollama (p. ej. gemma3 o
   qwen2.5 pequeño, que quepa en la RTX 3050) lee el texto de cada ficha de «Otros vaiṣṇavas» y
   devuelve JSON {appearance, disappearance, place, guru, disciples, works, notes} + la frase de donde
   sale cada dato (`evidence`); solo lo que diga el texto, en inglés como los textos. Va con
   `fill::add(..., "ai", evidence, guru_id)` y sale en Ajustes › Rellenar fichas para aceptar/descartar.
   En segundo plano, con progreso y botón de parar (como Significado), y retomable. **Lo lanza el
   usuario, no Claude.** Fichas con textos muy cortos: saltarlas o juntarlas.
3. Revisar en Ajustes › Rellenar fichas las 93 propuestas (88 fechas del calendario, 5 gurus; ojo con
   «Mādhava ← Vāmana Gosvāmī», nombre corto, puede ser otra persona).

- Repasar en Ajustes › Revisar: 57 grupos de fichas repetidas, 10 títulos dudosos, 15 textos vacíos.
  31-10-2026: Claude propuso 13 uniones; **el usuario dice que NO son la misma persona: no unirlas**
  (ni proponerlas otra vez). Se movieron a su ficha 16 PDF que estaban en una ficha equivocada
  (Lokanatha dasa v.1–3 → Lokanātha Gosvāmī, Sanatana v.2–4 → Sanātana Gosvāmī, Vrindavana dasa
  v.1–5 → Vṛndāvana dāsa Ṭhākura, y Radhamohana, Radhavallabha, Sundarananda, Jagadananda, Damodara);
  copia previa «biodata antes de mover PDF.db». Lo demás queda como estaba, para que lo revise él.
- OCR del único PDF escaneado («Krishna dasa babaji - v.1»): no se metió un motor de OCR en la app
  por un solo archivo; se podría transcribir aparte.
- Firma digital del .exe (quita el aviso de Windows): cuesta un certificado anual; no se ha hecho.
- Rellenar las fichas (fechas, guru, discípulos…) a partir de los textos: **hecho para las 33 de la
  Guru Paramparā** (26-10-2026, leyendo Claude los textos; solo campos vacíos, en inglés como los
  textos). Quedan las de «Otros vaiṣṇavas».
- Enlaces de nombres: ahora se calculan en la pantalla cada vez; si algún día va lento con textos
  muy largos, se podría calcular en Rust.
