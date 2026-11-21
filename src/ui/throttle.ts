import type { Scheduler } from '../ports/Scheduler';

export function createThrottle<A>(
  fn: (arg: A) => void,
  ms: number,
  scheduler: Scheduler,
): { call(arg: A): void; flush(): void } {
  let timer: unknown = null;
  let hasPending = false;
  let pending: A | undefined;

  function open(): void {
    timer = scheduler.setTimeout(onFire, ms);
  }

  function onFire(): void {
    if (hasPending) {
      const a = pending as A;
      hasPending = false;
      pending = undefined;
      fn(a);
      open();
    } else {
      timer = null;
    }
  }

  return {
    call(arg) {
      if (timer === null) {
        fn(arg);
        open();
      } else {
        pending = arg;
        hasPending = true;
      }
    },
    flush() {
      if (!hasPending) return;
      scheduler.clearTimeout(timer);
      timer = null;
      const a = pending as A;
      hasPending = false;
      pending = undefined;
      fn(a);
    },
  };
}
