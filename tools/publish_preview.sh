#!/bin/sh
# Publish a branch as a test preview at https://szabobarnaki.github.io/wwit/preview/<branch>/
# (same origin as the live app, so uploads work). The live app at the site root is not touched.
# Usage, from a clone on main:  sh tools/publish_preview.sh <branch>   then commit preview/<branch> and push main + web-app.
# 0.1.56: also copies qr.html (session QR generator) when the branch has it.
set -e
b="$1"; [ -n "$b" ] || { echo "usage: $0 <branch>"; exit 1; }
git fetch origin "$b"   # no --depth: it made the clone shallow and the next push look non-fast-forward
rm -rf "preview/$b"; mkdir -p "preview/$b"
paths="index.html css js vendor"
git cat-file -e FETCH_HEAD:qr.html 2>/dev/null && paths="$paths qr.html"
git archive FETCH_HEAD $paths | tar -x -C "preview/$b"
git rev-parse --short FETCH_HEAD > "preview/$b/COMMIT"
echo "preview/$b <- $(cat preview/$b/COMMIT)"
