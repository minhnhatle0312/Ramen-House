param([switch]$SkipProbe)
$ErrorActionPreference = 'Stop'
$projectDirectory = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$runtimeDirectory = Join-Path $projectDirectory '.data/runtime'
$entryFile = Join-Path $projectDirectory 'apps/api/dist/server.js'
if (-not (Test-Path -LiteralPath $entryFile)) { throw 'Run npm.cmd run build first.' }
New-Item -ItemType Directory -Force -Path $runtimeDirectory | Out-Null
$nodeExecutable = (Get-Command node.exe).Source
$healthScript = Join-Path $PSScriptRoot 'health.mjs'
if (-not $SkipProbe) {
  & $nodeExecutable $healthScript
  if ($LASTEXITCODE -eq 0) { Write-Output 'Already running: http://localhost:4000'; exit 0 }
}
if (Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue) {
  throw 'Port 4000 is already occupied. Stop that service before starting NhatLee.'
}
$previousOrigin = $env:APP_ORIGIN
$previousPort = $env:PORT
$previousHost = $env:HOST
try {
  $env:APP_ORIGIN = 'http://localhost:4000'
  $env:PORT = '4000'
  $env:HOST = '127.0.0.1'
  $nodeExecutable = (Get-Command node.exe).Source
  $serverProcess = Start-Process -FilePath $nodeExecutable -ArgumentList ('"' + $entryFile + '"') -WorkingDirectory $projectDirectory -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimeDirectory 'server.log') -RedirectStandardError (Join-Path $runtimeDirectory 'server-error.log')
  Set-Content -LiteralPath (Join-Path $runtimeDirectory 'server.pid') -Value $serverProcess.Id
} finally {
  $env:APP_ORIGIN = $previousOrigin
  $env:PORT = $previousPort
  $env:HOST = $previousHost
}
if ($SkipProbe) { Write-Output "Started process $($serverProcess.Id) without HTTP probe."; exit 0 }
for ($attempt = 0; $attempt -lt 30; $attempt++) {
  if ($serverProcess.HasExited) { throw 'Server stopped. See .data/runtime/server-error.log.' }
  & $nodeExecutable $healthScript
  if ($LASTEXITCODE -eq 0) { Write-Output 'Ready: http://localhost:4000'; exit 0 }
  Start-Sleep -Milliseconds 500
}
throw 'Server is not ready yet. See .data/runtime/server-error.log.'
