$ErrorActionPreference = 'Stop'
$configPath = Join-Path $PSScriptRoot '.env'
if (!(Test-Path -LiteralPath $configPath)) { throw 'Missing server/.env' }
foreach ($line in Get-Content -LiteralPath $configPath) {
  if ($line.Trim() -eq '' -or $line.TrimStart().StartsWith('#')) { continue }
  $parts = $line.Split('=', 2)
  if ($parts.Length -eq 2) { [Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1], 'Process') }
}
if ([string]::IsNullOrWhiteSpace($env:DB_PASSWORD)) { throw 'Please fill DB_PASSWORD in server/.env before starting.' }
if ([string]::IsNullOrWhiteSpace($env:JWT_SECRET) -or $env:JWT_SECRET.Length -lt 32) { throw 'JWT_SECRET must have at least 32 characters.' }
Set-Location -LiteralPath $PSScriptRoot
mvn spring-boot:run
exit $LASTEXITCODE
