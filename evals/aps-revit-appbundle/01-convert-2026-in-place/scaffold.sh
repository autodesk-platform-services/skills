#!/usr/bin/env bash
# Copies the fixture add-in into the eval workspace (the current directory).
set -euo pipefail
cp -R "$(dirname "$0")/../fixtures/WallStats2026" .
# Drop local build output (git-ignored, may contain absolute paths from the author machine).
rm -rf "WallStats2026/bin" "WallStats2026/obj"
