#!/bin/sh
# Bundle the 3D scene (Three.js + our code) into one plain script the pages load.
set -e
cd "$(dirname "$0")"
NODE_PATH="$(pwd)/node_modules" npx esbuild ../src/web3d/scene3d.js --bundle --format=iife --minify --target=es2020 --legal-comments=eof --outfile=../src/web/js/scene3d.js
