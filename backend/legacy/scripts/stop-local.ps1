$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker is not available. Stop the frontend/API windows manually; Supabase can be stopped after Docker is available.'
}
npx.cmd --yes supabase stop
if ($LASTEXITCODE -ne 0) { throw 'Supabase did not stop cleanly. Review the CLI output.' }
Write-Host 'Local Supabase services stopped. Database volumes were preserved.'
