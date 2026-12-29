param(
  [string]$OutputDir = ".\backups",
  [string]$ContainerName = "lounge_db",
  [string]$DatabaseUser = "loungebar_user",
  [string]$DatabaseName = "loungebar",
  [string]$DatabaseUrl = $env:DATABASE_URL
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $OutputDir)) {
  New-Item -ItemType Directory -Path $OutputDir | Out-Null
}

$outputPath = (Resolve-Path $OutputDir).Path
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$fileName = "loungebar-$timestamp.dump"
$backupFile = Join-Path $outputPath $fileName

# pg_dump writes the file itself: PowerShell's ">" re-encodes native output as
# text, which corrupts a binary custom-format dump.
if ($DatabaseUrl) {
  Write-Host "Creating remote PostgreSQL backup..."
  docker run --rm -v "${outputPath}:/backup" postgres:16-alpine pg_dump --format=custom --no-owner --no-acl --file "/backup/$fileName" $DatabaseUrl
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }
} else {
  Write-Host "Creating local Docker PostgreSQL backup..."
  docker exec $ContainerName pg_dump -U $DatabaseUser -d $DatabaseName --format=custom --no-owner --no-acl --file "/tmp/$fileName"
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }
  docker cp "${ContainerName}:/tmp/$fileName" $backupFile
  if ($LASTEXITCODE -ne 0) { throw "Could not copy the backup out of the container." }
  docker exec $ContainerName rm "/tmp/$fileName"
}

# Reading the table of contents proves the archive is readable.
docker run --rm -v "${outputPath}:/backup:ro" postgres:16-alpine pg_restore --list "/backup/$fileName" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Backup file is not a readable PostgreSQL archive." }

Write-Host "Backup created: $backupFile"
