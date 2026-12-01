$ErrorActionPreference = 'Stop'
$frontendRoot = Split-Path -Parent $PSScriptRoot
Set-Location $frontendRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js 20.19+, 22.13+, or 24+ with npm, then reopen VS Code.'
}

npm.cmd run dev -- --host 127.0.0.1
