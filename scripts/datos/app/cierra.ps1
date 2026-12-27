# closes the installed app that abre.ps1 opened, by its own window, as the user would (never by its name)
$id=[int](Get-Content "$env:TEMP\kosha-pid.txt").Trim(); $p=Get-Process -Id $id -ErrorAction SilentlyContinue
if (!$p) { "ya estaba cerrada"; exit 0 }
if ($p.Path -notlike '*\Gaudiya Vaisnavas DB\gaudiya-vaisnavas-db.exe') { "ese PID no es la app"; exit 1 }
[void]$p.CloseMainWindow(); if ($p.WaitForExit(15000)) { "cerrada" } else { "no se cierra" }
