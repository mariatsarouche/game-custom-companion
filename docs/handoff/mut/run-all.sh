#!/usr/bin/env bash
# Runs every mutation spec of the desktop-electron loop, in a throw-away COPY of the repository.
# The real working tree is never edited (see in-copy.sh, which also proves it with a fingerprint).
#   bash docs/handoff/mut/run-all.sh            # all specs
#   bash docs/handoff/mut/run-all.sh validate   # only specs whose file name contains "validate"
# Output goes to stdout. The runner restores each mutated file in the copy and compares it with cmp.
# Expected survivors are listed in docs/handoff/mut/README.md (equivalent mutants).
set -u
# Found from this script's own location, so it works from any folder (and inside the copy, which has no .git).
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 2
ROOT="$(cd "$HERE/../../.." && pwd)" || exit 2

if [ "${MUT_IN_COPY:-}" != "1" ]; then
  # Re-run this script inside a copy.
  exec env MUT_IN_COPY=1 bash "$HERE/in-copy.sh" bash docs/handoff/mut/run-all.sh "$@"
fi
cd "$ROOT" || exit 2

RUN="node docs/handoff/mut/mutate.cjs"
S=docs/handoff/mut/specs
only="${1:-}"

failed=0
run() { # file, vitest filter, spec name
  if [ -n "$only" ] && [[ "$3" != *"$only"* ]]; then return; fi
  echo "=== $1  <-  $3 (tests: $2)"
  $RUN "$1" "$2" "$S/$3" || failed=$?   # exit 3: baseline fails; 4: refused; 1: restore check failed
}

run desktop/lib/parseProcesses.cjs desktop/lib/parseProcesses.test.mjs parseProcesses.json
run desktop/lib/validate.cjs       desktop/lib/validate.test.mjs       validate.json
run src/adapters/desktop/presence.ts src/adapters/desktop/presence.test.ts presence.json
run src/adapters/desktop/desktopProcessWatcher.ts src/adapters/desktop/desktopProcessWatcher.test.ts desktopProcessWatcher.json
run src/adapters/desktop/osNotifier.ts src/adapters/desktop/osNotifier.test.ts osNotifier.json
run src/app/buildDesktopApp.ts src/app/buildDesktopApp.test.ts buildDesktopApp.json
run src/app/main.desktop.tsx src/app/buildDesktopApp.test.ts mainDesktopEntry.json
run src/adapters/desktop/zodJitless.ts src/adapters/desktop/zodJitless.test.ts zodJitless.json
run src/adapters/desktop/consoleWarnings.ts src/adapters/desktop/consoleWarnings.test.ts consoleWarnings.json
run desktop/lib/source.cjs         desktop/lib/source.test.mjs         source.json
run desktop/lib/appPath.cjs        desktop/lib                         appPath.json
run desktop/preload.cjs            desktop/lib/preload.test.mjs        preload.json
run desktop/main.cjs               desktop/lib/window.config.test.mjs  main-config.json
run desktop/main.cjs               desktop/lib                         main-behaviour.json
run index.desktop.html             desktop/lib                         csp.json
run desktop/package.json           desktop/lib/window.config.test.mjs  package-scripts.json
run desktop/package.json           desktop/lib/package.config.test.mjs package-build.json
exit $failed
