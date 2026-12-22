@echo off
rem OCR de los escaneados que faltan (Calibre) y luego los 3 de «08 Spiritual Books». Se puede parar y relanzar:
rem cada libro hecho se salta. Lanzado con prioridad baja (start /low) para no frenar el PC.
cd /d "%~dp0"
node lote-tesseract.mjs --a-la-vez=3 >> "O:\CHECK PDFS\ocr-tess\salida.txt" 2>&1
node lote-tesseract.mjs lista-08.json --a-la-vez=3 >> "O:\CHECK PDFS\ocr-tess\salida.txt" 2>&1
