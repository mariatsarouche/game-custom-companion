#!/usr/bin/env bash
# Runs a command inside a throw-away COPY of the repository, so that nothing in the real working tree is edited.
#   bash docs/handoff/mut/in-copy.sh <command> [args...]
# Example (one spec by hand):
#   bash docs/handoff/mut/in-copy.sh node docs/handoff/mut/mutate.cjs desktop/lib/validate.cjs desktop/lib/validate.test.mjs docs/handoff/mut/specs/validate.json
#
# The copy holds the files git knows about plus the untracked files that are not ignored (so uncommitted work is
# tested too), without .git. node_modules is linked from the real repository. The copy lives in a new folder under
# the OS temp directory and is removed at the end. Before and after, the script prints a fingerprint of the real
# working tree (git status and a hash of git diff) and fails if it changed.
set -u
if [ "$#" -eq 0 ]; then
  echo "usage: bash docs/handoff/mut/in-copy.sh <command> [args...]" >&2
  exit 2
fi
REAL="$(git rev-parse --show-toplevel)" || exit 2
cd "$REAL" || exit 2

fingerprint() {
  { git status --short; git diff; git diff --cached; } | sha256sum | cut -d' ' -f1
}

before="$(fingerprint)"
COPY="$(mktemp -d "${TMPDIR:-/tmp}/mut-copy.XXXXXX")" || exit 2
trap 'rm -rf "$COPY"' EXIT

# Tracked files plus untracked, not ignored files. Deleted-but-tracked files are skipped.
git ls-files -z --cached --others --exclude-standard | while IFS= read -r -d '' f; do
  [ -e "$f" ] && printf '%s\0' "$f"
done | tar --null -T - -cf - | tar -xf - -C "$COPY"

ln -s "$REAL/node_modules" "$COPY/node_modules"
if [ -d "$REAL/desktop/node_modules" ]; then ln -s "$REAL/desktop/node_modules" "$COPY/desktop/node_modules"; fi

echo "copy: $COPY (no .git; the real tree is $REAL)"
( cd "$COPY" && "$@" )
status=$?

after="$(fingerprint)"
if [ "$before" = "$after" ]; then
  echo "real working tree unchanged (fingerprint $before)"
else
  echo "REAL WORKING TREE CHANGED (before $before, after $after)" >&2
  status=1
fi
exit $status
