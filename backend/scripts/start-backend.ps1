$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
$venvPython = Join-Path $backendRoot '.venv\Scripts\python.exe'

if (-not (Get-Command py -ErrorAction SilentlyContinue) -and -not (Get-Command python -ErrorAction SilentlyContinue)) {
    throw 'Python 3 is required. Install Python and enable the Windows py launcher.'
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
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim().Trim([char[]]@('"', "'")), 'Process')
        }
    }
}

Push-Location $backendRoot
try {
    & $venvPython -m pip show sqlalchemy alembic PyJWT pwdlib pydantic-settings email-validator psycopg *> $null
    if ($LASTEXITCODE -ne 0) {
        & $venvPython -m pip install -r requirements.txt
        if ($LASTEXITCODE -ne 0) { throw 'Backend dependency installation failed.' }
    }
    $hostAddress = if ($env:API_HOST) { $env:API_HOST } else { '127.0.0.1' }
    $port = if ($env:API_PORT) { $env:API_PORT } else { '8000' }
    & $venvPython -m uvicorn src.main:app --reload --reload-dir src --host $hostAddress --port $port
} finally { Pop-Location }
