# Parikramās: cómo se hace una ruta

La página es `src/components/Parikrama.tsx`; las rutas, `src/parikramas.ts` (DESARROLLO.md §5, «Parikramā»). Regla: **no inventar**
puntos, órdenes, distancias ni pasatiempos. Lo que no es seguro se dice («approximate» en «Dónde») o se queda sin punto.

## Los pasos (así se hizo Govardhana)
1. **El orden y los textos**, del Śrī Vraja-maṇḍala Parikramā (2.ª ed., ficha de texto #5894; la página del PDF es la del libro + 22), o del libro de esa vuelta.
2. **El camino**: su relación en OpenStreetMap (la de Govardhana es la 4745103), simplificada a 100–150 puntos (`path`). Poner el `credit`.
3. **Los puntos** de los lugares que falten: OpenStreetMap (Overpass) → el estanque, el templo o la aldea en el satélite (`satelite.mjs`), donde lo ponen el libro y sus mapas.
4. **Los tīrthas que falten**: un plan como `govardhana.mjs`. `node fotos.mjs <plan> <carpeta>` saca las fotos del PDF (uso privado: nunca al repositorio);
   `node poner.mjs <plan> <carpeta> <puerto>` los crea por su nombre exacto (dos veces = nada). Primero en una copia.
5. La ruta en `parikramas.ts`, con su prueba. Comprobar que cada parada encuentra lo suyo en la biblioteca (`find`): «Pālei» sola traía a la gopī Pālī.
6. Nombres repetidos: la zona entre paréntesis («Brahma-kuṇḍa (Govardhana)»); `saysPlace` separa a su gente. Van varias veces Cīra-ghāṭa, Caraṇa-pahāḍī, Mukhāravinda y Brahma-kuṇḍa.

## Las vueltas cortas que faltan (Whisper, 29-12-2026; `read me\Small PArikramas.txt`)
El texto dice él mismo que el orden cambia según por dónde se empiece: **comprobar cada parada con el libro**; lo que no cuadre, «por comprobar».
- **Vṛndāvana** (≈ 11–13 km; el libro dice 10 millas para la suya: mirar si es la misma vuelta): Bāṅke-bihārī, ISKCON o Govindadeva → Sevā-kuñja y Nidhuvana → Madana-mohana → Imlītalā y los ghāṭas → Cīra-ghāṭa → Keśī-ghāṭa.
- **Bhāṇḍīravana**: Bhāṇḍīravana → Vaṁśīvaṭa → templo de Dāūjī → Bhāṇḍīra-bihārī.
- **Rādhā-kuṇḍa**: la buscará Whisper.

Distancias del libro: Govardhana 14 millas, Kāmyavana 14, Vṛndāvana 10, Mathurā 10, Varṣāṇā 4, Nandagāon 4.

## Las grandes, de varios días

**Vraja-maṇḍala, 2009** (`read me\orden vrindavav parikrama.txt`; octubre; BUS = se va en autobús):
- 5: Kāliya-daha, Prabodhānanda, Sanātana, Madana-mohana, Dāna-galī · 6: Sevā-kuñja, Rādhā-Dāmodara, Imlītalā, Śṛṅgāravaṭa · 7: Baelvana · 8: Nidhuvana, Rādhā-ramaṇa, Gokulānanda, Gopīnātha, Śyāmasundara
- 9 BUS: Madhuvana, Tālavana, Kumudavana, Māna-sarovara, Māṭhavana, Bhadravana, Bhāṇḍīravana · 10: Dhīra-samīra, Vaṁśīvaṭa, Gopeśvara, Govindadeva
- 11 BUS: Lohavana, Rāval, Brahmāṇḍa-ghāṭa, Mahāvana-Gokula, Dāūjī · 13 BUS: Khelanavana, Rāma-ghāṭa, Vihāravana, Cīra-ghāṭa, Vatsavana, Garuḍa-Govinda
- 14: la vuelta de Vṛndāvana · 15: Bhatrol, Akrūra-ghāṭa · 16 BUS: Bahulāvana, Paiṭhā, Candra-sarovara · 17: la vuelta de Govardhana
- 19: Rādhā-kuṇḍa, Uddhava-kuṇḍa, Kusuma-sarovara · 20: Harideva, Brahma-kuṇḍa, Cakaleśvara, Mukhāravinda, Sanātana · 23: Killola, Gvāla-pokharā, Śyāma-talaiyā, Ratna-vedī, Caraṇa-cihna, Nārada-kuṇḍa
- 24 BUS: Kāmyavana · 26 BUS: Nandagrāma · 28 BUS: Khadiravana, Kokilāvana, Jāvaṭa, Baiṭhana, Caraṇa-pahāḍī · 31 BUS: Varṣāṇā

**Navadvīpa-dhāma, 2008** (purebhakti.com/events/upcoming-events/863-sri-gaura-mandala-parikrama-march-15th-22nd-2008; marzo). Tīrthas en la biblioteca: #25–37, 77, 138, 234–238.
- 15: llegada, saṅkalpa, samādhi de Śrīla Bhaktivedānta Trivikrama Mahārāja
- 16, Antardvīpa (1): Janmabhiṭā, Śrīvāsa Aṅgan, Advaita Bhavan, Caitanya Gauḍīya Maṭha, samādhi de Śrīla Bhaktisiddhānta Sarasvatī Ṭhākura, Śrīdhara Aṅgan, Murāri Gupta, Chānd Kāzī
- 17, Rudradvīpa (2): Rudrapāḍa, Śaṅkapura, Idrākapura, Gaṅgeraḍāṅga; Sīmantadvīpa (3): Simuliyā, Śaraḍāṅga, Meghāra Caḍā, Belapukura, samādhi de Jagannātha dāsa Bābājī, Pauḍāmātalā
- 18, Godrumadvīpa (4): Svarūpagañja, Gādigāchā, Surabhi-kuñja, Svānanda-sukhada-kuñja, Suvarṇa-vihāra, Harihara-kṣetra, Narasiṁha Palli; Madhyadvīpa (5): Mājidā, Hāṭḍāṅgā, Ānandavāsa, Vāmanapurā, Haṁsavāhana
- 19, Koladvīpa (6): Gadakhālir Kola, Tegharira Kola, Koler āmāda, Kolera Gaṅgā, Kolera Daha, Samudragaḍa, Cāṁpāhāṭi; Ṛtudvīpa (7): Rātupura
- 20, Jahnudvīpa (8): Jānnagara, Vidyānagara; Modadrumadvīpa (9): Māmagāchi, Ārkaṭīlā, Ekaḍālā, Mātāpura · 21: Gaura-pūrṇimā · 22: fiesta de Jagannātha Miśra

## Govardhana: lo que falta por comprobar
- **Sin punto**: Go-ghāṭa, Indradhvaja-vedī y el lugar donde apareció Śrī Nāthajī.
- **Aproximados**: Mukharāī, Ratna-siṁhāsana, Śyāma-kuṭī, Gvāla-pokharā, Killola, Pālei, Manasā-devī, Mukhāravinda (Mānasī-gaṅgā), Ṛṇa y Pāpa-mocana, Dāna-nivartana,
  Gaurī-tīrtha, Apsarā y Navala, la cueva de Rāghava, Rudra-kuṇḍa, Annakūṭa-sthalī, Bilachū, Sakhī-sthalī y Cakleśvara (en el satélite, junto a la bhajana-kuṭī: ≈ 27.4986, 77.4641).
