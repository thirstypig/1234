#!/usr/bin/env bash
# Proves a branch leaves the live site unchanged: builds the production copy (SITE_MODE=production assemble,
# draft guard included) from the base ref (default origin/main, fetched first) in a clean temporary clone with its
# own `npm ci`, and from the current working tree in place, then compares the two dist/ folders byte for byte.
#   bash scripts/prod-diff.sh [base-ref]
# Prints IDENTICAL and exits 0, or lists the differing files and exits 1. The working tree's dist/ is left holding
# the current branch's production build. Not a git worktree: worktrees share or symlink node_modules, which has
# produced false results before; the clone gets its own install.
set -euo pipefail
BASE="${1:-origin/main}"
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

if [[ "$BASE" == origin/* ]]; then git fetch --quiet origin "${BASE#origin/}"; fi
SHA="$(git rev-parse --verify "$BASE^{commit}")"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/prod-diff.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

echo "prod-diff: building $BASE ($(git rev-parse --short "$SHA")) in a clean clone…"
git clone --quiet --no-checkout "$(git rev-parse --path-format=absolute --git-common-dir)" "$TMP/base"
git -C "$TMP/base" checkout --quiet --detach "$SHA"
(cd "$TMP/base" && npm ci --no-audit --no-fund --loglevel=error >/dev/null && SITE_MODE=production bash scripts/assemble.sh >"$TMP/base.log" 2>&1) \
  || { echo "prod-diff: the $BASE build failed:" >&2; tail -30 "$TMP/base.log" >&2; exit 2; }

echo "prod-diff: building the current working tree ($(git rev-parse --abbrev-ref HEAD))…"
SITE_MODE=production bash scripts/assemble.sh >"$TMP/branch.log" 2>&1 \
  || { echo "prod-diff: the current build failed:" >&2; tail -30 "$TMP/branch.log" >&2; exit 2; }

if diff -rq "$TMP/base/dist" dist >"$TMP/diff.txt"; then
  echo "IDENTICAL: the production dist/ matches $BASE ($(find dist -type f | wc -l | tr -d ' ') files)"
else
  echo "DIFFERENT: the production dist/ differs from $BASE:"
  sed -e "s#$TMP/base/dist#$BASE#g" "$TMP/diff.txt"
  exit 1
fi
