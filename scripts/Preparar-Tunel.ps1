$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$projectRoot = Split-Path -Parent $PSScriptRoot
$destination = Join-Path $projectRoot 'work/remote/cloudflared.exe'
if (Test-Path -LiteralPath $destination) { exit 0 }
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
$release = Invoke-RestMethod -Uri 'https://api.github.com/repos/cloudflare/cloudflared/releases/latest'
$asset = $release.assets | Where-Object { $_.name -eq 'cloudflared-windows-amd64.exe' }
if (-not $asset -or -not $asset.digest.StartsWith('sha256:')) { throw 'No hay checksum verificable para cloudflared.' }
$partial = $destination + '.download'
Invoke-WebRequest -UseBasicParsing -Uri $asset.browser_download_url -OutFile $partial
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $partial).Hash.ToLowerInvariant()
if ($hash -ne $asset.digest.Substring(7)) { throw 'Checksum de cloudflared incorrecto.' }
Move-Item -LiteralPath $partial -Destination $destination
Write-Output ('cloudflared ' + $release.tag_name + ' verificado')
