# LexCite AGLC4 Microsoft Word Add-in Uninstaller for Windows

$ErrorActionPreference = "SilentlyContinue"
$DataDir = if ($env:LEXCITE_DATA_DIR) { $env:LEXCITE_DATA_DIR } else { Join-Path $HOME ".lexcite" }
$CatalogDir = Join-Path $DataDir "word-manifest"
$CatalogGuid = "{8A4C9F12-7E3B-4D61-9B5A-20261E4C17E0}"
$RegBase = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\$CatalogGuid"

Write-Host "==> Uninstalling LexCite AGLC4 Add-in from Microsoft Word..." -ForegroundColor Cyan

if (Test-Path $RegBase) {
    Remove-Item -Path $RegBase -Recurse -Force
    Write-Host "  Removed Word TrustedCatalog registry entry."
}
if (Test-Path $CatalogDir) {
    Remove-Item -Path $CatalogDir -Recurse -Force
    Write-Host "  Removed $CatalogDir"
}

$WefCache = Join-Path $env:LOCALAPPDATA "Microsoft\Office\16.0\Wef"
if (Test-Path $WefCache) {
    Remove-Item -Recurse -Force $WefCache
}

Write-Host ""
Write-Host "Done! Restart Microsoft Word to complete removal." -ForegroundColor Green
Write-Host "Your LexCite library database ($DataDir\lexcite.sqlite) was NOT touched."
