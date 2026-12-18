#!/bin/sh
# Publish a branch as a test preview at https://szabobarnaki.github.io/wwit/preview/<branch>/
# (same origin as the live app, so uploads work). The live app at the site root is not touched.
# Usage, from a clone on main:  sh tools/publish_preview.sh <branch>   then commit preview/<branch> and push main + web-app.
set -e
b="$1"; [ -n "$b" ] || { echo "usage: $0 <branch>"; exit 1; }
git fetch --depth=1 origin "$b"
rm -rf "preview/$b"; mkdir -p "preview/$b"
git archive FETCH_HEAD index.html css js vendor | tar -x -C "preview/$b"
git rev-parse --short FETCH_HEAD > "preview/$b/COMMIT"
echo "preview/$b <- $(cat preview/$b/COMMIT)"
