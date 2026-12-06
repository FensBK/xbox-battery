#!/bin/sh
# Builds the zip that Decky installs.
set -e
out=$(mktemp -d)
mkdir -p "$out/xbox-battery/dist"
cp plugin.json package.json main.py LICENSE "$out/xbox-battery/"
cp dist/index.js "$out/xbox-battery/dist/"
rm -f xbox-battery.zip
(cd "$out" && zip -qr - xbox-battery) > xbox-battery.zip
rm -rf "$out"
