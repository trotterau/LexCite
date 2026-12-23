#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
APP_ROOT="$(cd "$(dirname "$0")" && pwd)"

SCRIPT_PATH=""
for candidate in \
  "$APP_ROOT/scripts/install-word-mac.sh" \
  "$APP_ROOT/LexCite.app/Contents/Resources/lexcite/scripts/install-word-mac.sh" \
  "/Applications/LexCite.app/Contents/Resources/lexcite/scripts/install-word-mac.sh"; do
  if [ -f "$candidate" ]; then
    SCRIPT_PATH="$candidate"
    break
  fi
done

if [ -z "$SCRIPT_PATH" ]; then
  echo "Could not locate LexCite installer script. Make sure LexCite.app is in this folder or /Applications."
  read -r -p "Press Return to close..."
  exit 1
fi

clear
echo "=========================================================="
echo "   LexCite AGLC4 — One-Click Microsoft Word Setup (Mac)"
echo "=========================================================="
echo ""
echo "This will:"
echo "  1. Trust the local HTTPS certificate so Word allows the sidebar"
echo "  2. Install LexCite into Microsoft Word's Add-ins folder"
echo ""
bash "$SCRIPT_PATH"
echo ""
if [ -d "$APP_ROOT/LexCite.app" ]; then
  echo "Opening LexCite Studio now..."
  open "$APP_ROOT/LexCite.app"
elif [ -d "/Applications/LexCite.app" ]; then
  echo "Opening LexCite Studio now..."
  open "/Applications/LexCite.app"
fi
echo ""
echo "You can now close this window and open Microsoft Word!"
read -r -p "Press Return to close..."
