- Task 14.2 found a bug that 680 tests missed: fast-forward closed the open session.
  Cause: demo clock = real time + offset, so real drift pushed the first step over the
  120 s suspend limit. The tests froze real time. Fix: hold real time during an advance.
