#!/usr/bin/env bash
# Copies the fixture add-in into the eval workspace (the current directory).
set -euo pipefail
cp -R "$(dirname "$0")/../fixtures/RoomRenamer2024" .
