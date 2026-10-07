$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$statePath = Join-Path $projectRoot 'outputs/SOULINK-Remoto.json'
if (-not (Test-Path -LiteralPath $statePath)) { Write-Output 'No hay una sesión remota registrada.'; exit 0 }
$sessionState = Get-Content -Raw -LiteralPath $statePath | ConvertFrom-Json
$sessionProcesses = @($sessionState.refreshPid, $sessionState.supervisorPid) | Where-Object { $_ -and [int]$_ -gt 0 } | Select-Object -Unique
foreach ($supervisorId in $sessionProcesses) {
  $supervisor = Get-CimInstance Win32_Process -Filter "ProcessId = $([int]$supervisorId)"
  if (-not $supervisor) { continue }
  if ($supervisor.Name -ne 'node.exe' -or $supervisor.CommandLine -notmatch 'scripts[\\/]expo-remote\.mjs') { throw 'El PID corresponde a otro proceso; no se ha cerrado.' }
  & taskkill.exe /PID $supervisorId /T /F
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo cerrar el iniciador remoto.' }
}
Write-Output 'SOULINK remoto detenido. El QR ya no está activo.'