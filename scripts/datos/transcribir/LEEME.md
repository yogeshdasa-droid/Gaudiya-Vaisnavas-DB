# Transcribir charlas en hindi, bengalí e inglés (31-12-2026)

Whisper: «si quiero transcribir más audios, ¿cómo lo hago?». Lo usa él solo: `O:\Gaudiya Vaisnavas DB\Transcribir`, arrastrando audios al icono «Arrastra aquí los audios» (o doble clic). `transcribir.py` es el programa; allí está copiado en `programa/` (si se cambia aquí, copiarlo allí).

- **Dentro de `programa`**: `modelo` (`bodhan-ai/indic-transcribe-core`, 4,9 GB, con sus programas leídos antes de usarlos) y `python` (entorno de `uv`: `torch` y `torchaudio` cu128, `transformers`, `sentencepiece`, `soundfile`, `safetensors`, `av`). El entorno usa el Python 3.12 de `%APPDATA%\uv\python`: sin él no arranca. No necesita internet ni clave.
- **Cómo va**: lee cualquier audio o vídeo (`av`); corta cada 16–29 s donde menos suena (más de 30 s, el modelo se pierde); mira en qué lengua está cada trozo, solo entre las tres; y si en el hindi o el bengalí hay muchas palabras inglesas (`LOANS`), lo pasa también en inglés. 7 trozos a la vez; si falta memoria en la tarjeta, menos.
- **Los textos van a `Textos`, y no al lado del audio**: en Biblioteca la app los encontraría y se mezclarían con los buenos.
- **Lo que hace bien**: bengalí leído (medido con la letra de #7093: 76 % de palabras iguales y 89 % casi iguales en la segunda lectura; 60 % y 83 % en la primera) y el hindi de Śrīla Gurudeva, que se sigue (juzgado leyendo, sin texto con que medir).
- **Lo que hace mal**: nombres, términos y versos en sánscrito; el inglés oído de lejos. Los modos «mixed» y «romanised» escriben lo mismo que «native»: las letras latinas las pone `latin`.
- **Cantos**: sin probar con este modelo. Otro programa, probado el mismo día para saber de qué canción es una grabación, no acertó ninguna de cuatro, y Whisper pidió quitarlo: no volver a proponerlo.
- Nada de esto es fuente: a la biblioteca, solo escuchado y corregido, y dicho que lo escribió el ordenador.
