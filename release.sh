#!/bin/sh
# release.sh – puts the game live: copies master to the gh-pages branch
# (GitHub Pages shows that branch) and makes a GitHub release v1, v2, v3...
# Use: sh release.sh "Optional title"
set -e
prev=$(git tag --list 'v[0-9]*' --sort=-v:refname | head -n1)
if [ -n "$prev" ]; then tag="v$(( ${prev#v} + 1 ))"; range="$prev..HEAD"; else tag="v1"; range="HEAD"; fi
git push origin master
git tag "$tag"
git push origin "$tag"
# the site: the same files, with a new offline-cache name so tablets load the new version
tmp=$(mktemp -d)
git archive HEAD | tar -x -C "$tmp"
sed -i -E "s/const CACHE = '[^']*';/const CACHE = 'tungpako-release-$tag';/" "$tmp/sw.js"
rm -f "$tmp/release.sh"
git -C "$tmp" init -q -b gh-pages
git -C "$tmp" add -A
git -C "$tmp" -c user.name="$(git config user.name)" -c user.email="$(git config user.email)" commit -q -m "Release $tag"
git -C "$tmp" push -f -q "$(git remote get-url origin)" gh-pages
rm -rf "$tmp"
name="Tung-Pako $tag"; [ -n "$1" ] && name="$name – $1"
git log $range --no-merges --format='- %s (%h)' > "${TMPDIR:-/tmp}/notes.md"
gh release create "$tag" --title "$name" --notes-file "${TMPDIR:-/tmp}/notes.md"
echo "Live soon at https://jussisakari.github.io/tungpako/"
