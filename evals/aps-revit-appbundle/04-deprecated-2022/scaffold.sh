#!/usr/bin/env bash
# Copies the fixture add-in into the eval workspace (the current directory).
set -euo pipefail
cp -R "$(dirname "$0")/../fixtures/LegacyTags2022" .
# Drop local build output (git-ignored, may contain absolute paths from the author machine).
rm -rf "LegacyTags2022/bin" "LegacyTags2022/obj"
