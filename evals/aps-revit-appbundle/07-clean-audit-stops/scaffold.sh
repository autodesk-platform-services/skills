#!/usr/bin/env bash
# Copies the fixture add-in into the eval workspace (the current directory).
set -euo pipefail
cp -R "$(dirname "$0")/../fixtures/CleanWalls2026" .
# Drop local build output (git-ignored, may contain absolute paths from the author machine).
rm -rf "CleanWalls2026/bin" "CleanWalls2026/obj"
