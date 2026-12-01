$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker Desktop is required for local Supabase. Install and start Docker Desktop, then retry.'
}
docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop is installed but not running. Start it and retry.' }

npx.cmd --yes supabase start
if ($LASTEXITCODE -ne 0) { throw 'Supabase failed to start. See the CLI output above.' }

$backendScript = Join-Path $PSScriptRoot 'start-backend.ps1'
$frontendScript = Join-Path $PSScriptRoot 'start-frontend.ps1'
Start-Process powershell.exe -WindowStyle Normal -ArgumentList "-NoExit -ExecutionPolicy Bypass -File `"$backendScript`""
Start-Process powershell.exe -WindowStyle Normal -ArgumentList "-NoExit -ExecutionPolicy Bypass -File `"$frontendScript`""
Write-Host 'Local services started in separate PowerShell windows.'
Write-Host 'App: http://127.0.0.1:5173 | API docs: http://127.0.0.1:8000/docs | Supabase Studio: http://127.0.0.1:54323'
Write-Host 'Close the API and frontend windows, then run scripts/stop-local.ps1 to stop Supabase.'
