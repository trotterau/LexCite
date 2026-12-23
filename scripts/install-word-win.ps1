# LexCite AGLC4 Microsoft Word Add-in Installer for Windows
# Trusts localhost HTTPS cert and registers a user-level Shared Folder Catalog in Word (no Admin needed for catalog).

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
$DataDir = if ($env:LEXCITE_DATA_DIR) { $env:LEXCITE_DATA_DIR } else { Join-Path $HOME ".lexcite" }
$CatalogDir = Join-Path $DataDir "word-manifest"
$ManifestSrc = Join-Path $RootDir "word-addin\manifest.xml"
$ManifestDst = Join-Path $CatalogDir "lexcite-manifest.xml"
$CatalogGuid = "{8A4C9F12-7E3B-4D61-9B5A-20261E4C17E0}"

# Read active HTTPS port from runtime.json if LexCite fell back from 38443
$HttpsPort = 38443
$RuntimeJson = Join-Path $DataDir "runtime.json"
if (Test-Path $RuntimeJson) {
    try {
        $rt = Get-Content $RuntimeJson -Raw | ConvertFrom-Json
        if ($rt.httpsPort) { $HttpsPort = [int]$rt.httpsPort }
    } catch {}
}

Write-Host "==> Setting up LexCite AGLC4 Add-in for Microsoft Word on Windows" -ForegroundColor Cyan
Write-Host "    Active HTTPS endpoint: https://localhost:$HttpsPort"
Write-Host ""

# 1. Install & trust localhost HTTPS certificate for Microsoft Word
$OfficeCert = Join-Path $HOME ".office-addin-dev-certs\localhost.crt"
if (Test-Path $OfficeCert) {
    Write-Host "Step 1: Trusted localhost certificate already present." -ForegroundColor Green
} else {
    Write-Host "Step 1: Installing trusted localhost HTTPS certificate for Microsoft Word..."
    Write-Host "(Click 'Yes' if Windows asks to trust the local development certificate)"
    $npxCmd = Get-Command npx -ErrorAction SilentlyContinue
    if ($npxCmd) {
        try {
            & npx --yes office-addin-dev-certs install
        } catch {
            Write-Warning "office-addin-dev-certs did not finish cleanly: $_"
        }
    } else {
        Write-Warning "npx was not found on PATH. If Word shows a certificate warning, install Node.js 22+ and run: npx office-addin-dev-certs install"
    }
}

# 2. Copy manifest.xml into %USERPROFILE%\.lexcite\word-manifest and register TrustedCatalog
Write-Host ""
Write-Host "Step 2: Registering LexCite Add-in catalog in Microsoft Word..."
New-Item -ItemType Directory -Force -Path $CatalogDir | Out-Null
$manifestContent = (Get-Content $ManifestSrc -Raw) -replace "https://localhost:38443", "https://localhost:$HttpsPort"
[System.IO.File]::WriteAllText($ManifestDst, $manifestContent, [System.Text.UTF8Encoding]::new($false))

$RegBase = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\$CatalogGuid"
New-Item -Path $RegBase -Force | Out-Null
New-ItemProperty -Path $RegBase -Name "Id" -Value $CatalogGuid -PropertyType String -Force | Out-Null
New-ItemProperty -Path $RegBase -Name "Url" -Value $CatalogDir -PropertyType String -Force | Out-Null
New-ItemProperty -Path $RegBase -Name "Flags" -Value 1 -PropertyType DWord -Force | Out-Null

# Clear stale Office Wef cache so new icons/manifest appear right away
$WefCache = Join-Path $env:LOCALAPPDATA "Microsoft\Office\16.0\Wef"
if (Test-Path $WefCache) {
    Remove-Item -Recurse -Force $WefCache -ErrorAction SilentlyContinue
}

Write-Host "  Installed manifest: $ManifestDst" -ForegroundColor Green
Write-Host ""
Write-Host "Done! Next steps:" -ForegroundColor Cyan
Write-Host "  1. Open LexCite"
Write-Host "  2. Open Microsoft Word -> Home -> Add-ins -> More Add-ins -> Shared Folder -> LexCite AGLC4"
Write-Host "  3. Restart LexCite once if it was already open so HTTPS picks up the new certificate."
