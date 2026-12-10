$ErrorActionPreference = 'Stop'
$projectRoot = Join-Path $env:USERPROFILE 'Downloads\WHYGRAPH'
$pages = Join-Path $projectRoot 'frontend\src\app\pages'
$source = Join-Path $PSScriptRoot 'src\app\pages'

if (-not (Test-Path (Join-Path $pages 'Dashboard.tsx'))) { throw "Dashboard.tsx not found at $pages. Check project location." }
if (-not (Test-Path (Join-Path $pages 'WorkspacePages.tsx'))) { throw "WorkspacePages.tsx not found at $pages. Check project location." }
foreach ($file in @('Dashboard.tsx','WorkspacePages.tsx','driftlab.css')) {
  if (-not (Test-Path (Join-Path $source $file))) { throw "Patch file missing: $file" }
}

$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backup = Join-Path $projectRoot "WHYGRAPH_UI_BACKUP_$stamp"
New-Item -ItemType Directory -Path $backup | Out-Null
foreach ($file in @('Dashboard.tsx','WorkspacePages.tsx','overview-redesign.css','workspace-redesign.css','driftlab.css')) {
  $existing = Join-Path $pages $file
  if (Test-Path $existing) { Copy-Item $existing (Join-Path $backup $file) }
}

Copy-Item (Join-Path $source 'Dashboard.tsx') (Join-Path $pages 'Dashboard.tsx') -Force
Copy-Item (Join-Path $source 'WorkspacePages.tsx') (Join-Path $pages 'WorkspacePages.tsx') -Force
Copy-Item (Join-Path $source 'driftlab.css') (Join-Path $pages 'driftlab.css') -Force
Write-Host "Driftlab UI files installed." -ForegroundColor Green
Write-Host "Backup: $backup"
Write-Host "Backend and data folder were not modified."
Write-Host "Next: cd `"$projectRoot\frontend`"; npm run build"
