# LexCite AGLC4 Microsoft Word Add-in Uninstaller for Windows

$ErrorActionPreference = "SilentlyContinue"
$DataDir = if ($env:LEXCITE_DATA_DIR) { $env:LEXCITE_DATA_DIR } else { Join-Path $HOME ".lexcite" }
$ManifestDir = Join-Path $DataDir "word-manifest"
$CertDir = Join-Path $DataDir "certs"
$AddinId = "8a4c9f12-7e3b-4d61-9b5a-20261e4c17e0"
$OldCatalogGuid = "{8A4C9F12-7E3B-4D61-9B5A-20261E4C17E0}"

Write-Host "==> Uninstalling LexCite AGLC4 Add-in from Microsoft Word..." -ForegroundColor Cyan

$DevRegKey = "HKCU:\Software\Microsoft\Office\16.0\WEF\Developer"
if (Test-Path $DevRegKey) {
    Remove-ItemProperty -Path $DevRegKey -Name $AddinId -Force
    Write-Host "  Removed Word Developer sideload entry."
}

$OldRegBase = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\$OldCatalogGuid"
if (Test-Path $OldRegBase) {
    Remove-Item -Path $OldRegBase -Recurse -Force
}

if (Test-Path $ManifestDir) {
    Remove-Item -Path $ManifestDir -Recurse -Force
    Write-Host "  Removed $ManifestDir"
}

if (Test-Path $CertDir) {
    Remove-Item -Path $CertDir -Recurse -Force
    Write-Host "  Removed $CertDir"
}

Get-ChildItem "Cert:\CurrentUser\Root" | Where-Object { $_.FriendlyName -eq "LexCite Localhost" } | Remove-Item -Force
Get-ChildItem "Cert:\CurrentUser\My"   | Where-Object { $_.FriendlyName -eq "LexCite Localhost" } | Remove-Item -Force

$WefCache = Join-Path $env:LOCALAPPDATA "Microsoft\Office\16.0\Wef"
if (Test-Path $WefCache) {
    Remove-Item -Recurse -Force $WefCache
}

Write-Host ""
Write-Host "Done! Restart Microsoft Word to complete removal." -ForegroundColor Green
Write-Host "Your LexCite library database ($DataDir\lexcite.sqlite) was NOT touched."
