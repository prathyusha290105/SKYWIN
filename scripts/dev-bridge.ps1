# Starts the SKYWIN Windows Perception Bridge (.NET 10) over a local named pipe.
param(
    [string]$PipeName = "skywin-bridge-v1"
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BridgeDir = Join-Path $RepoRoot "windows\bridge"
$BridgeExe = Join-Path $BridgeDir "bin\Debug\net10.0-windows10.0.19041.0\Skywin.Bridge.exe"

if (-not (Test-Path $BridgeExe)) {
    Write-Host "==> Building Skywin.Bridge (.NET 10)..." -ForegroundColor Cyan
    Push-Location $BridgeDir
    try {
        dotnet build
    } finally {
        Pop-Location
    }
}

& $BridgeExe --pipe-name $PipeName
