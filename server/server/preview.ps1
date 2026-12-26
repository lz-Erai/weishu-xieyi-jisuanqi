$ErrorActionPreference='Stop'
$d="$env:LOCALAPPDATA\TACT-preview"
$h=(Resolve-Path "$PSScriptRoot\..\..\neetlord网站建设\.halo-preview").Path
if(!(Get-NetTCPConnection -LocalPort 18191 -State Listen -ErrorAction SilentlyContinue)){
Start-Process (Get-ChildItem "$h\jre\*\bin\java.exe").FullName -WindowStyle Hidden -WorkingDirectory $d -ArgumentList "-Xmx512m -jar $h\downloads\halo-2.28.1.jar --server.address=127.0.0.1 --server.port=18191 --halo.work-dir=$d/data --halo.external-url=http://127.0.0.1:18190 --spring.r2dbc.url=r2dbc:h2:file:///$($d.Replace('\','/'))/db/halo?MODE=MySQL --spring.sql.init.platform=h2" -RedirectStandardOutput "$d\halo.log" -RedirectStandardError "$d\err.log"
}
$env:TACT_DATA=$d
$env:PYTHONPATH=(Resolve-Path "$PSScriptRoot\..\..\资料存档\TACT-Halo\lib").Path
if(!(Get-NetTCPConnection -LocalPort 18190 -State Listen -ErrorAction SilentlyContinue)){
Start-Process python -WindowStyle Hidden -WorkingDirectory $PSScriptRoot -ArgumentList "app.py" -RedirectStandardError "$d\gateway.log"
}
