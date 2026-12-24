@echo off
rem Transcribe los audios en ingles sin charla escrita (Gaudiya Vaisnavas DB, 18-11-2026).
rem Se puede cerrar esta ventana cuando se quiera: al volver a abrir este archivo sigue donde lo dejo.
rem Cuanto lleva: estado.txt (en esta misma carpeta).
title Transcribiendo audios de Srila Gurudeva
cd /d O:\Whispers\idioma-mp3\transcribir
node transcribir.mjs >> salida.log 2>&1
