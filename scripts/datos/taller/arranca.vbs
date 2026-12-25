' Starts the workshop with no window. «--arranque» (from the Startup folder): it waits three minutes, for the computer to start in peace.
Set s = CreateObject("WScript.Shell")
a = ""
If WScript.Arguments.Count > 0 Then a = " " & WScript.Arguments(0)
s.Run """C:\Program Files\nodejs\node.exe"" ""O:\Whispers\Bio-DataBase\scripts\datos\taller\taller.mjs""" & a, 0, False
