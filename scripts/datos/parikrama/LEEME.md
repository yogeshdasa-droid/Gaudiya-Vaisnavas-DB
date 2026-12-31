# Parikramās: cómo se hace una ruta

La página es `src/components/Parikrama.tsx`; las rutas, `src/parikramas.ts` (DESARROLLO.md §5, «Parikramā»). Regla: **no inventar**
puntos, órdenes, distancias ni pasatiempos. Lo que no es seguro se dice («approximate» en «Dónde») o se queda sin punto.

## Los pasos (así se hizo Govardhana)
1. **El orden y los textos** (Whisper, 30-12-2026: «we have for reference» estos libros): Vraja, el Śrī Vraja-maṇḍala Parikramā. **Leer la 1.ª ed. (#5893)**: el mismo texto, limpio y con todos los signos; la 2.ª (#5894)
   está sin signos y con fallos de lectura, pero tiene las fotos y los mapas buenos (la página del PDF es la del libro + 22), y a veces corrige a la 1.ª. Navadvīpa: *Navadvīpa-Dhāma* (#5843) y su *Pocket Guide* (#5878), con signos.
2. **El camino**: su relación en OpenStreetMap (la de Govardhana es la 4745103), simplificada a 100–150 puntos (`path`). Poner el `credit`.
3. **Los puntos** de los lugares que falten: OpenStreetMap (Overpass) → el estanque, el templo o la aldea en el satélite (`satelite.mjs`), donde lo ponen el libro y sus mapas.
   Con un mapa dibujado (los de `read me`: Rādhā-kuṇḍa, Mathurā y Nandagāon), `mapa.mjs`: con las esquinas de los estanques y los cruces lo pone sobre el terreno, y dice cuánto se equivoca.
4. **Los tīrthas que falten**: un plan como `govardhana.mjs`. `node fotos.mjs <plan> <carpeta>` saca las fotos del PDF (uso privado: nunca al repositorio);
   `node poner.mjs <plan> <carpeta> <puerto>` los crea por su nombre exacto (dos veces = nada). Primero en una copia.
5. La ruta en `parikramas.ts`, con su prueba. Comprobar que cada parada encuentra lo suyo en la biblioteca (`find`): «Pālei» sola traía a la gopī Pālī.
6. **Qué encuentra cada parada**: mirarlo una a una en la app. Una palabra de 5 letras o más se busca también dentro de otras en los títulos («ravel» en «Travel», «rawal» en «Withdrawal»): mejor entre comillas y con lo que la rodea («at ravel»).
   La que en un texto es otra cosa («yāvat», en sánscrito) va en `names`: se busca solo en los nombres.
7. Nombres repetidos: la zona entre paréntesis («Brahma-kuṇḍa (Govardhana)»); `saysPlace` separa a su gente. Van varias veces Cīra-ghāṭa, Caraṇa-pahāḍī, Mukhāravinda y Brahma-kuṇḍa.

## Las vueltas cortas (Whisper, 29-12-2026; `read me\Small PArikramas.txt`)
El texto dice él mismo que el orden cambia según por dónde se empiece: cada parada, comprobada con el libro. Hechas todas las que pidió; quedarían, si quiere, Varṣāṇā (4 millas) y Kāmyavana (14).
- **Vṛndāvana**: hecha (`vrndavana.mjs`; 30-12-2026), 10,1 km. El orden es el del camino por el mapa del libro, desde su número 1; los templos de dentro de la ciudad, detrás de la parada desde la que se va a ellos.
- **Rādhā-kuṇḍa** (`radha-kunda.mjs`), **Mathurā** (`mathura.mjs`, 36 paradas), **Nandagrāma** (`nandagrama.mjs`, 24) y **Bhāṇḍīravana** (`bhandiravana.mjs`, 7): hechas (30-12-2026).
- **Sin punto**: en Mathurā, Bali’s ṭīlā, Akrūra-bhavana, Kubjā-kūpa, Rajaka-badha-ṭīlā y Sapta-sāmudrī-kūpa; en Nandagrāma, Pānīhārī-kuṇḍa, Phulvārī/Sāhasī y Jogiyā-sthala.

Distancias del libro: Govardhana 14 millas, Kāmyavana 14, Vṛndāvana 10, Mathurā 10, Varṣāṇā 4, Nandagāon 4.

## Las grandes, de varios días

**Vraja-maṇḍala, 2009**: hecha (`vraja.mjs`; 30-12-2026), 22 días y 97 paradas. Los días de una vuelta corta llevan `round` (el botón que la abre); los caminos, en `src/parikramaPaths.ts` (servicio de rutas de OpenStreetMap: por carretera los de autobús,
a pie los demás). Fuera, por no estar en el libro con ese nombre: «Nandakhirak» y «Dohni kunda». Sin punto: el Giridhārī Gauḍīya Maṭha. El programa no dice de dónde salieron el primer día (Durvāsā’s āśrama): en el mapa, desde Vṛndāvana. El programa
(`read me\orden vrindavav parikrama.txt`; octubre; BUS = se va en autobús):
- 5: Kāliya-daha, Prabodhānanda, Sanātana, Madana-mohana, Dāna-galī · 6: Sevā-kuñja, Rādhā-Dāmodara, Imlītalā, Śṛṅgāravaṭa · 7: Baelvana · 8: Nidhuvana, Rādhā-ramaṇa, Gokulānanda, Gopīnātha, Śyāmasundara
- 9 BUS: Madhuvana, Tālavana, Kumudavana, Māna-sarovara, Māṭhavana, Bhadravana, Bhāṇḍīravana · 10: Dhīra-samīra, Vaṁśīvaṭa, Gopeśvara, Govindadeva
- 11 BUS: Lohavana, Rāval, Brahmāṇḍa-ghāṭa, Mahāvana-Gokula, Dāūjī · 13 BUS: Khelanavana, Rāma-ghāṭa, Vihāravana, Cīra-ghāṭa, Vatsavana, Garuḍa-Govinda
- 14: la vuelta de Vṛndāvana · 15: Bhatrol, Akrūra-ghāṭa · 16 BUS: Bahulāvana, Paiṭhā, Candra-sarovara · 17: la vuelta de Govardhana
- 19: Rādhā-kuṇḍa, Uddhava-kuṇḍa, Kusuma-sarovara · 20: Harideva, Brahma-kuṇḍa, Cakaleśvara, Mukhāravinda, Sanātana · 23: Killola, Gvāla-pokharā, Śyāma-talaiyā, Ratna-vedī, Caraṇa-cihna, Nārada-kuṇḍa
- 24 BUS: Kāmyavana · 26 BUS: Nandagrāma · 28 BUS: Khadiravana, Kokilāvana, Jāvaṭa, Baiṭhana, Caraṇa-pahāḍī · 31 BUS: Varṣāṇā

**Navadvīpa-dhāma, 2008** (purebhakti.com/events/upcoming-events/863-sri-gaura-mandala-parikrama-march-15th-22nd-2008; marzo). La de la app no es esta: es la del Pocket Guide (cinco días, `navadvipa.mjs`). De este programa solo queda por usar el calendario.
- 15: llegada, saṅkalpa, samādhi de Śrīla Bhaktivedānta Trivikrama Mahārāja
- 16, Antardvīpa (1): Janmabhiṭā, Śrīvāsa Aṅgan, Advaita Bhavan, Caitanya Gauḍīya Maṭha, samādhi de Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura, Śrīdhara Aṅgan, Murāri Gupta, Chānd Kāzī
- 17, Rudradvīpa (2): Rudrapāḍa, Śaṅkapura, Idrākapura, Gaṅgeraḍāṅga; Sīmantadvīpa (3): Simuliyā, Śaraḍāṅga, Meghāra Caḍā, Belapukura, samādhi de Jagannātha dāsa Bābājī, Pauḍāmātalā
- 18, Godrumadvīpa (4): Svarūpagañja, Gādigāchā, Surabhi-kuñja, Svānanda-sukhada-kuñja, Suvarṇa-vihāra, Harihara-kṣetra, Narasiṁha Palli; Madhyadvīpa (5): Mājidā, Hāṭḍāṅgā, Ānandavāsa, Vāmanapurā, Haṁsavāhana
- 19, Koladvīpa (6): Gadakhālir Kola, Tegharira Kola, Koler āmāda, Kolera Gaṅgā, Kolera Daha, Samudragaḍa, Cāṁpāhāṭi; Ṛtudvīpa (7): Rātupura
- 20, Jahnudvīpa (8): Jānnagara, Vidyānagara; Modadrumadvīpa (9): Māmagāchi, Ārkaṭīlā, Ekaḍālā, Mātāpura · 21: Gaura-pūrṇimā · 22: fiesta de Jagannātha Miśra

## Una de varios días (así se hizo Navadvīpa)
- Los días y su orden, del *Pocket Guide* (p. 3 y 55–59, con un mapa por día); los textos, de *Navadvīpa-Dhāma*. En `parikramas.ts`: `days`, `day` en cada parada y un `path` por día.
- El plan dice de qué libro son las fotos (`PDF`, `GUIDE`) y qué se pone en «Fuente» (`BOOK`, `MAPPED`, `CREDIT`); sin ellos, los del Vraja-maṇḍala Parikramā.
- Un tīrtha que ya estaba con el punto mal: `POINTS`. Fue con 11 de Navadvīpa (Māyāpur, Sīmantadvīpa, Godrumadvīpa…).
- Se quedó fuera Pūrvasthalī: no está en los cinco días del Pocket Guide.
- Las fotos viejas de los tīrthas de Navadvīpa que ya estaban (Godrumadvīpa…) tienen el borde roto del libro: se podrían recortar otra vez.

## Varṣāṇā y Kāmyavana (31-12-2026): lo que hay que saber
- Planes: `varsana.mjs` y `kamyavana.mjs`; los caminos los hizo `camino.mjs` con las calles que baja `camino-osm.mjs` (leen y escriben en la carpeta desde la que se lanzan).
- **Varṣāṇā**: el orden es el del camino, comprobado con el mapa del libro (p. 316) y con holydham.com. Aproximados: Vrajeśvara Mahādeva y Dohanī-kuṇḍa (OpenStreetMap llama así a otro estanque). Sin punto: Muktā-kuṇḍa.
- **Kāmyavana**: el libro no trae mapa ni dice el camino; el orden es el de los caminos que unen las paradas, y la app lo dice (`byRoad`). Sin punto: Manokāmanā, Yaśodā-kuṇḍa, Setubandha, Vihvala, Yaśodharā, la bhajana-sthalī de Prabodhānanda Sarasvatī (el libro la pone junto a Luk-lukī; la guía, en Surabhi-kuṇḍa) y Prayāga, Dvārakā y Nārada-kuṇḍa. Aproximado: Gayā-kuṇḍa. Corregidos con Wikidata y el satélite: Vyomāsura, Bhojana-thālī, Kāmeśvara y Dharma-kuṇḍa.

## Navadvīpa: lo que falta por comprobar
- **Sin punto**: Naimiṣāraṇya y Haṁsavāhana, Brāhmaṇa-puṣkara, Pañcaveṇī, Kuliyā-dharmaśālā, la kuṭī de Vaṁśī dāsa Bābājī, el Caitanya Sārasvata Gauḍīya Maṭha, Rudradvīpa y Bhīṣma-ṭilā.
- **Aproximados**: Gopīnātha y Caitanya Gauḍīya Maṭha, los cuatro ghāṭas, el samādhi de Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura, el Rādhā-kuṇḍa del Caitanya Maṭha, Svānanda-sukhada-kuñja, Harihara-kṣetra, Mālañcapāḍā, Nidayā-ghāṭa, Samudragaḍa, Vidyānagara,
  el Rādhā-kuṇḍa escondido, las casas de Sāraṅga Murāri y de Vṛndāvana dāsa Ṭhākura, Māmagāchi, Jānnagara, Vaikuṇṭhapura, Mahatpura, Madhyadvīpa y Uccahaṭṭa.

## Vṛndāvana: lo que hay que saber
- Exactos, los templos y ghāṭas que OpenStreetMap tiene por su nombre; los demás («approximate»), del mapa del libro (p. 570–571) puesto sobre las calles con `mapa.mjs`.

## Rādhā-kuṇḍa: lo que hay que saber
- Exactos: Jāhnavā-devī, el puṣpa-samādhi, Lalitā-kuṇḍa, Tamāla-talā, Saṅgama y Mālyahāriṇī-kuṇḍa (la guía de holydham.com la pone en el mismo estanque: a 250 m del templo de Kuñjabihārī, a la izquierda donde el camino tuerce). Los otros 27, del mapa del libro: «approximate», a unos diez o veinte metros.
- Los tres samādhis: la foto y el letrero de la puerta dicen Raghunātha Bhaṭṭa; el mapa y la 1.ª edición, Bhūgarbha. La ficha dice las dos cosas.
- La visión de Sanātana Gosvāmī: el libro la cuenta en Jhūlana-talā (p. 154) y en Govinda-ghāṭa (p. 168).

## Govardhana: lo que falta por comprobar
- **Sin punto**: Go-ghāṭa, Indradhvaja-vedī y el lugar donde apareció Śrī Nāthajī.
- **Aproximados**: Mukharāī, Ratna-siṁhāsana, Śyāma-kuṭī, Gvāla-pokharā, Killola, Pālei, Manasā-devī, Mukhāravinda (Mānasī-gaṅgā), Ṛṇa y Pāpa-mocana, Dāna-nivartana,
  Gaurī-tīrtha, Apsarā y Navala, la cueva de Rāghava, Rudra-kuṇḍa, Annakūṭa-sthalī, Bilachū, Sakhī-sthalī y Cakleśvara (en el satélite, junto a la bhajana-kuṭī: ≈ 27.4986, 77.4641).
