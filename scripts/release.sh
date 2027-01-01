#!/bin/sh
# Readies a release: validates SemVer, sets theme.json's version and updatedAt
# (Sine looks at updatedAt to tell whether a mod has changed, so it moves with
# every release), promotes CHANGELOG.md's [Unreleased] section (and re-inserts a
# fresh empty one), rebuilds, and runs tests.
#   scripts/release.sh 3.1.2
set -eu
cd "$(dirname "$0")/.."

version="${1:?usage: scripts/release.sh X.Y.Z}"
case "$version" in
  ''|*[!0-9.]*)
    echo "Invalid version '$version': expected X.Y.Z" >&2
    exit 1
    ;;
esac
printf '%s\n' "$version" | grep -Eq '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$' || {
  echo "Invalid version '$version': expected X.Y.Z" >&2
  exit 1
}

grep -q '^## \[Unreleased\]' CHANGELOG.md || {
  echo "CHANGELOG.md has no [Unreleased] section" >&2
  exit 1
}

unreleased_body="$(awk '
  /^## \[Unreleased\]/ { f = 1; next }
  /^## / { f = 0 }
  f && /[^[:space:]]/ { print }
' CHANGELOG.md)"
[ -n "$unreleased_body" ] || {
  echo "CHANGELOG.md's [Unreleased] section is empty" >&2
  exit 1
}

now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
today="$(date -u +%Y-%m-%d)"

tmp_theme="$(mktemp)"
tmp_changelog="$(mktemp)"
trap 'rm -f "$tmp_theme" "$tmp_changelog"' EXIT

awk -v v="$version" -v ts="$now" '
  {
    sub(/"version": "[^"]*"/, "\"version\": \"" v "\"")
    sub(/"updatedAt": "[^"]*"/, "\"updatedAt\": \"" ts "\"")
    print
  }
' theme.json > "$tmp_theme"
mv "$tmp_theme" theme.json

awk -v v="$version" -v d="$today" '
  /^## \[Unreleased\]/ && !done {
    print "## [Unreleased]"
    print ""
    print "## [" v "] — " d
    done = 1
    next
  }
  { print }
' CHANGELOG.md > "$tmp_changelog"
mv "$tmp_changelog" CHANGELOG.md

scripts/build.sh
node --test tests/tab-sleeper-safety.test.cjs
echo "Lume $version, updated $now"
