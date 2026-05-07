$ErrorActionPreference = "Stop"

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

  throw "PostgreSQL tools were not found. Install PostgreSQL, add its bin directory to PATH, or set POSTGRES_BIN."
}

$pgBin = Resolve-PostgresBin
$projectRoot = Split-Path -Path $PSScriptRoot -Parent
$localDir = Join-Path $projectRoot ".local"
$pgData = Join-Path $localDir "pgdata"
$pgLog = Join-Path $localDir "postgres.log"

New-Item -ItemType Directory -Path $localDir -Force | Out-Null

if (!(Test-Path (Join-Path $pgData "PG_VERSION"))) {
  $pwFile = Join-Path $localDir "pgpass-init.txt"
  Set-Content -LiteralPath $pwFile -Value "postgres" -Encoding ascii
  & (Join-Path $pgBin "initdb.exe") -D $pgData -U postgres -A scram-sha-256 --pwfile=$pwFile | Out-Null
  Remove-Item -LiteralPath $pwFile -Force
}

$portInUse = Test-NetConnection -ComputerName 127.0.0.1 -Port 55432 -WarningAction SilentlyContinue
if (-not $portInUse.TcpTestSucceeded) {
  & (Join-Path $pgBin "pg_ctl.exe") start -D $pgData -l $pgLog -o "-p 55432 -h 127.0.0.1" | Out-Null
  Start-Sleep -Seconds 2
}

$env:PGPASSWORD = "postgres"
$exists = & (Join-Path $pgBin "psql.exe") -h 127.0.0.1 -p 55432 -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='student_management';"
if ($null -eq $exists -or $exists.Trim() -ne "1") {
  & (Join-Path $pgBin "createdb.exe") -h 127.0.0.1 -p 55432 -U postgres student_management | Out-Null
}

Write-Output "Local PostgreSQL is ready on 127.0.0.1:55432"
