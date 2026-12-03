# Implementation Plan: pack-worlds (slim scope, 2026-12-02)
## Overview
Slim scope plan for pack-worlds, dated 2026-12-02. Tasks run in order on the branch pack-worlds; Task 0 is earlier work done in ghost-ui-and-glass.
## Notes

Builder works on branch pack-worlds. Verify green after each task; one verdict per task in
## Task Dependency Graph
```json
{
  "waves": [
    { "wave": 1, "tasks": ["0"], "dependsOn": [] },
    { "wave": 2, "tasks": ["1"], "dependsOn": ["0"] },
    { "wave": 3, "tasks": ["2"], "dependsOn": ["1"] },
    { "wave": 4, "tasks": ["3"], "dependsOn": ["2"] },
    { "wave": 5, "tasks": ["4"], "dependsOn": ["3"] },
    { "wave": 6, "tasks": ["5"], "dependsOn": ["4"] },
    { "wave": 7, "tasks": ["6"], "dependsOn": ["5"] },
    { "wave": 8, "tasks": ["7"], "dependsOn": ["6"] }
  ]
}
```
## Tasks
docs/handoff-worlds/NN-verdict.md. Cut from the bottom if time runs out.

- [x] 0. Earlier work (R1, R5.1-R5.3, R5.7, R6, R8.2, R8.3), done in ghost-ui-and-glass.
- [x] 1. R2 per-pack rim (loader, resolveTheme, Stage --rim, Wardrobe dot and ring, rim contrast test)
- [x] 2. R3 backdrop (loader, Stage layer, raised scrim, contrast worst case)
- [x] 3. R8.1 Coven backdrop and gold rim
- [x] 4. R7 Prism pack
- [x] 5. R13 Xmas pack
- [x] 6. R14 welcome notes (skip if short on time)
- [x] 7. R15 docs: licence rows, README themes section

Dropped: R4, R7.5. Later: R5.5, R9, R10.

Later additions (2026-12-02): R17 toasts on a pack change, R18 rim strength, R19 costume-change swirl, R20 Wardrobe row, glint and 3px rim. All done.
