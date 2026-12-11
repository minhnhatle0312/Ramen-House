$ErrorActionPreference = 'Stop'
$projectDirectory = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$pidFile = Join-Path $projectDirectory '.data/runtime/server.pid'
if (-not (Test-Path -LiteralPath $pidFile)) { Write-Output 'No recorded local server.'; exit 0 }
$serverProcessId = [int](Get-Content -LiteralPath $pidFile)
$process = Get-CimInstance Win32_Process -Filter "ProcessId=$serverProcessId"
$entryFile = Join-Path $projectDirectory 'apps/api/dist/server.js'
if ($process -and $process.Name -eq 'node.exe' -and $process.CommandLine.Contains($entryFile)) {
  Stop-Process -Id $serverProcessId
  Write-Output 'NhatLee local server stopped.'
} elseif ($process) { throw 'PID belongs to another process; no process was stopped.' }
Remove-Item -LiteralPath $pidFile
