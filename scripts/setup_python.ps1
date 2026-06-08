$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot\..

if (-not (Test-Path ".venv")) {
    python -m venv .venv
}

.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

Write-Host "Ready. Put your video at Video\bad_apple.mp4, then run:"
Write-Host ".\.venv\Scripts\python.exe src\python_player.py"
