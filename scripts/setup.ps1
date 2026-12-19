# Sets up the SKYWIN Phase 1 development environment (backend venv + desktop packages).
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$AgentDir = Join-Path $RepoRoot "services\agent"
$DesktopDir = Join-Path $RepoRoot "apps\desktop"
$VenvDir = Join-Path $AgentDir ".venv"

Write-Host "==> Setting up Python backend virtual environment..." -ForegroundColor Cyan
if (-not (Test-Path $VenvDir)) {
    python -m venv $VenvDir
}
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"
& $VenvPython -m pip install --upgrade pip
& $VenvPython -m pip install -r (Join-Path $AgentDir "requirements.txt")

Write-Host "==> Installing desktop app dependencies..." -ForegroundColor Cyan
Push-Location $DesktopDir
try {
    npm install
} finally {
    Pop-Location
}

Write-Host "==> Checking .NET SDK for Windows bridge..." -ForegroundColor Cyan
if (Get-Command dotnet -ErrorAction SilentlyContinue) {
    Push-Location (Join-Path $RepoRoot "windows\bridge")
    try {
        dotnet build
    } finally {
        Pop-Location
    }
} else {
    Write-Warning ".NET 8 SDK not found in PATH. Install it to build windows/bridge."
}

Write-Host "==> SKYWIN setup complete." -ForegroundColor Green
