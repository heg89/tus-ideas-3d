@echo off
setlocal
cd /d "%~dp0"
echo Tus Ideas 3D - Deja esta ventana abierta durante la prueba.
powershell.exe -NoProfile -Command ^
 "$ErrorActionPreference='Stop'; $data=[IO.File]::ReadAllBytes((Join-Path $PWD 'index.html'));" ^
 "$server=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,4173); $server.Start();" ^
 "try { Start-Process 'http://localhost:4173/'; while($true) {" ^
 "$client=$server.AcceptTcpClient(); try { $stream=$client.GetStream();$stream.ReadTimeout=2000;$stream.WriteTimeout=10000;" ^
 "$reader=[IO.StreamReader]::new($stream);$line=$reader.ReadLine();$valid=$false;" ^
 "while($h=$reader.ReadLine()){if($h -eq 'Host: localhost:4173'){$valid=$true}};" ^
 "if($valid -and ($line -match '^GET /(index[.]html)? HTTP/1[.][01]$')){" ^
 "$header='HTTP/1.1 200 OK','Content-Type: text/html; charset=UTF-8','Cache-Control: no-store',('Content-Length: '+$data.Length),'Connection: close','','';" ^
 "$bytes=[Text.Encoding]::ASCII.GetBytes(($header -join [Environment]::NewLine));$stream.Write($bytes,0,$bytes.Length);$stream.Write($data,0,$data.Length)" ^
 "}else{$bytes=[Text.Encoding]::ASCII.GetBytes(('HTTP/1.1 404 Not Found','Connection: close','','' -join [Environment]::NewLine));$stream.Write($bytes,0,$bytes.Length)}" ^
 "}catch [IO.IOException]{}finally{$client.Close()}}}finally{$server.Stop()}"
if errorlevel 1 pause
