#!/usr/bin/env bash
set -euo pipefail

cat > repository.zip
unzip -q repository.zip -d repository
rm repository.zip
