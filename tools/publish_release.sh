#!/bin/sh
# 0.1.57 (D64): freeze the current main as an immutable study release at
#   https://szabobarnaki.github.io/wwit/release/<version>/
# Study data come only from such a folder (docs/regulatory/README.md rule 7). Never edit or delete a release folder.
# Usage, on an up-to-date main whose js/config.js has APP_VERSION = <version>:
#   sh tools/publish_release.sh <version>   then commit, push main + web-app and push the tag (git push origin v<version>).
set -e
v="$1"; [ -n "$v" ] || { echo "usage: $0 <version>"; exit 1; }
grep -q "APP_VERSION = '$v'" js/config.js || { echo "js/config.js is not version $v"; exit 1; }
[ ! -e "release/$v" ] || { echo "release/$v exists: releases are immutable"; exit 1; }
node tools/stamp_build.mjs >/dev/null
git diff --quiet js/build.js || { echo "js/build.js was stale: commit it first"; exit 1; }
mkdir -p "release/$v"
paths="index.html css js vendor"; [ -e qr.html ] && paths="$paths qr.html"
git archive HEAD $paths | tar -x -C "release/$v"
{ echo "version $v"; echo "commit $(git rev-parse HEAD)"; grep -o "'[0-9a-f]*'" js/build.js | tr -d "'" | sed 's/^/build_hash /'; date -u +"frozen %Y-%m-%dT%H:%MZ"; } > "release/$v/RELEASE"
git tag "v$v"
echo "release/$v frozen:"; cat "release/$v/RELEASE"
