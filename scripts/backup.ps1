param(
    [string]$BackupDir = "$PSScriptRoot\..\backups",
    [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

$sqliteDb = Join-Path $PSScriptRoot "..\backend\onalar_dokoni.db"
if (Test-Path $sqliteDb) {
    $dest = Join-Path $BackupDir "onalar_dokoni_sqlite_$timestamp.db"
    Copy-Item -Path $sqliteDb -Destination $dest -Force
    Write-Host "[Backup] SQLite database backed up to: $dest"
} else {
    $dest = Join-Path $BackupDir "onalar_dokoni_pg_$timestamp.sql"
    docker exec onalar_postgres pg_dump -U onalar onalar_dokoni | Out-File -Encoding UTF8 $dest
    Write-Host "[Backup] PostgreSQL database backed up to: $dest"
}

Get-ChildItem -Path $BackupDir -File | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) } | Remove-Item -Force
Write-Host "[Backup] Cleanup completed (retention: $RetentionDays days)."
