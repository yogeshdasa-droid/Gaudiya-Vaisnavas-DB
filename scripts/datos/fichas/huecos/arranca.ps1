# opens the test app (target\debug) on a copy of the library, port 9333: $env:KOSHA_SP = the folder that holds copia\biodata.db; the interface must be served on 1421
$sp=$env:KOSHA_SP; if (!$sp) { "falta KOSHA_SP"; exit 1 }
if (Get-NetTCPConnection -LocalPort 9333 -State Listen -ErrorAction SilentlyContinue) { "9333 ocupado"; exit 1 }
$env:BIO_DB="$sp\copia\biodata.db"; $env:WEBVIEW2_USER_DATA_FOLDER="$sp\wv"
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9333 --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion'
$p = Start-Process 'O:\Whispers\Bio-DataBase\src-tauri\target\debug\gaudiya-vaisnavas-db.exe' -PassThru -WindowStyle Minimized
[IO.File]::WriteAllText("$sp\pid.txt", "$($p.Id)"); "PID de pruebas $($p.Id)"
for ($i=0; $i -lt 20; $i++) { Start-Sleep 1; try { $j = Invoke-RestMethod http://127.0.0.1:9333/json; if ($j) { $j[0].title; break } } catch {} }
