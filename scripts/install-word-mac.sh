#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="${LEXCITE_DATA_DIR:-$HOME/.lexcite}"
WEF_DIR="$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef"
MANIFEST_SRC="$ROOT_DIR/word-addin/manifest.xml"
MANIFEST_DST="$WEF_DIR/lexcite-manifest.xml"

# Read active HTTPS port from runtime.json if server fell back from default 38443
HTTPS_PORT="${LEXCITE_HTTPS_PORT:-38443}"
if [ -f "$DATA_DIR/runtime.json" ] && command -v node >/dev/null 2>&1; then
  DETECTED_PORT="$(node -e "try{const r=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));if(r.httpsPort)process.stdout.write(String(r.httpsPort));}catch{}" "$DATA_DIR/runtime.json" 2>/dev/null || true)"
  if [ -n "$DETECTED_PORT" ]; then
    HTTPS_PORT="$DETECTED_PORT"
  fi
fi

echo "==> Setting up LexCite AGLC4 Add-in for Microsoft Word on macOS"
echo "    Active HTTPS endpoint: https://localhost:${HTTPS_PORT}"
echo ""

# 1. Generate & trust a per-machine local HTTPS certificate so Microsoft Word allows https://localhost
if [ -f "$HOME/.office-addin-dev-certs/localhost.crt" ]; then
  echo "Step 1: Trusted ~/.office-addin-dev-certs/localhost.crt already present."
else
  echo "Step 1: Generating & trusting a per-machine local HTTPS certificate for Microsoft Word..."
  echo "(macOS will ask for your password / Touch ID once to trust localhost in Keychain)"
  CERT_READY=0
  if command -v npx >/dev/null 2>&1; then
    if npx --yes office-addin-dev-certs install 2>/dev/null; then
      CERT_READY=1
    fi
  fi
  if [ "$CERT_READY" -eq 0 ]; then
    mkdir -p "$DATA_DIR/certs"
    CERT_FILE="$DATA_DIR/certs/localhost.crt"
    KEY_FILE="$DATA_DIR/certs/localhost.key"
    if [ ! -f "$CERT_FILE" ] || [ ! -f "$KEY_FILE" ]; then
      echo "Generating per-machine self-signed certificate via OpenSSL..."
      openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 825 \
        -keyout "$KEY_FILE" -out "$CERT_FILE" \
        -subj "/CN=LexCite Localhost" \
        -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" >/dev/null 2>&1
    fi
    echo "Trusting $CERT_FILE in your login Keychain..."
    security add-trusted-cert -r trustRoot -k "$HOME/Library/Keychains/login.keychain-db" "$CERT_FILE" || {
      echo "Could not auto-trust cert. Double-click $CERT_FILE in Keychain Access and set 'Always Trust'."
    }
  fi
fi

# 2. Sideload manifest into Microsoft Word's macOS `wef` folder (injecting active HTTPS port) & clear stale icon cache
echo ""
echo "Step 2: Installing manifest into Microsoft Word's Add-ins folder..."
echo "(If macOS pops up 'Terminal would like to access data from other apps', click Allow!)"
TMP_MANIFEST="$(mktemp)"
trap 'rm -f "$TMP_MANIFEST"' EXIT
sed "s|https://localhost:38443|https://localhost:${HTTPS_PORT}|g" "$MANIFEST_SRC" > "$TMP_MANIFEST"

if mkdir -p "$WEF_DIR" 2>/dev/null && cp "$TMP_MANIFEST" "$MANIFEST_DST" 2>/dev/null; then
  rm -rf "$HOME/Library/Containers/com.microsoft.Word/Data/Library/Caches/Microsoft/Office/16.0/Wef" 2>/dev/null || true
  echo "  Installed: $MANIFEST_DST (port ${HTTPS_PORT}, cleared Word's add-in cache)"
else
  echo ""
  echo "macOS blocked automatic copy into Word's sandbox folder."
  echo "To allow it:"
  echo "  1. Open System Settings -> Privacy & Security -> Full Disk Access (or App Management)"
  echo "     and toggle ON Terminal, then re-run this script; OR"
  echo "  2. Simply drag 'manifest.xml' into Word's 'wef' folder (opening both in Finder now)!"
  open -R "$MANIFEST_SRC" || true
  open "$HOME/Library/Containers/com.microsoft.Word/Data/Documents" || true
  exit 1
fi

# 3. Enable Web Inspector inside Word Taskpane for easy debugging
defaults write com.microsoft.Word OfficeWebAddinDeveloperExtras -bool true || true

echo ""
echo "Done! Next steps:"
echo "  1. Open LexCite.app (or run 'npm start' in $ROOT_DIR)"
echo "  2. Open Microsoft Word -> Home tab -> Add-ins -> Developer Add-ins -> LexCite AGLC4"
echo "  3. To uninstall later, run: bash \"$ROOT_DIR/scripts/uninstall-word-mac.sh\""
