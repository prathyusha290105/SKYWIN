# Starts the SKYWIN local FastAPI backend on http://127.0.0.1:8765.
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$AgentDir = Join-Path $RepoRoot "services\agent"
$VenvPython = Join-Path $AgentDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Error "Virtual environment not found at $VenvPython. Run .\scripts\setup.ps1 first."
}

Push-Location $AgentDir
try {
    & $VenvPython -m app.main
} finally {
    Pop-Location
}
