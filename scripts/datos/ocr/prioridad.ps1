# Keeps the OCR at one priority: every 5 s, puts the Tesseract started for each page (Windows starts them at
# «Normal») and the OCR's node / powershell at -Prio. Ends by itself when no lote-*.mjs / convertir-*.mjs is running.
# powershell -File prioridad.ps1 [-Prio High|Idle|BelowNormal|Normal]
param([string]$Prio = "High")
while ($true) {
    $procs = Get-CimInstance Win32_Process -Filter "name='node.exe' or name='tesseract.exe' or name='powershell.exe'" |
        Where-Object { $_.CommandLine -match 'lote-|ocr-tesseract|ocrt-|convertir-' -and $_.CommandLine -notmatch 'prioridad\.ps1' }
    if (-not ($procs | Where-Object { $_.Name -eq 'node.exe' })) { break }
    foreach ($p in $procs) {
        try { $g = Get-Process -Id $p.ProcessId -ErrorAction Stop; if ($g.PriorityClass -ne $Prio) { $g.PriorityClass = $Prio } } catch {}
    }
    Start-Sleep 5
}
