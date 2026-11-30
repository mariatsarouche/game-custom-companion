- Task 14.2 found a bug that 680 tests missed: fast-forward closed the open session.
  Cause: demo clock = real time + offset, so real drift pushed the first step over the
  120 s suspend limit. The tests froze real time. Fix: hold real time during an advance.

- Three verifier audits ran git checkout or stash despite a written
  rule not to. I added a tool limit. A rule in a doc was not enough.
- The spec 3 review found 3 errors and 11 gaps before any code existed.
- Mutation runs contradicted several plan predictions: a window change
  from 4 to 5 was invisible to the test the plan named.
- The builder missed a late change once. The audit caught it.
- Decision recorded: modifier dir is exactly modifier/<id>, character
  dir may be deeper. The spec was silent.
- A hook runs the src/core tests on every save.
- Another plan prediction a mutation run contradicted: in a batch the older
  sound never plays, so the stop logic is only reachable from the 7c test.

## UI polish defects (13g)
- D-6 (layout). Expected: column 1 holds Room and Companion; column 2 holds Library, Goals
  and the costume card; column 3 holds Notifications and Demo controls; below 900 px the
  order is Room, Companion, Library, Goals, costume card, Notifications, Demo. Actual: the
  costume card sat in column 1 under Companion. Requirement: R1.3, R1.4.
- D-7 (long lists). Expected: the demo event log and the game list scroll inside their own
  boxes (heights from tokens), the log shows the newest event first with tight lines, and
  both boxes are keyboard reachable. Actual: both grew the card without limit, oldest event
  first, with a full gap between events. Requirement: R7.1, R11.1.
