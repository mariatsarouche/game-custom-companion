#!/usr/bin/env bash
# Builds the web app and prints the content hash of dist/. Compare with 00-rules-and-baseline.md.
set -e
cd "$(dirname "$0")/../.."
npm run build:web --silent >/dev/null 2>&1
(cd dist && find . -type f | sort | xargs sha256sum | sha256sum)
