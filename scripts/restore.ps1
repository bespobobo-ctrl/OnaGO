param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $BackupFile)) {
    throw "Backup file not found: $BackupFile"
}

if ($BackupFile.EndsWith(".db")) {
    $sqliteDb = Join-Path $PSScriptRoot "..\backend\onalar_dokoni.db"
    Copy-Item -Path $BackupFile -Destination $sqliteDb -Force
    Write-Host "[Restore] SQLite database restored from: $BackupFile"
} else {
    Get-Content -Raw $BackupFile | docker exec -i onalar_postgres psql -U onalar -d onalar_dokoni
    Write-Host "[Restore] PostgreSQL database restored from: $BackupFile"
}
