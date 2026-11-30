#!/usr/bin/env bash
# Prints raw evidence for a review. Changes nothing, commits nothing.
set -u
export GIT_PAGER=cat
echo "== git status --short =="; git status --short
echo "== git diff --stat =="; git diff --stat
echo "== git diff --cached --stat =="; git diff --cached --stat
echo "== typecheck =="; npm run typecheck --silent; echo "exit=$?"
echo "== lint =="; npm run lint --silent; echo "exit=$?"
echo "== tests =="
test_out=$(npx vitest run --reporter=dot 2>&1); test_code=$?
if [ "$test_code" -ne 0 ]; then
  echo "== failing tests (names and errors, first 200 lines) =="
  printf '%s\n' "$test_out" | awk '/ FAIL /{p=1} /Test Files/{p=0} p' | head -n 200
  echo "== end failing tests =="
fi
printf '%s\n' "$test_out" | tail -n 8; echo "exit=$test_code"
echo "== task ticks (${SPEC:-core-engine}) =="; grep -nE '^\s*- \[[ x-]\]' ".kiro/specs/${SPEC:-core-engine}/tasks.md"
echo "== last commits =="; git log --oneline -5
