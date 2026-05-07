$ErrorActionPreference = "SilentlyContinue"

function Resolve-PostgresBin {
  if ($env:POSTGRES_BIN -and (Test-Path -LiteralPath (Join-Path $env:POSTGRES_BIN "pg_ctl.exe"))) {
    return $env:POSTGRES_BIN
  }

  $pgCtl = Get-Command "pg_ctl.exe" -ErrorAction SilentlyContinue
  if ($pgCtl) {
    return (Split-Path -Parent $pgCtl.Source)
  }

  $roots = @()
  if ($env:ProgramFiles) {
    $roots += Join-Path $env:ProgramFiles "PostgreSQL"
  }
  $programFilesX86 = [Environment]::GetEnvironmentVariable("ProgramFiles(x86)")
  if ($programFilesX86) {
    $roots += Join-Path $programFilesX86 "PostgreSQL"
  }
  $roots = $roots | Where-Object { $_ -and (Test-Path -LiteralPath $_) }

  foreach ($root in $roots) {
    $bins = Get-ChildItem -LiteralPath $root -Directory |
      Sort-Object Name -Descending |
      ForEach-Object { Join-Path $_.FullName "bin" }

    foreach ($bin in $bins) {
      if (Test-Path -LiteralPath (Join-Path $bin "pg_ctl.exe")) {
        return $bin
      }
    }
  }

  return $null
}

$pgBin = Resolve-PostgresBin
$projectRoot = Split-Path -Path $PSScriptRoot -Parent
$pgData = Join-Path (Join-Path $projectRoot ".local") "pgdata"

if (Test-Path (Join-Path $pgData "PG_VERSION")) {
  if (-not $pgBin) {
    Write-Output "PostgreSQL tools were not found. Set POSTGRES_BIN or stop PostgreSQL manually."
    exit 1
  }
  & (Join-Path $pgBin "pg_ctl.exe") -D $pgData stop | Out-Null
  Write-Output "Local PostgreSQL stopped."
} else {
  Write-Output "No local PostgreSQL data directory found."
}
