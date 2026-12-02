#!/usr/bin/env bash
# Copies the fixture add-in into the eval workspace (the current directory).
set -euo pipefail
cp -R "$(dirname "$0")/../fixtures/SheetTools2026" .
# Drop local build output (git-ignored, may contain absolute paths from the author machine).
rm -rf "SheetTools2026/bin" "SheetTools2026/obj"
