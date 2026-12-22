@echo off
rem Fase A: libros de Calibre leidos otra vez con su forma (titulos, versos, recuadros) a O:\CHECK PDFS\estructura.
rem Se puede parar y relanzar: salta lo hecho. Luego cargar-todos.mjs (con la app cerrada).
cd /d "%~dp0"
node convertir-todos.mjs --a-la-vez=2 >> "O:\CHECK PDFS\estructura\salida.txt" 2>&1
