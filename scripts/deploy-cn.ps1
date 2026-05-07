param(
  [ValidateSet(
    "Menu",
    "Wizard",
    "Check",
    "Ports",
    "Install",
    "InstallFrontend",
    "InstallBackend",
    "Env",
    "Db",
    "DbStart",
    "DbStop",
    "PrismaGenerate",
    "PrismaDeploy",
    "Seed",
    "Build",
    "BuildFrontend",
    "BuildBackend",
    "LaunchDev",
    "LaunchProd",
    "Verify",
    "ServerPlan",
    "ServerTemplates",
    "ServerPackage",
    "UploadPackage",
    "DomainEnv",
    "Dev",
    "Prod"
  )]
  [string]$Mode = "Wizard",

  [ValidateSet("development", "production")]
  [string]$Profile = "development",

  [switch]$Yes,
  [switch]$SkipInstall,
  [switch]$SkipEnv,
  [switch]$SkipDb,
  [switch]$SkipPrisma,
  [switch]$SkipSeed,
  [switch]$SkipBuild,
  [switch]$SkipLaunch,
  [switch]$NoBrowser,
  [switch]$UseNpmInstall,
  [switch]$CleanInstall,
  [switch]$Hidden,
  [string]$FrontendUrl = "",
  [string]$BackendUrl = "",
  [string]$ApiBaseUrl = "",
  [string]$DatabaseUrl = "",
  [int]$FrontendPort = 0,
  [int]$BackendPort = 0,
  [string]$Domain = "",
  [ValidateSet("http", "https")]
  [string]$Scheme = "https",
  [string]$DeployRoot = "/opt/student-management",
  [string]$ServiceName = "student-management-api",
  [string]$ServiceUser = "www-data",
  [string]$ReleaseName = "",
  [string]$ServerHost = "",
  [string]$ServerUser = "",
  [int]$SshPort = 22,
  [string]$ServerPath = "",
  [switch]$IncludeSeed,
  [switch]$NoArchive,
  [switch]$UsePm2,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$BackendRoot = Join-Path $ProjectRoot "backend"
$DeliverablesRoot = Join-Path $ProjectRoot "project-deliverables"
$DeploymentRoot = Join-Path $DeliverablesRoot "03_deployment"
$ReleaseArchiveRoot = Join-Path $DeploymentRoot "release-archive"
$ReleaseExpandedRoot = Join-Path $DeploymentRoot "release-expanded"
$TemplateRoot = Join-Path $DeploymentRoot "deployment-templates"

Set-Location -LiteralPath $ProjectRoot

function Write-Title {
  param([string]$Text)
  Write-Host ""
  Write-Host "==== $Text ====" -ForegroundColor Cyan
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

function Ask-YesNo {
  param(
    [string]$Prompt,
    [bool]$Default = $true,
    [bool]$AllowYesSwitch = $true
  )

  if ($Yes -and $AllowYesSwitch) {
    return $true
  }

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

function Read-Text {
  param(
    [string]$Prompt,
    [string]$Default = ""
  )

  if ($Yes) {
    return $Default
  }

  if ([string]::IsNullOrWhiteSpace($Default)) {
    $answer = Read-Host $Prompt
  } else {
    $answer = Read-Host "$Prompt [$Default]"
  }

  if ([string]::IsNullOrWhiteSpace($answer)) {
    return $Default
  }
  return $answer.Trim()
}

function Read-Choice {
  param(
    [string]$Prompt,
    [string[]]$Choices,
    [string]$Default
  )

  if ($Yes) {
    return $Default
  }

  while ($true) {
    $answer = Read-Host "$Prompt [$Default]"
    if ([string]::IsNullOrWhiteSpace($answer)) {
      return $Default
    }
    $value = $answer.Trim()
    if ($Choices -contains $value) {
      return $value
    }
    Write-Warn "Choose one of: $($Choices -join ', ')"
  }
}

function Invoke-Step {
  param(
    [string]$Title,
    [scriptblock]$Action
  )

  Write-Title $Title
  if ($DryRun) {
    Write-Warn "DryRun: skipped."
    return
  }
  & $Action
  Write-Ok "$Title complete"
}

function Assert-Command {
  param(
    [string]$Name,
    [string]$Hint
  )

  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "$Name was not found. $Hint"
  }
}

function Invoke-Native {
  param(
    [string]$WorkingDirectory,
    [string]$FilePath,
    [string[]]$Arguments
  )

  Push-Location -LiteralPath $WorkingDirectory
  try {
    Write-Info "$FilePath $($Arguments -join ' ')"
    & $FilePath @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "$FilePath $($Arguments -join ' ') failed with exit code $LASTEXITCODE."
    }
  } finally {
    Pop-Location
  }
}

function Invoke-Npm {
  param(
    [string]$WorkingDirectory,
    [string[]]$Arguments
  )
  Invoke-Native -WorkingDirectory $WorkingDirectory -FilePath "npm" -Arguments $Arguments
}

function Ensure-Directory {
  param([string]$Path)
  New-Item -ItemType Directory -Path $Path -Force | Out-Null
}

function Write-Utf8NoBom {
  param(
    [string]$Path,
    [string]$Text
  )

  $parent = Split-Path -Parent $Path
  if ($parent) {
    Ensure-Directory $parent
  }
  $encoding = [System.Text.UTF8Encoding]::new($false)
  [System.IO.File]::WriteAllText($Path, $Text, $encoding)
}

function Get-AbsolutePath {
  param([string]$Path)
  return [System.IO.Path]::GetFullPath($Path)
}

function Assert-PathInsideProject {
  param([string]$Path)

  $absolute = Get-AbsolutePath $Path
  $root = Get-AbsolutePath $ProjectRoot
  if (-not $absolute.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to remove a path outside the project: $absolute"
  }
}

function Remove-Safe {
  param([string]$Path)

  if (-not (Test-Path -LiteralPath $Path)) {
    return
  }
  Assert-PathInsideProject $Path
  Remove-Item -LiteralPath $Path -Recurse -Force
}

function Get-EnvValue {
  param(
    [string]$Path,
    [string]$Key,
    [string]$Default = ""
  )

  if (-not (Test-Path -LiteralPath $Path)) {
    return $Default
  }

  $pattern = "^\s*$([regex]::Escape($Key))\s*="
  $line = Get-Content -LiteralPath $Path -Encoding UTF8 | Where-Object { $_ -match $pattern } | Select-Object -First 1
  if (-not $line) {
    return $Default
  }

  return (($line -split "=", 2)[1]).Trim()
}

function Set-EnvValue {
  param(
    [string]$Path,
    [string]$Key,
    [string]$Value
  )

  $lines = @()
  if (Test-Path -LiteralPath $Path) {
    $lines = @(Get-Content -LiteralPath $Path -Encoding UTF8)
  }

  $pattern = "^\s*$([regex]::Escape($Key))\s*="
  $updated = $false
  $next = foreach ($line in $lines) {
    if ($line -match $pattern) {
      $updated = $true
      "$Key=$Value"
    } else {
      $line
    }
  }

  if (-not $updated) {
    $next += "$Key=$Value"
  }

  Write-Utf8NoBom -Path $Path -Text (($next -join "`r`n") + "`r`n")
}

function Ensure-EnvFile {
  param(
    [string]$Target,
    [string]$Example
  )

  if (Test-Path -LiteralPath $Target) {
    return
  }

  if (Test-Path -LiteralPath $Example) {
    Copy-Item -LiteralPath $Example -Destination $Target -Force
  } else {
    Write-Utf8NoBom -Path $Target -Text ""
  }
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

function Get-CommandVersion {
  param(
    [string]$Command,
    [string[]]$Arguments = @("--version")
  )

  try {
    $output = & $Command @Arguments 2>$null
    if ($LASTEXITCODE -eq 0 -and $output) {
      return ($output | Select-Object -First 1).ToString().Trim()
    }
  } catch {
    return "version unavailable"
  }
  return "version unavailable"
}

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

  foreach ($root in ($roots | Where-Object { $_ -and (Test-Path -LiteralPath $_) })) {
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

function Test-NpmBin {
  param(
    [string]$Root,
    [string]$Name
  )

  foreach ($suffix in @(".cmd", ".ps1", "")) {
    if (Test-Path -LiteralPath (Join-Path $Root "node_modules\.bin\$Name$suffix")) {
      return $true
    }
  }
  return $false
}

function Get-DependencyState {
  param(
    [string]$Name,
    [string]$Root,
    [string[]]$Bins
  )

  $nodeModules = Join-Path $Root "node_modules"
  $missingBins = @()
  foreach ($bin in $Bins) {
    if (-not (Test-NpmBin -Root $Root -Name $bin)) {
      $missingBins += $bin
    }
  }

  if (-not (Test-Path -LiteralPath $nodeModules)) {
    return [PSCustomObject]@{
      Project = $Name
      Status = "missing"
      Detail = "node_modules is missing"
      Path = $nodeModules
    }
  }

  if ($missingBins.Count -gt 0) {
    return [PSCustomObject]@{
      Project = $Name
      Status = "incomplete"
      Detail = "missing bins: $($missingBins -join ', ')"
      Path = $nodeModules
    }
  }

  return [PSCustomObject]@{
    Project = $Name
    Status = "ready"
    Detail = "required bins are present"
    Path = $nodeModules
  }
}

function Get-PortOwners {
  param([int[]]$Ports)

  $result = @()
  foreach ($port in $Ports) {
    $connections = @()
    try {
      $connections = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
    } catch {
      $connections = @()
    }

    if (-not $connections.Count) {
      $result += [PSCustomObject]@{
        Port = $port
        Status = "free"
        ProcessId = ""
        ProcessName = ""
      }
      continue
    }

    foreach ($connection in $connections) {
      $process = Get-Process -Id $connection.OwningProcess -ErrorAction SilentlyContinue
      $result += [PSCustomObject]@{
        Port = $port
        Status = "busy"
        ProcessId = $connection.OwningProcess
        ProcessName = if ($process) { $process.ProcessName } else { "unknown" }
      }
    }
  }

  return $result
}

function Show-PortStatus {
  $rootEnv = Join-Path $ProjectRoot ".env"
  $backendEnv = Join-Path $BackendRoot ".env"
  $frontendDefault = Get-EnvValue -Path $backendEnv -Key "FRONTEND_ORIGIN" -Default "http://localhost:5173"
  $backendDefault = Get-EnvValue -Path $rootEnv -Key "VITE_API_BASE_URL" -Default "http://localhost:4000"
  if ($backendDefault -eq "/api") {
    $backendDefault = "http://localhost:4000"
  }

  $frontPort = if ($FrontendPort -gt 0) { $FrontendPort } else { Get-PortFromUrl -Url $frontendDefault -DefaultPort 5173 }
  $backPort = if ($BackendPort -gt 0) { $BackendPort } else { Get-PortFromUrl -Url $backendDefault -DefaultPort 4000 }

  Write-Title "Port status"
  Get-PortOwners -Ports @($frontPort, $backPort, 55432) | Format-Table -AutoSize
}

function Test-DependencyState {
  Write-Title "Environment check"

  $rows = @()
  foreach ($item in @(
    @{ Name = "PowerShell"; Command = "powershell"; Hint = "Windows PowerShell is required." },
    @{ Name = "Node.js"; Command = "node"; Hint = "Install Node.js 20 or newer." },
    @{ Name = "npm"; Command = "npm"; Hint = "Install npm with Node.js." },
    @{ Name = "tar"; Command = "tar"; Hint = "tar is required for server packages." }
  )) {
    $source = Get-Command $item.Command -ErrorAction SilentlyContinue
    $rows += [PSCustomObject]@{
      Project = $item.Name
      Status = if ($source) { "found" } else { "missing" }
      Detail = if ($source) { Get-CommandVersion -Command $item.Command } else { $item.Hint }
      Path = if ($source) { $source.Source } else { "" }
    }
  }

  $pgBin = Resolve-PostgresBin
  $rows += [PSCustomObject]@{
    Project = "PostgreSQL tools"
    Status = if ($pgBin) { "found" } else { "missing" }
    Detail = if ($pgBin) { Get-CommandVersion -Command (Join-Path $pgBin "pg_ctl.exe") -Arguments @("--version") } else { "Install PostgreSQL or set POSTGRES_BIN." }
    Path = if ($pgBin) { $pgBin } else { "" }
  }

  $rows += Get-DependencyState -Name "frontend dependencies" -Root $ProjectRoot -Bins @("vite", "tsc")
  $rows += Get-DependencyState -Name "backend dependencies" -Root $BackendRoot -Bins @("nest", "prisma", "ts-node")

  $rows | Format-Table -AutoSize
  Show-PortStatus
}

function Ensure-ProjectDependencies {
  param(
    [ValidateSet("frontend", "backend", "all")]
    [string]$Scope = "all"
  )

  Assert-Command "node" "Install Node.js first."
  Assert-Command "npm" "Install npm first."

  $targets = @()
  if ($Scope -eq "frontend" -or $Scope -eq "all") {
    $targets += @{ Name = "frontend"; Path = $ProjectRoot; Bins = @("vite", "tsc") }
  }
  if ($Scope -eq "backend" -or $Scope -eq "all") {
    $targets += @{ Name = "backend"; Path = $BackendRoot; Bins = @("nest", "prisma", "ts-node") }
  }

  foreach ($target in $targets) {
    $state = Get-DependencyState -Name "$($target.Name) dependencies" -Root $target.Path -Bins $target.Bins
    $needInstall = $CleanInstall -or $state.Status -ne "ready"

    if (-not $needInstall) {
      Write-Ok "$($target.Name) dependencies are ready"
      continue
    }

    if ($SkipInstall) {
      throw "$($target.Name) dependencies are $($state.Status): $($state.Detail)."
    }

    Invoke-Step "Install $($target.Name) dependencies" {
      if ($CleanInstall) {
        Remove-Safe (Join-Path $target.Path "node_modules")
      }

      $hasLock = Test-Path -LiteralPath (Join-Path $target.Path "package-lock.json")
      $npmArgs = if ($UseNpmInstall -or -not $hasLock) { @("install") } else { @("ci") }
      Invoke-Npm -WorkingDirectory $target.Path -Arguments $npmArgs
    }
  }
}

function Configure-ProjectEnvironment {
  param([ValidateSet("development", "production")][string]$TargetProfile = $Profile)

  $rootEnv = Join-Path $ProjectRoot ".env"
  $backendEnv = Join-Path $BackendRoot ".env"

  Invoke-Step "Prepare env files" {
    Ensure-EnvFile -Target $rootEnv -Example (Join-Path $ProjectRoot ".env.example")
    Ensure-EnvFile -Target $backendEnv -Example (Join-Path $BackendRoot ".env.example")
  }

  if ($TargetProfile -eq "production") {
    $originDefault = if ($Domain) { if ($Domain -match "^https?://") { $Domain } else { "${Scheme}://$Domain" } } else { "https://example.com" }
    $origin = Read-Text "Public frontend origin" $originDefault
    if ($origin -notmatch "^https?://") {
      $origin = "${Scheme}://$origin"
    }
    $origin = $origin.TrimEnd("/")
    $apiBase = Read-Text "Frontend API base path" (if ($ApiBaseUrl) { $ApiBaseUrl } else { "/api" })
    $backendListen = Read-Text "Backend listen URL" (if ($BackendUrl) { $BackendUrl } else { "http://127.0.0.1:4000" })
    $database = Read-Text "Production DATABASE_URL" (if ($DatabaseUrl) { $DatabaseUrl } else { "postgresql://USER:PASSWORD@127.0.0.1:5432/student_management?schema=public" })

    Invoke-Step "Write production env" {
      Set-EnvValue -Path $rootEnv -Key "VITE_API_BASE_URL" -Value $apiBase
      Set-EnvValue -Path $rootEnv -Key "VITE_DEV_BYPASS" -Value "false"
      Set-EnvValue -Path $backendEnv -Key "NODE_ENV" -Value "production"
      Set-EnvValue -Path $backendEnv -Key "PORT" -Value "$(Get-PortFromUrl -Url $backendListen -DefaultPort 4000)"
      Set-EnvValue -Path $backendEnv -Key "FRONTEND_ORIGIN" -Value $origin
      Set-EnvValue -Path $backendEnv -Key "CORS_ALLOWED_ORIGINS" -Value $origin
      Set-EnvValue -Path $backendEnv -Key "DEV_BYPASS" -Value "false"
      Set-EnvValue -Path $backendEnv -Key "DATABASE_URL" -Value $database
    }
  } else {
    $frontendOrigin = if ($FrontendUrl) { $FrontendUrl } else { "http://localhost:5173" }
    $backendListen = if ($BackendUrl) { $BackendUrl } else { "http://localhost:4000" }
    $database = if ($DatabaseUrl) { $DatabaseUrl } else { "postgresql://postgres:postgres@127.0.0.1:55432/student_management?schema=public" }

    Invoke-Step "Write development env" {
      Set-EnvValue -Path $rootEnv -Key "VITE_API_BASE_URL" -Value "/api"
      Set-EnvValue -Path $rootEnv -Key "VITE_DEV_BYPASS" -Value "false"
      Set-EnvValue -Path $rootEnv -Key "VITE_DEV_BYPASS_EMAIL" -Value "admin@school.edu"
      Set-EnvValue -Path $rootEnv -Key "VITE_DEV_BYPASS_PASSWORD" -Value "Admin@123456"
      Set-EnvValue -Path $backendEnv -Key "NODE_ENV" -Value "development"
      Set-EnvValue -Path $backendEnv -Key "PORT" -Value "$(Get-PortFromUrl -Url $backendListen -DefaultPort 4000)"
      Set-EnvValue -Path $backendEnv -Key "FRONTEND_ORIGIN" -Value $frontendOrigin
      Set-EnvValue -Path $backendEnv -Key "CORS_ALLOWED_ORIGINS" -Value "$frontendOrigin,http://127.0.0.1:5173"
      Set-EnvValue -Path $backendEnv -Key "DEV_BYPASS" -Value "false"
      Set-EnvValue -Path $backendEnv -Key "DATABASE_URL" -Value $database
    }
  }
}

function Start-LocalDatabase {
  Invoke-Step "Start local PostgreSQL" {
    $script = Join-Path $BackendRoot "scripts\start-local-postgres.ps1"
    if (-not (Test-Path -LiteralPath $script)) {
      throw "Missing $script"
    }
    & powershell -NoProfile -ExecutionPolicy Bypass -File $script
    if ($LASTEXITCODE -ne 0) {
      throw "Local PostgreSQL failed to start."
    }
  }
}

function Stop-LocalDatabase {
  Invoke-Step "Stop local PostgreSQL" {
    $script = Join-Path $BackendRoot "scripts\stop-local-postgres.ps1"
    if (-not (Test-Path -LiteralPath $script)) {
      throw "Missing $script"
    }
    & powershell -NoProfile -ExecutionPolicy Bypass -File $script
    if ($LASTEXITCODE -ne 0) {
      throw "Local PostgreSQL failed to stop."
    }
  }
}

function Invoke-PrismaGenerate {
  Invoke-Step "Generate Prisma client" {
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "prisma:generate")
  }
}

function Invoke-PrismaDeploy {
  Invoke-Step "Apply Prisma migrations" {
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "prisma:deploy")
  }
}

function Invoke-SeedData {
  Invoke-Step "Load demo seed data" {
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "prisma:seed")
  }
}

function Configure-DatabaseFlow {
  if ($SkipDb) {
    Write-Warn "Database setup skipped."
    return
  }

  Start-LocalDatabase
  if (-not $SkipPrisma) {
    Invoke-PrismaGenerate
    Invoke-PrismaDeploy
  }
  if (-not $SkipSeed) {
    $seedNow = if ($Yes) { $false } else { Ask-YesNo "Load demo seed data? This may reset demo tables." $false -AllowYesSwitch:$false }
    if ($seedNow) {
      Invoke-SeedData
    }
  }
}

function Build-Project {
  param(
    [ValidateSet("frontend", "backend", "all")]
    [string]$Scope = "all",
    [string]$FrontendApiBase = ""
  )

  if ($Scope -eq "backend" -or $Scope -eq "all") {
    Invoke-PrismaGenerate
    Invoke-Step "Build backend" {
      Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "build")
    }
  }

  if ($Scope -eq "frontend" -or $Scope -eq "all") {
    Invoke-Step "Build frontend" {
      if ($FrontendApiBase) {
        $previous = [Environment]::GetEnvironmentVariable("VITE_API_BASE_URL", "Process")
        [Environment]::SetEnvironmentVariable("VITE_API_BASE_URL", $FrontendApiBase, "Process")
        try {
          Invoke-Npm -WorkingDirectory $ProjectRoot -Arguments @("run", "build")
        } finally {
          [Environment]::SetEnvironmentVariable("VITE_API_BASE_URL", $previous, "Process")
        }
      } else {
        Invoke-Npm -WorkingDirectory $ProjectRoot -Arguments @("run", "build")
      }
    }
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
  $windowStyle = if ($Hidden) { "Hidden" } else { "Normal" }
  Start-Process -FilePath "powershell" -WorkingDirectory $WorkingDirectory -ArgumentList @(
    "-NoExit",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
    $script
  ) -WindowStyle $windowStyle
}

function Launch-Development {
  if ($SkipLaunch) {
    Write-Warn "Launch skipped."
    return
  }

  $rootEnv = Join-Path $ProjectRoot ".env"
  $backendEnv = Join-Path $BackendRoot ".env"
  $frontendDefault = Get-EnvValue -Path $backendEnv -Key "FRONTEND_ORIGIN" -Default "http://localhost:5173"
  $frontendUrlValue = if ($FrontendUrl) { $FrontendUrl } else { $frontendDefault }
  $frontendUrlValue = Read-Text "Frontend dev URL to open" $frontendUrlValue
  $frontendPortValue = if ($FrontendPort -gt 0) { $FrontendPort } else { Get-PortFromUrl -Url $frontendUrlValue -DefaultPort 5173 }
  $backendPortValue = if ($BackendPort -gt 0) { $BackendPort } else { Get-EnvValue -Path $backendEnv -Key "PORT" -Default "4000" }
  $backendPublic = if ($BackendUrl) { $BackendUrl } else { "http://localhost:$backendPortValue" }
  $apiBase = Get-EnvValue -Path $rootEnv -Key "VITE_API_BASE_URL" -Default "/api"

  Invoke-Step "Launch development servers" {
    Start-ServerWindow -Title "Student API - dev" -WorkingDirectory $BackendRoot -Command "npm run start:dev"
    Start-Sleep -Seconds 2
    Start-ServerWindow -Title "Student Web - dev" -WorkingDirectory $ProjectRoot -Command "npm run dev -- --host 0.0.0.0 --port $frontendPortValue"
  }

  Write-Host ""
  Write-Host "Frontend: $frontendUrlValue"
  Write-Host "Backend:  $backendPublic"
  Write-Host "API base: $apiBase"
  Write-Host "Swagger:  $($backendPublic.TrimEnd('/'))/api/docs"

  if (-not $NoBrowser -and (Ask-YesNo "Open frontend in browser?" $true)) {
    Start-Process $frontendUrlValue
  }
}

function Launch-Production {
  if ($SkipLaunch) {
    Write-Warn "Launch skipped."
    return
  }

  $backendEnv = Join-Path $BackendRoot ".env"
  $frontendUrlValue = if ($FrontendUrl) { $FrontendUrl } else { "http://localhost:4173" }
  $frontendUrlValue = Read-Text "Frontend preview URL to open" $frontendUrlValue
  $frontendPortValue = if ($FrontendPort -gt 0) { $FrontendPort } else { Get-PortFromUrl -Url $frontendUrlValue -DefaultPort 4173 }
  $backendPortValue = if ($BackendPort -gt 0) { $BackendPort } else { Get-EnvValue -Path $backendEnv -Key "PORT" -Default "4000" }
  $backendPublic = if ($BackendUrl) { $BackendUrl } else { "http://localhost:$backendPortValue" }

  Invoke-Step "Launch production preview" {
    Start-ServerWindow -Title "Student API - production" -WorkingDirectory $BackendRoot -Command "npm run start:prod"
    Start-Sleep -Seconds 2
    Start-ServerWindow -Title "Student Web - preview" -WorkingDirectory $ProjectRoot -Command "npm run preview -- --host 0.0.0.0 --port $frontendPortValue"
  }

  Write-Host ""
  Write-Host "Frontend: $frontendUrlValue"
  Write-Host "Backend:  $backendPublic"
  Write-Host "Swagger:  $($backendPublic.TrimEnd('/'))/api/docs"

  if (-not $NoBrowser -and (Ask-YesNo "Open frontend in browser?" $true)) {
    Start-Process $frontendUrlValue
  }
}

function Verify-Deployment {
  Show-PortStatus
  Invoke-Step "Verify frontend build" {
    Invoke-Npm -WorkingDirectory $ProjectRoot -Arguments @("run", "build")
  }
  Invoke-Step "Verify backend build" {
    Invoke-PrismaGenerate
    Invoke-Npm -WorkingDirectory $BackendRoot -Arguments @("run", "build")
  }
}

function Get-ReleaseBaseName {
  if ($ReleaseName) {
    return $ReleaseName
  }
  return "student-management-system-release"
}

function Copy-DirectoryContent {
  param(
    [string]$Source,
    [string]$Destination
  )

  if (-not (Test-Path -LiteralPath $Source)) {
    throw "Directory does not exist: $Source"
  }
  Ensure-Directory $Destination
  foreach ($item in @(Get-ChildItem -LiteralPath $Source -Force)) {
    Copy-Item -LiteralPath $item.FullName -Destination $Destination -Recurse -Force
  }
}

function Write-ServerTemplates {
  $originDefault = if ($Domain) { if ($Domain -match "^https?://") { $Domain } else { "${Scheme}://$Domain" } } else { "https://example.com" }
  $origin = Read-Text "Public frontend origin" $originDefault
  if ($origin -notmatch "^https?://") {
    $origin = "${Scheme}://$origin"
  }
  $origin = $origin.TrimEnd("/")
  $backendListen = if ($BackendUrl) { $BackendUrl.TrimEnd("/") } else { "http://127.0.0.1:4000" }
  $port = Get-PortFromUrl -Url $backendListen -DefaultPort 4000
  $entryPoint = "src/main.js"

  Invoke-Step "Write server deployment templates" {
    Ensure-Directory $TemplateRoot

    Write-Utf8NoBom -Path (Join-Path $TemplateRoot "backend.env.example") -Text @"
NODE_ENV=production
APP_NAME=student-management-backend
PORT=$port
FRONTEND_ORIGIN=$origin
CORS_ALLOWED_ORIGINS=$origin
DEV_BYPASS=false

DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/student_management?schema=public

JWT_ACCESS_SECRET=CHANGE_ME_GENERATE_A_64_CHARACTER_ACCESS_SECRET
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=CHANGE_ME_GENERATE_A_64_CHARACTER_REFRESH_SECRET
JWT_REFRESH_EXPIRES_IN=7d

BCRYPT_ROUNDS=10
RATE_LIMIT_TTL=60
RATE_LIMIT_LIMIT=300

CACHE_MODE=memory
REDIS_URL=redis://localhost:6379

FILE_STORAGE_MODE=local
FILE_STORAGE_LOCAL_DIR=$DeployRoot/shared/storage
"@

    Write-Utf8NoBom -Path (Join-Path $TemplateRoot "nginx.conf") -Text @"
server {
  listen 80;
  server_name _;

  root $DeployRoot/frontend;
  index index.html;

  location /api/ {
    proxy_pass $backendListen/;
    proxy_http_version 1.1;
    proxy_set_header Host `$host;
    proxy_set_header X-Real-IP `$remote_addr;
    proxy_set_header X-Forwarded-For `$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto `$scheme;
  }

  location / {
    try_files `$uri `$uri/ /index.html;
  }
}
"@

    Write-Utf8NoBom -Path (Join-Path $TemplateRoot "$ServiceName.service") -Text @"
[Unit]
Description=Student management backend
After=network.target

[Service]
Type=simple
User=$ServiceUser
WorkingDirectory=$DeployRoot/backend
EnvironmentFile=$DeployRoot/shared/backend.env
ExecStart=/usr/bin/node $DeployRoot/backend/dist/$entryPoint
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
"@

    Write-Utf8NoBom -Path (Join-Path $TemplateRoot "ecosystem.config.cjs") -Text @"
module.exports = {
  apps: [
    {
      name: "$ServiceName",
      cwd: "$DeployRoot/backend",
      script: "dist/$entryPoint",
      env_file: "$DeployRoot/shared/backend.env",
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M"
    }
  ]
};
"@

    Write-Utf8NoBom -Path (Join-Path $TemplateRoot "server-install.sh") -Text @"
#!/usr/bin/env bash
set -euo pipefail

RELEASE_TAR="`${1:-}"
if [ -z "`$RELEASE_TAR" ] || [ ! -f "`$RELEASE_TAR" ]; then
  echo "Usage: sudo bash server-install.sh /path/to/student-management-system-release.tar.gz"
  exit 1
fi

DEPLOY_ROOT="$DeployRoot"
SERVICE_NAME="$ServiceName"
FRONTEND_DIR="`$DEPLOY_ROOT/frontend"
BACKEND_DIR="`$DEPLOY_ROOT/backend"
SHARED_DIR="`$DEPLOY_ROOT/shared"
RELEASES_DIR="`$DEPLOY_ROOT/releases"
RELEASE_DIR="`$RELEASES_DIR/`$(date +%Y%m%d-%H%M%S)"
SHARED_ENV="`$SHARED_DIR/backend.env"

mkdir -p "`$RELEASES_DIR" "`$SHARED_DIR" "`$RELEASE_DIR"
tar -xzf "`$RELEASE_TAR" -C "`$RELEASE_DIR"

if [ ! -f "`$SHARED_ENV" ]; then
  cp "`$RELEASE_DIR/server/backend.env.example" "`$SHARED_ENV"
  echo "Created `$SHARED_ENV. Edit DATABASE_URL and secrets, then rerun this script."
  exit 2
fi

rm -rf "`$FRONTEND_DIR" "`$BACKEND_DIR"
cp -a "`$RELEASE_DIR/frontend" "`$FRONTEND_DIR"
cp -a "`$RELEASE_DIR/backend" "`$BACKEND_DIR"
ln -sfn "`$SHARED_ENV" "`$BACKEND_DIR/.env"

cd "`$BACKEND_DIR"
npm ci --include=dev
npm run prisma:deploy
if [ "$($IncludeSeed.IsPresent.ToString().ToLowerInvariant())" = "true" ]; then
  npm run prisma:seed
fi
npm prune --omit=dev

cp "`$BACKEND_DIR/$ServiceName.service" "/etc/systemd/system/$ServiceName.service"
systemctl daemon-reload
systemctl enable "$ServiceName"
systemctl restart "$ServiceName"

if command -v nginx >/dev/null 2>&1; then
  cp "`$RELEASE_DIR/server/nginx.conf" "/etc/nginx/sites-available/$ServiceName.conf"
  ln -sfn "/etc/nginx/sites-available/$ServiceName.conf" "/etc/nginx/sites-enabled/$ServiceName.conf"
  nginx -t
  systemctl reload nginx || true
fi

echo "Deployment complete: `$DEPLOY_ROOT"
"@
  }

  Write-Ok "Templates: $TemplateRoot"
}

function New-ServerPackage {
  $releaseBase = Get-ReleaseBaseName
  $packageRoot = Join-Path $ReleaseExpandedRoot $releaseBase
  $archivePath = Join-Path $ReleaseArchiveRoot "$releaseBase.tar.gz"
  $serverApiBase = if ($ApiBaseUrl) { $ApiBaseUrl } else { "/api" }

  Ensure-Directory $ReleaseArchiveRoot
  Ensure-Directory $ReleaseExpandedRoot

  if (-not $SkipBuild) {
    Build-Project -Scope "all" -FrontendApiBase $serverApiBase
  } else {
    if (-not (Test-Path -LiteralPath (Join-Path $ProjectRoot "dist"))) {
      throw "Missing frontend dist/. Run npm run build first."
    }
    if (-not (Test-Path -LiteralPath (Join-Path $BackendRoot "dist"))) {
      throw "Missing backend dist/. Run backend build first."
    }
  }

  Write-ServerTemplates

  Invoke-Step "Assemble server package" {
    Remove-Safe $packageRoot
    Ensure-Directory $packageRoot

    Copy-DirectoryContent -Source (Join-Path $ProjectRoot "dist") -Destination (Join-Path $packageRoot "frontend")

    $backendOut = Join-Path $packageRoot "backend"
    Ensure-Directory $backendOut
    Copy-DirectoryContent -Source (Join-Path $BackendRoot "dist") -Destination (Join-Path $backendOut "dist")
    Copy-DirectoryContent -Source (Join-Path $BackendRoot "prisma") -Destination (Join-Path $backendOut "prisma")
    Copy-Item -LiteralPath (Join-Path $BackendRoot "package.json") -Destination (Join-Path $backendOut "package.json") -Force
    $backendLock = Join-Path $BackendRoot "package-lock.json"
    if (Test-Path -LiteralPath $backendLock) {
      Copy-Item -LiteralPath $backendLock -Destination (Join-Path $backendOut "package-lock.json") -Force
    }

    Copy-DirectoryContent -Source $TemplateRoot -Destination (Join-Path $packageRoot "server")
    Copy-Item -LiteralPath (Join-Path $TemplateRoot "$ServiceName.service") -Destination (Join-Path $backendOut "$ServiceName.service") -Force
    Copy-Item -LiteralPath (Join-Path $TemplateRoot "ecosystem.config.cjs") -Destination (Join-Path $backendOut "ecosystem.config.cjs") -Force
    Write-Utf8NoBom -Path (Join-Path $packageRoot "README-server.md") -Text "Run: sudo bash server/server-install.sh /path/to/$releaseBase.tar.gz`n"
  }

  if (-not $NoArchive) {
    Assert-Command "tar" "tar is required to create server packages."
    Invoke-Step "Create server archive" {
      if (Test-Path -LiteralPath $archivePath) {
        Remove-Item -LiteralPath $archivePath -Force
      }
      Invoke-Native -WorkingDirectory $packageRoot -FilePath "tar" -Arguments @("-czf", $archivePath, ".")
    }
    Write-Ok "Archive: $archivePath"
  } else {
    Write-Ok "Package directory: $packageRoot"
  }
}

function Upload-ServerPackage {
  $package = Get-ChildItem -LiteralPath $ReleaseArchiveRoot -Filter "*.tar.gz" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
  if (-not $package) {
    throw "No server package found. Run npm run deploy:cn:server-package first."
  }

  $installScript = Join-Path $TemplateRoot "server-install.sh"
  if (-not (Test-Path -LiteralPath $installScript)) {
    Write-ServerTemplates
  }

  Assert-Command "scp" "Install OpenSSH client or upload the package manually."

  $hostValue = if ($ServerHost) { $ServerHost } else { Read-Text "Server host" "" }
  if ([string]::IsNullOrWhiteSpace($hostValue)) {
    throw "Server host is required."
  }
  $userValue = if ($ServerUser) { $ServerUser } else { Read-Text "SSH user" "root" }
  $pathValue = if ($ServerPath) { $ServerPath } else { Read-Text "Remote upload directory" "/tmp" }
  $remote = "${userValue}@${hostValue}:$pathValue/"

  Invoke-Step "Upload server package" {
    Invoke-Native -WorkingDirectory $ProjectRoot -FilePath "scp" -Arguments @("-P", "$SshPort", $package.FullName, $installScript, $remote)
  }

  Write-Host ""
  Write-Host "On the server, run:"
  Write-Host "sudo bash $pathValue/server-install.sh $pathValue/$($package.Name)"
}

function Show-ServerPlan {
  $origin = if ($Domain) { if ($Domain -match "^https?://") { $Domain } else { "${Scheme}://$Domain" } } else { "https://example.com" }
  $apiBase = if ($ApiBaseUrl) { $ApiBaseUrl } else { "/api" }
  $backendListen = if ($BackendUrl) { $BackendUrl } else { "http://127.0.0.1:4000" }

  Write-Title "Recommended server deployment"
  Write-Host "Public origin:  $origin"
  Write-Host "Frontend path:  $DeployRoot/frontend"
  Write-Host "API proxy:      $origin$apiBase/* -> $backendListen/*"
  Write-Host "Backend:        systemd service $ServiceName"
  Write-Host "Deploy root:    $DeployRoot"
  Write-Host "Deliverables:   $DeploymentRoot"
  Write-Host "Package:        $(Join-Path $ReleaseArchiveRoot "$(Get-ReleaseBaseName).tar.gz")"
  Write-Host ""
  Write-Host "Commands:"
  Write-Host "npm run deploy:cn:domain"
  Write-Host "npm run deploy:cn:server-templates"
  Write-Host "npm run deploy:cn:server-package"
  Write-Host "npm run deploy:cn:upload"
}

function Run-DevFlow {
  if (-not $SkipInstall) {
    Ensure-ProjectDependencies -Scope "all"
  }
  if (-not $SkipEnv) {
    Configure-ProjectEnvironment -TargetProfile "development"
  }
  if (-not $SkipDb) {
    Configure-DatabaseFlow
  }
  if (-not $SkipLaunch) {
    Launch-Development
  }
}

function Run-ProdFlow {
  if (-not $SkipInstall) {
    Ensure-ProjectDependencies -Scope "all"
  }
  if (-not $SkipEnv) {
    Configure-ProjectEnvironment -TargetProfile "production"
  }
  if (-not $SkipDb) {
    Configure-DatabaseFlow
  }
  if (-not $SkipBuild) {
    Build-Project -Scope "all"
  }
  if (-not $SkipLaunch) {
    Launch-Production
  }
}

function Start-Wizard {
  Write-Title "Student management startup"
  Write-Host "1. Local development: install/check, env, database, launch web/api"
  Write-Host "2. Local production preview: build, launch preview/api"
  Write-Host "3. Server package: build deliverables under project-deliverables"
  Write-Host "4. Advanced menu"
  Write-Host "0. Exit"

  $choice = Read-Choice "Choose" @("1", "2", "3", "4", "0") "1"
  switch ($choice) {
    "1" { Run-DevFlow }
    "2" { Run-ProdFlow }
    "3" { New-ServerPackage }
    "4" { Show-Menu }
    "0" { return }
  }
}

function Show-Menu {
  while ($true) {
    Write-Title "Advanced menu"
    Write-Host "1. Beginner wizard"
    Write-Host "2. Development flow"
    Write-Host "3. Production preview flow"
    Write-Host "4. Check dependencies and ports"
    Write-Host "5. Install all dependencies"
    Write-Host "6. Install frontend dependencies"
    Write-Host "7. Install backend dependencies"
    Write-Host "8. Configure env"
    Write-Host "9. Database flow"
    Write-Host "10. Start local PostgreSQL"
    Write-Host "11. Stop local PostgreSQL"
    Write-Host "12. Prisma generate"
    Write-Host "13. Prisma migrate deploy"
    Write-Host "14. Seed demo data"
    Write-Host "15. Build all"
    Write-Host "16. Build frontend"
    Write-Host "17. Build backend"
    Write-Host "18. Launch development servers"
    Write-Host "19. Launch production preview"
    Write-Host "20. Verify"
    Write-Host "21. Configure production env"
    Write-Host "22. Write server templates"
    Write-Host "23. Build server package"
    Write-Host "24. Upload server package"
    Write-Host "25. Server deployment plan"
    Write-Host "0. Exit"

    $choice = Read-Choice "Choose" @("1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18","19","20","21","22","23","24","25","0") "1"
    switch ($choice) {
      "1" { Start-Wizard; return }
      "2" { Run-DevFlow; return }
      "3" { Run-ProdFlow; return }
      "4" { Test-DependencyState }
      "5" { Ensure-ProjectDependencies -Scope "all" }
      "6" { Ensure-ProjectDependencies -Scope "frontend" }
      "7" { Ensure-ProjectDependencies -Scope "backend" }
      "8" { Configure-ProjectEnvironment }
      "9" { Configure-DatabaseFlow }
      "10" { Start-LocalDatabase }
      "11" { Stop-LocalDatabase }
      "12" { Invoke-PrismaGenerate }
      "13" { Invoke-PrismaDeploy }
      "14" { Invoke-SeedData }
      "15" { Build-Project -Scope "all" }
      "16" { Build-Project -Scope "frontend" }
      "17" { Build-Project -Scope "backend" }
      "18" { Launch-Development; return }
      "19" { Launch-Production; return }
      "20" { Verify-Deployment }
      "21" { Configure-ProjectEnvironment -TargetProfile "production" }
      "22" { Write-ServerTemplates }
      "23" { New-ServerPackage }
      "24" { Upload-ServerPackage }
      "25" { Show-ServerPlan }
      "0" { return }
    }
  }
}

switch ($Mode) {
  "Wizard" { Start-Wizard }
  "Menu" { Show-Menu }
  "Check" { Test-DependencyState }
  "Ports" { Show-PortStatus }
  "Install" { Ensure-ProjectDependencies -Scope "all" }
  "InstallFrontend" { Ensure-ProjectDependencies -Scope "frontend" }
  "InstallBackend" { Ensure-ProjectDependencies -Scope "backend" }
  "Env" { Configure-ProjectEnvironment }
  "Db" { Configure-DatabaseFlow }
  "DbStart" { Start-LocalDatabase }
  "DbStop" { Stop-LocalDatabase }
  "PrismaGenerate" { Invoke-PrismaGenerate }
  "PrismaDeploy" { Invoke-PrismaDeploy }
  "Seed" { Invoke-SeedData }
  "Build" { Build-Project -Scope "all" }
  "BuildFrontend" { Build-Project -Scope "frontend" }
  "BuildBackend" { Build-Project -Scope "backend" }
  "LaunchDev" { Launch-Development }
  "LaunchProd" { Launch-Production }
  "Verify" { Verify-Deployment }
  "DomainEnv" { Configure-ProjectEnvironment -TargetProfile "production" }
  "ServerTemplates" { Write-ServerTemplates }
  "ServerPackage" { New-ServerPackage }
  "UploadPackage" { Upload-ServerPackage }
  "ServerPlan" { Show-ServerPlan }
  "Dev" { Run-DevFlow }
  "Prod" { Run-ProdFlow }
}
