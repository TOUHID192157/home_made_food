$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$backendRoot = Join-Path $projectRoot 'backend'
$venvPython = Join-Path $backendRoot '.venv\Scripts\python.exe'

if (-not (Get-Command py -ErrorAction SilentlyContinue) -and -not (Get-Command python -ErrorAction SilentlyContinue)) {
    throw 'Python 3 is required. Install Python and enable the Windows py launcher, then retry.'
}

if (-not (Test-Path $venvPython)) {
    Push-Location $backendRoot
    try {
        if (Get-Command py -ErrorAction SilentlyContinue) { py -3 -m venv .venv }
        else { python -m venv .venv }
    } finally { Pop-Location }
}

$envFile = Join-Path $backendRoot '.env'
if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$' -and $Matches[1] -notmatch '^(#|$)') {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim().Trim([char[]]@('"', "'")), 'Process')
        }
    }
}

$env:API_HOST = if ($env:API_HOST) { $env:API_HOST } else { '127.0.0.1' }
$env:API_PORT = if ($env:API_PORT) { $env:API_PORT } else { '8000' }
$env:CORS_ORIGINS = if ($env:CORS_ORIGINS) { $env:CORS_ORIGINS } else { 'http://127.0.0.1:5173,http://localhost:5173' }

Push-Location $backendRoot
try {
    & $venvPython -m pip show uvicorn *> $null
    if ($LASTEXITCODE -ne 0) {
        & $venvPython -m pip install -r requirements.txt
        if ($LASTEXITCODE -ne 0) { throw 'Backend dependency installation failed.' }
    }
    & $venvPython -m uvicorn src.main:app --reload --reload-dir src --host $env:API_HOST --port $env:API_PORT
} finally { Pop-Location }
