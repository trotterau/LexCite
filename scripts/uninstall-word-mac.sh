#!/usr/bin/env bash
set -euo pipefail

DATA_DIR="${LEXCITE_DATA_DIR:-$HOME/.lexcite}"
WEF_DIR="$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef"
MANIFEST_DST="$WEF_DIR/lexcite-manifest.xml"
WEF_CACHE="$HOME/Library/Containers/com.microsoft.Word/Data/Library/Caches/Microsoft/Office/16.0/Wef"

echo "==> Uninstalling LexCite AGLC4 Add-in from Microsoft Word on macOS"
echo ""

# 1. Remove sideloaded Word manifest
if [ -f "$MANIFEST_DST" ]; then
  if rm -f "$MANIFEST_DST" 2>/dev/null; then
    echo "Step 1: Removed Word add-in manifest ($MANIFEST_DST)."
  else
    echo "Step 1: macOS blocked automatic removal of $MANIFEST_DST."
    echo "        Opening Word's wef folder in Finder so you can delete 'lexcite-manifest.xml' manually."
    open "$WEF_DIR" || true
  fi
else
  echo "Step 1: Word add-in manifest not found (already removed)."
fi

# 2. Clear Microsoft Word's cached add-in registry/icons
if [ -d "$WEF_CACHE" ]; then
  rm -rf "$WEF_CACHE" 2>/dev/null || true
  echo "Step 2: Cleared Microsoft Word Wef cache."
else
  echo "Step 2: Word Wef cache already clean."
fi

# 3. Remove LexCite's own self-signed localhost certificate from Keychain & ~/.lexcite/certs (if present)
CERT_FILE="$DATA_DIR/certs/localhost.crt"
if [ -f "$CERT_FILE" ]; then
  echo "Step 3: Removing LexCite self-signed localhost certificate from Keychain..."
  security remove-trusted-cert "$CERT_FILE" 2>/dev/null || true
  security delete-certificate -c "LexCite Localhost" "$HOME/Library/Keychains/login.keychain-db" 2>/dev/null || true
  rm -rf "$DATA_DIR/certs"
  echo "        Removed $DATA_DIR/certs."
else
  echo "Step 3: No LexCite self-signed certificate found in $DATA_DIR/certs."
  if [ -f "$HOME/.office-addin-dev-certs/localhost.crt" ]; then
    echo "        (Shared ~/.office-addin-dev-certs left untouched; run 'npx office-addin-dev-certs uninstall' if you also want to remove it.)"
  fi
fi

echo ""
echo "Uninstall complete! Your LexCite SQLite library ($DATA_DIR/lexcite.sqlite) was kept safe."
echo "Restart Microsoft Word for the ribbon button to disappear."
