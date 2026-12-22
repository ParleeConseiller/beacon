# Puts the current source into the portable daily-driver copy (`npm run portable`). Never touches its
# `data` folder. If that copy is open, the new version waits in `update` until its next start.
param([string]$Target = 'F:\Software\Beacon', [switch]$SkipBuild, [switch]$NoShortcut)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot
$staging = Join-Path $repo 'release\portable-build'
$built = Join-Path $staging 'win-unpacked'

if (-not $SkipBuild) {
  Push-Location $repo
  try {
    npx electron-vite build; if ($LASTEXITCODE) { throw 'Build failed' }
    npx electron-builder --win dir "--config.directories.output=$staging"; if ($LASTEXITCODE) { throw 'Packaging failed' }
  } finally { Pop-Location }
}
if (-not (Test-Path (Join-Path $built 'Beacon.exe'))) { throw "No build in $built" }

$app = Join-Path $Target 'app'; $update = Join-Path $Target 'update'; $partial = Join-Path $Target 'update.partial'
New-Item -ItemType Directory -Force $Target, (Join-Path $Target 'data') | Out-Null

# Copied under another name first, so a half-copied version is never picked up.
if (Test-Path $partial) { Remove-Item $partial -Recurse -Force }
Copy-Item $built $partial -Recurse

$version = (Get-Content (Join-Path $repo 'package.json') -Raw | ConvertFrom-Json).version
$running = Get-Process Beacon -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$app\*" }
if ($running) {
  if (Test-Path $update) { Remove-Item $update -Recurse -Force }
  Rename-Item $partial 'update'
  Write-Host "Beacon $version is waiting: quit and start Beacon to get it."
} else {
  $old = Join-Path $Target 'app.old'
  foreach ($leftover in $update, $old) { if (Test-Path $leftover) { Remove-Item $leftover -Recurse -Force } }
  if (Test-Path $app) { Rename-Item $app 'app.old' }
  try { Rename-Item $partial 'app' } catch { if (Test-Path $old) { Rename-Item $old 'app' }; throw }
  if (Test-Path $old) { Remove-Item $old -Recurse -Force }
  Write-Host "Beacon $version is in $app"
}

$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'Beacon.lnk'
if (-not $NoShortcut -and -not (Test-Path $link)) {
  $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
  $shortcut.TargetPath = Join-Path $app 'Beacon.exe'
  $shortcut.WorkingDirectory = $Target
  $shortcut.Save()
  Write-Host "Start menu shortcut: $link"
}
