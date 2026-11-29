#!/usr/bin/env bash
set -e
APP_PATH="${1:-}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
OUT_DIR="$REPO_ROOT/web/gamedata"

if [[ -z "$APP_PATH" ]]; then
  echo "Usage: ./tools/build.sh /path/to/Payload/Piffle.app"
  exit 1
fi

VENV="$SCRIPT_DIR/.venv"
echo "==> Setting up Python venv..."
python3 -m venv "$VENV"
"$VENV/bin/pip" install --quiet --upgrade pip
"$VENV/bin/pip" install --quiet unitypy pillow

echo "==> Extracting assets from: $APP_PATH"
"$VENV/bin/python3" "$SCRIPT_DIR/extract.py" "$APP_PATH" "$OUT_DIR"

echo "==> Done! Assets in $OUT_DIR"
