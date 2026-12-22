# OCR de un PDF escaneado con Tesseract (modelo «Latin» de tessdata_best: lee los diacríticos ā ī ū ṛ ṣ ṇ ṭ ḍ ṁ ś…,
# que el OCR de Windows confunde con ä ï ü…). Windows dibuja cada página (Windows.Data.Pdf) y Tesseract la lee.
# powershell -File ocr-tesseract.ps1 -Pdf "ruta.pdf" -Out "salida.txt" [-Pages 3] [-First 1] [-Lang Latin] [-Width 2000]
# Escribe «\f» entre páginas, como pdftotext / ocr-pdf.ps1 (sirve igual a cargar.mjs --ocr=).
# Tesseract: C:\Program Files\Tesseract-OCR; modelos en C:\Users\Yoges\tessdata (Latin, eng, Devanagari).
param([string]$Pdf, [string]$Out, [int]$Pages = 0, [int]$First = 1, [string]$Lang = "Latin", [int]$Width = 2000)
$ErrorActionPreference = "Stop"
$tess = "C:\Program Files\Tesseract-OCR\tesseract.exe"
$tessdata = "C:\Users\Yoges\tessdata"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.FileAccessMode, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapEncoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$gen = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq "IAsyncOperation``1" })[0]
$act = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq "IAsyncAction" })[0]
function Await($op, [Type]$type) { $t = $gen.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
function AwaitAction($op) { $t = $act.Invoke($null, @($op)); $t.Wait(-1) | Out-Null }

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Get-Item -LiteralPath $Pdf).FullName)) ([Windows.Storage.StorageFile])
$doc = Await ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$tmp = Join-Path $env:TEMP ("ocrt-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory $tmp | Out-Null
$last = $doc.PageCount
if ($Pages -gt 0) { $last = [Math]::Min($last, $First - 1 + $Pages) }
$sb = New-Object System.Text.StringBuilder
# Each page read is kept in «<Out>.paginas\NNNNN.txt»: if the OCR is stopped, the next run goes on from where it was.
$cache = "$Out.paginas"
New-Item -ItemType Directory -Force $cache | Out-Null
try {
    for ($i = $First - 1; $i -lt $last; $i++) {
        $pageFile = Join-Path $cache ("{0:D5}.txt" -f ($i + 1))
        if (Test-Path -LiteralPath $pageFile) {
            [void]$sb.Append([System.IO.File]::ReadAllText($pageFile, [System.Text.Encoding]::UTF8)).Append("`f")
            continue
        }
        $page = $doc.GetPage($i)
        $png = Join-Path $tmp "p.png"
        $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
        $opt = New-Object Windows.Data.Pdf.PdfPageRenderOptions
        $opt.DestinationWidth = [uint32]$Width
        $opt.BitmapEncoderId = [Windows.Graphics.Imaging.BitmapEncoder]::PngEncoderId
        AwaitAction ($page.RenderToStreamAsync($stream, $opt))
        $fs = [System.IO.File]::Create($png)
        $in = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream.GetInputStreamAt(0))
        $in.CopyTo($fs); $fs.Dispose(); $in.Dispose(); $stream.Dispose(); $page.Dispose()
        $ErrorActionPreference = "Continue"   # Tesseract writes notes («Detected 16 diacritics») to stderr
        & $tess $png (Join-Path $tmp "p") --tessdata-dir $tessdata -l $Lang --psm 3 2>&1 | Out-Null
        $ErrorActionPreference = "Stop"
        $txt = [System.IO.File]::ReadAllText((Join-Path $tmp "p.txt"), [System.Text.Encoding]::UTF8)
        $txt = $txt.TrimEnd()
        [System.IO.File]::WriteAllText($pageFile, $txt, (New-Object System.Text.UTF8Encoding($false)))
        [void]$sb.Append($txt).Append("`f")
        if (($i + 1) % 10 -eq 0) { Write-Host "  $($i + 1)/$last" }
    }
} finally { Remove-Item -LiteralPath $tmp -Recurse -Force }
[System.IO.File]::WriteAllText($Out, $sb.ToString(), (New-Object System.Text.UTF8Encoding($false)))
Remove-Item -LiteralPath $cache -Recurse -Force   # the book is whole: the pages are no longer needed
Write-Host "OCR $($last - $First + 1) páginas → $Out"
