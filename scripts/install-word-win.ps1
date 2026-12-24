# LexCite AGLC4 Microsoft Word Add-in Installer for Windows (Built-in PowerShell 5.1+)
# Zero OpenSSL, zero Node/npm, and zero Admin password required:
#   1. Generates a localhost SAN certificate natively via New-SelfSignedCertificate
#   2. Exports an OpenSSL-3-compatible AES256_SHA256 PFX for LexCite's local HTTPS server
#   3. Trusts the certificate in CurrentUser\Root (click 'Yes' on Windows Security Warning)
#   4. Registers the local manifest in HKCU\Software\Microsoft\Office\16.0\WEF\Developer

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $ScriptDir
$DataDir = if ($env:LEXCITE_DATA_DIR) { $env:LEXCITE_DATA_DIR } else { Join-Path $HOME ".lexcite" }
$CertDir = Join-Path $DataDir "certs"
$PfxPath = Join-Path $CertDir "localhost.pfx"
$CerPath = Join-Path $CertDir "localhost.cer"
$PassPath = Join-Path $CertDir "localhost.pfx.pass"
$PfxPassPlain = "lexcite-local"

$ManifestDir = Join-Path $DataDir "word-manifest"
$ManifestSrc = Join-Path $RootDir "word-addin\manifest.xml"
$ManifestDst = Join-Path $ManifestDir "lexcite-manifest.xml"
$AddinId = "8a4c9f12-7e3b-4d61-9b5a-20261e4c17e0"
$OldCatalogGuid = "{8A4C9F12-7E3B-4D61-9B5A-20261E4C17E0}"

# Read active HTTPS port from runtime.json if LexCite fell back from 38443
$HttpsPort = 38443
$RuntimeJson = Join-Path $DataDir "runtime.json"
if (Test-Path $RuntimeJson) {
    try {
        $rt = Get-Content $RuntimeJson -Raw | ConvertFrom-Json
        if ($rt.httpsPort) { $HttpsPort = [int]$rt.httpsPort }
    } catch {}
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   LexCite AGLC4 — Microsoft Word Setup (Windows)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Active HTTPS endpoint: https://localhost:$HttpsPort"
Write-Host ""

# 1. Generate & trust localhost SAN certificate natively in PowerShell 5.1
$OfficeCert = Join-Path $HOME ".office-addin-dev-certs\localhost.crt"
if ((Test-Path $OfficeCert) -or (Test-Path $PfxPath)) {
    Write-Host "Step 1: Localhost HTTPS certificate already present." -ForegroundColor Green
} else {
    Write-Host "Step 1: Creating & trusting a local HTTPS certificate for Microsoft Word..."
    Write-Host "        (Click 'Yes' when Windows shows the Security Warning popup for 'localhost'.)" -ForegroundColor Yellow
    New-Item -ItemType Directory -Force -Path $CertDir | Out-Null

    $cert = New-SelfSignedCertificate `
        -DnsName "localhost", "127.0.0.1" `
        -FriendlyName "LexCite Localhost" `
        -CertStoreLocation "Cert:\CurrentUser\My" `
        -KeyExportPolicy Exportable `
        -KeyAlgorithm RSA `
        -KeyLength 2048 `
        -HashAlgorithm SHA256 `
        -NotAfter (Get-Date).AddYears(2)

    $securePass = ConvertTo-SecureString -String $PfxPassPlain -Force -AsPlainText

    # Use AES256_SHA256 so Node 22 / OpenSSL 3 loads the PFX natively without ERR_OSSL_UNSUPPORTED
    try {
        Export-PfxCertificate -Cert $cert -FilePath $PfxPath -Password $securePass -CryptoAlgorithmOption AES256_SHA256 | Out-Null
    } catch {
        Export-PfxCertificate -Cert $cert -FilePath $PfxPath -Password $securePass | Out-Null
    }
    [System.IO.File]::WriteAllText($PassPath, $PfxPassPlain, [System.Text.UTF8Encoding]::new($false))

    # Export public certificate and trust it in CurrentUser\Root (triggers standard Windows Yes/No prompt)
    Export-Certificate -Cert $cert -FilePath $CerPath | Out-Null
    Import-Certificate -FilePath $CerPath -CertStoreLocation "Cert:\CurrentUser\Root" | Out-Null
    Write-Host "  Trusted localhost certificate saved to: $PfxPath" -ForegroundColor Green
}

# 2. Copy manifest.xml & register under Microsoft's local sideloading key (WEF\Developer)
Write-Host ""
Write-Host "Step 2: Registering LexCite AGLC4 Add-in in Microsoft Word..."
New-Item -ItemType Directory -Force -Path $ManifestDir | Out-Null
$manifestContent = (Get-Content $ManifestSrc -Raw) -replace "https://localhost:38443", "https://localhost:$HttpsPort"
[System.IO.File]::WriteAllText($ManifestDst, $manifestContent, [System.Text.UTF8Encoding]::new($false))

$DevRegKey = "HKCU:\Software\Microsoft\Office\16.0\WEF\Developer"
New-Item -Path $DevRegKey -Force | Out-Null
New-ItemProperty -Path $DevRegKey -Name $AddinId -Value $ManifestDst -PropertyType String -Force | Out-Null

# Clean up any legacy local-path TrustedCatalogs entry from earlier versions
$OldRegBase = "HKCU:\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\$OldCatalogGuid"
if (Test-Path $OldRegBase) {
    Remove-Item -Path $OldRegBase -Recurse -Force -ErrorAction SilentlyContinue
}

# Clear stale Office Wef cache so the icon & manifest load cleanly
$WefCache = Join-Path $env:LOCALAPPDATA "Microsoft\Office\16.0\Wef"
if (Test-Path $WefCache) {
    Remove-Item -Recurse -Force $WefCache -ErrorAction SilentlyContinue
}

Write-Host "  Installed manifest: $ManifestDst" -ForegroundColor Green
Write-Host ""
Write-Host "Done! Next steps:" -ForegroundColor Cyan
Write-Host "  1. Close and reopen LexCite once so its local HTTPS server loads the new certificate."
Write-Host "  2. Open Microsoft Word -> Home -> Add-ins -> More Add-ins -> Developer Add-ins -> LexCite AGLC4."
Write-Host ""
