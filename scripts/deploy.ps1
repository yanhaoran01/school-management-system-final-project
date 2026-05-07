param(
  [ValidateSet("Menu", "Dev", "Prod", "Install", "Db", "StopDb")]
  [string]$Mode = "Menu",
  [switch]$SkipInstall,
  [switch]$SkipDb,
  [switch]$NoLaunch
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$BackendRoot = Join-Path $ProjectRoot "backend"

Set-Location -LiteralPath $ProjectRoot

function Write-Title {
  param([string]$Text)
  Write-Host ""
  Write-Host "== $Text ==" -ForegroundColor Cyan
}

function Write-Info {
  param([string]$Text)
  Write-Host "[info] $Text" -ForegroundColor Gray
}

function Write-Ok {
  param([string]$Text)
  Write-Host "[ok] $Text" -ForegroundColor Green
}

function Write-Warn {
  param([string]$Text)
  Write-Host "[warn] $Text" -ForegroundColor Yellow
}

function Confirm-Default {
  param(
    [string]$Prompt,
    [bool]$Default = $true
  )

  $suffix = if ($Default) { "Y/n" } else { "y/N" }
  while ($true) {
    $answer = Read-Host "$Prompt [$suffix]"
    if ([string]::IsNullOrWhiteSpace($answer)) {
      return $Default
    }

    switch ($answer.Trim().ToLowerInvariant()) {
      "y" { return $true }
      "yes" { return $true }
      "n" { return $false }
      "no" { return $false }
      default { Write-Warn "Please answer y or n." }
    }
  }
}

function Read-WithDefault {
  param(
    [string]$Prompt,
    [string]$Default
  )

  $answer = Read-Host "$Prompt [$Default]"
  if ([string]::IsNullOrWhiteSpace($answer)) {
    return $Default
  }
  return $answer.Trim()
}

function Invoke-Step {
  param(
    [string]$Title,
    [scriptblock]$Action
  )

  Write-Title $Title
  & $Action
  Write-Ok "$Title complete"
}

function Assert-Command {
  param([string]$Name)

  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "$Name was not found. Install it first and reopen this terminal."
  }
}

function Invoke-Npm {
  param(
    [string]$WorkingDirectory,
    [string[]]$Arguments
  )

  Push-Location -LiteralPath $WorkingDirectory
  try {
    & npm @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "npm $($Arguments -join ' ') failed in $WorkingDirectory"
    }
  } finally {
    Pop-Location
  }
}

function Ensure-EnvFile {
  param(
    [string]$Target,
    [string]$Example
  )

  if (Test-Path -LiteralPath $Target) {
    Write-Info "$(Split-Path -Leaf $Target) already exists."
    return
  }

  if (-not (Test-Path -LiteralPath $Example)) {
    throw "Missing example env file: $Example"
  }

  Copy-Item -LiteralPath $Example -Destination $Target
  Write-Ok "Created $(Resolve-Path -LiteralPath $Target)"
}

function Set-EnvValue {
  param(
    [string]$Path,
    [string]$Key,
    [string]$Value
  )

  $lines = @()
  if (Test-Path -LiteralPath $Path) {
    $lines = @(Get-Content -LiteralPath $Path)
  }

  $pattern = "^\s*$([regex]::Escape($Key))\s*="
  $found = $false
  $next = foreach ($line in $lines) {
    if ($line -match $pattern) {
      $found = $true
      "$Key=$Value"
    } else {
      $line
    }
  }

  if (-not $found) {
    $next += "$Key=$Value"
  }

  Set-Content -LiteralPath $Path -Value $next -Encoding utf8
}

function Get-EnvValue {
  param(
    [string]$Path,
    [string]$Key,
    [string]$Default
  )

  if (-not (Test-Path -LiteralPath $Path)) {
    return $Default
  }

  $pattern = "^\s*$([regex]::Escape($Key))\s*=(.*)$"
  foreach ($line in Get-Content -LiteralPath $Path) {
    if ($line -match $pattern) {
      return $matches[1].Trim()
    }
  }

  return $Default
}

function Get-PortFromUrl {
  param(
    [string]$Url,
    [int]$DefaultPort
  )

  try {
    $uri = [Uri]$Url
    if ($uri.Port -gt 0) {
      return $uri.Port
    }
  } catch {
    return $DefaultPort
  }

  return $DefaultPort
}

function Get-OriginList {
  param([string]$FrontendUrl)

  try {
    $uri = [Uri]$FrontendUrl
    $port = if ($uri.IsDefaultPort) { "" } else { ":$($uri.Port)" }
    $loopback = "$($uri.Scheme)://127.0.0.1$port"
    if ($FrontendUrl -eq $loopback) {
      return $FrontendUrl
    }
    return "$FrontendUrl,$loopback"
  } catch {
    return $FrontendUrl
  }
}

function Install-Dependencies {
  Assert-Command "node"
  Assert-Command "npm"

  Invoke-Step "Installing frontend dependencies" {
    $npmArgs = if (Test-Path -LiteralPath (Join-Path $ProjectRoot "package-lock.json")) { @("ci") } else { @("install") }
    Invoke-Npm -WorkingDirectory $ProjectRoot -Arguments $npmArgs
  }

  Invoke-Step "Installing backend dependencies" {
    $npmArgs = if (Test-Path -LiteralPath (Join-Path $BackendRoot "package-lock.json")) { @("ci") } else { @("install") }
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments $npmArgs
  }
}

function Configure-Environment {
  param([ValidateSet("development", "production")][string]$Profile)

  Invoke-Step "Preparing environment files" {
    Ensure-EnvFile -Target (Join-Path $ProjectRoot ".env") -Example (Join-Path $ProjectRoot ".env.example")
    Ensure-EnvFile -Target (Join-Path $BackendRoot ".env") -Example (Join-Path $BackendRoot ".env.example")
  }

  if (-not (Confirm-Default "Update environment values now?" $true)) {
    return
  }

  $defaultFrontend = if ($Profile -eq "production") { "http://localhost:4173" } else { "http://localhost:5173" }
  $frontendUrl = Read-WithDefault "Frontend URL" $defaultFrontend
  $apiUrl = Read-WithDefault "Backend API URL" "http://localhost:4000"
  $backendPort = Get-PortFromUrl -Url $apiUrl -DefaultPort 4000
  $devBypassDefault = $Profile -eq "development"
  $devBypass = Confirm-Default "Enable demo auto-login" $devBypassDefault
  $devBypassValue = if ($devBypass) { "true" } else { "false" }

  Invoke-Step "Writing environment values" {
    $rootEnv = Join-Path $ProjectRoot ".env"
    Set-EnvValue -Path $rootEnv -Key "VITE_API_BASE_URL" -Value $apiUrl
    Set-EnvValue -Path $rootEnv -Key "VITE_DEV_BYPASS" -Value $devBypassValue
    Set-EnvValue -Path $rootEnv -Key "VITE_DEV_BYPASS_EMAIL" -Value "admin@school.edu"
    Set-EnvValue -Path $rootEnv -Key "VITE_DEV_BYPASS_PASSWORD" -Value "Admin@123456"

    $backendEnv = Join-Path $BackendRoot ".env"
    Set-EnvValue -Path $backendEnv -Key "NODE_ENV" -Value $Profile
    Set-EnvValue -Path $backendEnv -Key "PORT" -Value "$backendPort"
    Set-EnvValue -Path $backendEnv -Key "FRONTEND_ORIGIN" -Value $frontendUrl
    Set-EnvValue -Path $backendEnv -Key "CORS_ALLOWED_ORIGINS" -Value (Get-OriginList -FrontendUrl $frontendUrl)
    Set-EnvValue -Path $backendEnv -Key "DEV_BYPASS" -Value $devBypassValue
  }
}

function Initialize-Database {
  if ($SkipDb) {
    Write-Warn "Database setup skipped."
    return
  }

  $useLocal = Confirm-Default "Use local PostgreSQL on 127.0.0.1:55432" $true
  $newLocalDatabase = $false

  if ($useLocal) {
    $pgVersionFile = Join-Path $BackendRoot ".local\pgdata\PG_VERSION"
    $newLocalDatabase = -not (Test-Path -LiteralPath $pgVersionFile)

    Invoke-Step "Starting local PostgreSQL" {
      & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $BackendRoot "scripts\start-local-postgres.ps1")
      if ($LASTEXITCODE -ne 0) {
        throw "Local PostgreSQL failed to start."
      }
    }

    Set-EnvValue -Path (Join-Path $BackendRoot ".env") -Key "DATABASE_URL" -Value "postgresql://postgres:postgres@127.0.0.1:55432/student_management?schema=public"
  } else {
    $databaseUrl = Read-WithDefault "DATABASE_URL" "postgresql://postgres:postgres@127.0.0.1:5432/student_management?schema=public"
    Set-EnvValue -Path (Join-Path $BackendRoot ".env") -Key "DATABASE_URL" -Value $databaseUrl
  }

  Invoke-Step "Generating Prisma client" {
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "prisma:generate")
  }

  Invoke-Step "Applying Prisma migrations" {
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "prisma:deploy")
  }

  $seedDefault = $newLocalDatabase
  Write-Warn "Demo seed truncates public tables before inserting sample data."
  if (Confirm-Default "Load demo seed data" $seedDefault) {
    Invoke-Step "Loading demo seed data" {
      Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "prisma:seed")
    }
  }
}

function Build-Production {
  Invoke-Step "Building backend" {
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "build")
  }

  Invoke-Step "Building frontend" {
    Invoke-Npm -WorkingDirectory $ProjectRoot -Arguments @("run", "build")
  }
}

function Start-ServerWindow {
  param(
    [string]$Title,
    [string]$WorkingDirectory,
    [string]$Command
  )

  $escapedTitle = $Title.Replace("'", "''")
  $script = "`$Host.UI.RawUI.WindowTitle = '$escapedTitle'; $Command"
  Start-Process -FilePath "powershell" -WorkingDirectory $WorkingDirectory -ArgumentList @(
    "-NoExit",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
    $script
  ) -WindowStyle Normal
}

function Launch-Development {
  if ($NoLaunch) {
    Write-Warn "Launch skipped."
    return
  }

  $rootEnv = Join-Path $ProjectRoot ".env"
  $backendEnv = Join-Path $BackendRoot ".env"
  $backendUrl = Get-EnvValue -Path $rootEnv -Key "VITE_API_BASE_URL" -Default "http://localhost:4000"
  $frontendDefault = Get-EnvValue -Path $backendEnv -Key "FRONTEND_ORIGIN" -Default "http://localhost:5173"
  $frontendUrl = Read-WithDefault "Frontend dev URL to open" $frontendDefault
  $frontendPort = Get-PortFromUrl -Url $frontendUrl -DefaultPort 5173

  Invoke-Step "Launching development servers" {
    Start-ServerWindow -Title "Backend API - dev" -WorkingDirectory $BackendRoot -Command "npm run start:dev"
    Start-Sleep -Seconds 2
    Start-ServerWindow -Title "Frontend Web - dev" -WorkingDirectory $ProjectRoot -Command "npm run dev -- --host 0.0.0.0 --port $frontendPort"
  }

  Write-Host ""
  Write-Host "Frontend: $frontendUrl"
  Write-Host "Backend:  $backendUrl"
  Write-Host "Swagger:  $($backendUrl.TrimEnd('/'))/api/docs"

  if (Confirm-Default "Open frontend in browser" $true) {
    Start-Process $frontendUrl
  }
}

function Launch-Production {
  if ($NoLaunch) {
    Write-Warn "Launch skipped."
    return
  }

  $rootEnv = Join-Path $ProjectRoot ".env"
  $backendEnv = Join-Path $BackendRoot ".env"
  $backendUrl = Get-EnvValue -Path $rootEnv -Key "VITE_API_BASE_URL" -Default "http://localhost:4000"
  $frontendDefault = Get-EnvValue -Path $backendEnv -Key "FRONTEND_ORIGIN" -Default "http://localhost:4173"
  $frontendUrl = Read-WithDefault "Frontend preview URL to open" $frontendDefault
  $frontendPort = Get-PortFromUrl -Url $frontendUrl -DefaultPort 4173

  Invoke-Step "Launching production servers" {
    Start-ServerWindow -Title "Backend API - production" -WorkingDirectory $BackendRoot -Command "npm run start:prod"
    Start-Sleep -Seconds 2
    Start-ServerWindow -Title "Frontend Web - preview" -WorkingDirectory $ProjectRoot -Command "npm run preview -- --host 0.0.0.0 --port $frontendPort"
  }

  Write-Host ""
  Write-Host "Frontend: $frontendUrl"
  Write-Host "Backend:  $backendUrl"
  Write-Host "Swagger:  $($backendUrl.TrimEnd('/'))/api/docs"

  if (Confirm-Default "Open frontend in browser" $true) {
    Start-Process $frontendUrl
  }
}

function Run-Dev {
  if (-not $SkipInstall) {
    Install-Dependencies
  }
  Configure-Environment -Profile "development"
  Initialize-Database
  Launch-Development
}

function Run-Prod {
  if (-not $SkipInstall) {
    Install-Dependencies
  }
  Configure-Environment -Profile "production"
  Initialize-Database
  Build-Production
  Launch-Production
}

function Stop-LocalDatabase {
  Invoke-Step "Stopping local PostgreSQL" {
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $BackendRoot "scripts\stop-local-postgres.ps1")
    if ($LASTEXITCODE -ne 0) {
      throw "Local PostgreSQL failed to stop."
    }
  }
}

function Show-Menu {
  while ($true) {
    Write-Title "Student Management Deployment"
    Write-Host "1. Quick development start"
    Write-Host "2. Production build and start"
    Write-Host "3. Install dependencies only"
    Write-Host "4. Configure database only"
    Write-Host "5. Stop local PostgreSQL"
    Write-Host "0. Exit"
    $choice = Read-Host "Choose an option"

    switch ($choice) {
      "1" { Run-Dev; return }
      "2" { Run-Prod; return }
      "3" { Install-Dependencies; return }
      "4" { Configure-Environment -Profile "development"; Initialize-Database; return }
      "5" { Stop-LocalDatabase; return }
      "0" { return }
      default { Write-Warn "Unknown option: $choice" }
    }
  }
}

switch ($Mode) {
  "Dev" { Run-Dev }
  "Prod" { Run-Prod }
  "Install" { Install-Dependencies }
  "Db" { Configure-Environment -Profile "development"; Initialize-Database }
  "StopDb" { Stop-LocalDatabase }
  default { Show-Menu }
}
