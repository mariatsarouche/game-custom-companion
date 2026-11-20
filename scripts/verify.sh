#!/usr/bin/env bash
# Prints raw evidence for a review. Changes nothing, commits nothing.
set -u
export GIT_PAGER=cat
echo "== git status --short =="; git status --short
echo "== git diff --stat =="; git diff --stat
echo "== git diff --cached --stat =="; git diff --cached --stat
echo "== typecheck =="; npm run typecheck --silent; echo "exit=$?"
echo "== lint =="; npm run lint --silent; echo "exit=$?"
echo "== tests =="; npx vitest run --reporter=dot 2>&1 | tail -n 8; echo "exit=${PIPESTATUS[0]}"
echo "== task ticks (${SPEC:-core-engine}) =="; grep -nE '^\s*- \[[ x-]\]' ".kiro/specs/${SPEC:-core-engine}/tasks.md"
echo "== last commits =="; git log --oneline -5
