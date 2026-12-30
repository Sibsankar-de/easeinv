#!/usr/bin/env bash
set -euo pipefail

cd repository
timeout 600 npm ci --no-audit --no-fund
