@echo off
rem Segunda pasada (pdf.js + Tesseract devanāgarī/latín) para los escaneados que salieron casi vacíos.
rem Espera a que termine lote-tesseract.mjs. Se puede relanzar: salta los ya repasados (<id>.vacio.txt).
cd /d "%~dp0"
node lote-pdfjs.mjs --esperar --a-la-vez=3 >> "O:\CHECK PDFS\ocr-tess\salida-pdfjs.txt" 2>&1
