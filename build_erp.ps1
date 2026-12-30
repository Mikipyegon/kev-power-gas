$ErrorActionPreference = "Stop"

$Root       = Split-Path -Parent $MyInvocation.MyCommand.Path
$Downloads  = Join-Path $env:USERPROFILE "Downloads"
$ArchiveDir = Join-Path $Root "archive"
$LedgerPath = Join-Path $Root "ledger.csv"
$InvPath    = Join-Path $Root "gas_inventory.csv"

New-Item -ItemType Directory -Force -Path $ArchiveDir | Out-Null

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"

# 1. Sync latest inventory catalog if downloaded
$dlInv = Join-Path $Downloads "gas_inventory.csv"
if (Test-Path $dlInv) {
    Copy-Item $dlInv $InvPath -Force
    Copy-Item $dlInv (Join-Path $ArchiveDir "gas_inventory_$stamp.csv") -Force
    Write-Host "Updated gas_inventory.csv from Downloads."
}

# 2. Merge new orders into master ledger.csv (deduplicated by Timestamp + Channel)
$dlOrders = Join-Path $Downloads "gas_orders.csv"
if (-not (Test-Path $dlOrders)) {
    Write-Host "No gas_orders.csv found in Downloads. Nothing to merge."
    exit 0
}

Copy-Item $dlOrders (Join-Path $ArchiveDir "gas_orders_$stamp.csv") -Force

$incoming = Import-Csv -Path $dlOrders
$existing = if (Test-Path $LedgerPath) { Import-Csv -Path $LedgerPath } else { @() }

$seen = @{}
foreach ($row in $existing) {
    $key = "$($row.Timestamp)|$($row.Channel)|$($row.Brand)|$($row.Size)"
    $seen[$key] = $true
}

$added = 0
foreach ($row in $incoming) {
    $key = "$($row.Timestamp)|$($row.Channel)|$($row.Brand)|$($row.Size)"
    if (-not $seen.ContainsKey($key)) {
        $existing += $row
        $seen[$key] = $true
        $added++
    }
}

$existing | Export-Csv -Path $LedgerPath -NoTypeInformation -Encoding UTF8
Write-Host "Merged $added new order(s) into ledger.csv (Total rows: $($existing.Count))."