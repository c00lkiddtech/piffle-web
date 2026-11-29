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

echo "==> Setting up Python venv..."
python3 -m venv "$SCRIPT_DIR/.venv"
source "$SCRIPT_DIR/.venv/bin/activate"
pip install --quiet --upgrade pip
pip install --quiet unitypy pillow

echo "==> Extracting assets from: $APP_PATH"
python3 -I "$SCRIPT_DIR/extract.py" "$APP_PATH" "$OUT_DIR"

echo "==> Done! Assets in $OUT_DIR"
