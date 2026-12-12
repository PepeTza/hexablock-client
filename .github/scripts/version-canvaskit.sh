#!/usr/bin/env bash
set -euo pipefail

# Keep Expo's development URL stable. Publish production builds under assets/
# so the existing immutable cache policy only applies to content-hashed URLs.
cd "${1:-dist}"
hash=$(sha256sum canvaskit.wasm | cut -c1-16)
target="assets/canvaskit.$hash.wasm"
grep -qF 'href="/canvaskit.wasm"' index.html
mv canvaskit.wasm "$target"
sed -i "s|href=\"/canvaskit\.wasm\"|href=\"/$target\"|" index.html
grep -qF "href=\"/$target\"" index.html
