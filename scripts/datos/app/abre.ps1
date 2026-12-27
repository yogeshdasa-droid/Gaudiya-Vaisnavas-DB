# opens the installed app with CDP on 9336 (only if it is not open), minimised, and writes its PID. It ends with «exit»: by itself, in its own call.
#   & ([scriptblock]::Create([IO.File]::ReadAllText("O:\Whispers\Bio-DataBase\scripts\datos\app\abre.ps1")))
if (Get-Process gaudiya-vaisnavas-db -ErrorAction SilentlyContinue) { "ya hay una app abierta: no se hace nada"; exit 1 }
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--remote-debugging-port=9336'
$exe="$env:LOCALAPPDATA\Gaudiya Vaisnavas DB\gaudiya-vaisnavas-db.exe"
$p = Start-Process $exe -PassThru -WindowStyle Minimized
Set-Content "$env:TEMP\kosha-pid.txt" $p.Id
"abierta $($p.Id) $((Get-Item $exe).VersionInfo.FileVersion)"
