#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
APP_ROOT="$(cd "$(dirname "$0")" && pwd)"

SCRIPT_PATH=""
for candidate in \
  "$APP_ROOT/scripts/uninstall-word-mac.sh" \
  "$APP_ROOT/LexCite.app/Contents/Resources/lexcite/scripts/uninstall-word-mac.sh" \
  "/Applications/LexCite.app/Contents/Resources/lexcite/scripts/uninstall-word-mac.sh"; do
  if [ -f "$candidate" ]; then
    SCRIPT_PATH="$candidate"
    break
  fi
done

if [ -z "$SCRIPT_PATH" ]; then
  echo "Could not locate LexCite uninstaller script. Make sure LexCite.app is in this folder or /Applications."
  read -r -p "Press Return to close..."
  exit 1
fi

clear
echo "=========================================================="
echo "   LexCite AGLC4 — Uninstall Microsoft Word Add-in (Mac)"
echo "=========================================================="
echo ""
echo "This will:"
echo "  1. Remove LexCite from Microsoft Word's Add-ins folder"
echo "  2. Clear Microsoft Word's add-in cache"
echo "  3. Remove LexCite's local self-signed certificate (keeps your library database safe)"
echo ""
bash "$SCRIPT_PATH"
echo ""
read -r -p "Press Return to close..."
