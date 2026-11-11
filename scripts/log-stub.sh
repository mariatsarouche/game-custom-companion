#!/usr/bin/env bash
echo "### $(date +%F) [Kiro IDE + Kiro Web] — <title>"
echo "Commits:"; git log --since=midnight --pretty='- %h %s'
echo "Tests: $(npx vitest run --reporter=dot 2>&1 | grep -E '^ +Tests ')"
echo "Credits: start ___ end ___ | Hours: ___"
echo "Decisions I made:"
echo "What went wrong:"
