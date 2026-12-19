# Starts the SKYWIN Electron desktop app in development mode.
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$DesktopDir = Join-Path $RepoRoot "apps\desktop"

if (-not (Test-Path (Join-Path $DesktopDir "node_modules"))) {
    Write-Error "Desktop dependencies not found. Run .\scripts\setup.ps1 first."
}

Push-Location $DesktopDir
try {
    npm run dev
} finally {
    Pop-Location
}
