/**
 * The animation frame driver. It owns no clock: the timestamp of each frame comes from the frame
 * source (the rAF timestamp in the browser). It pauses while the page is hidden and resumes with a
 * zero-length first frame, so a pause never turns into one long step.
 */
export interface FrameSource {
  request(callback: (timestampMs: number) => void): unknown;
  cancel(handle: unknown): void;
}

export interface VisibilitySource {
  hidden(): boolean;
  /** Subscribes to changes. Returns the unsubscribe function. */
  onChange(listener: () => void): () => void;
}

export interface FrameLoopOptions {
  frames: FrameSource;
  visibility: VisibilitySource;
  /** Called once per frame with the milliseconds since the previous frame. 0 on the first frame after a start or a resume. */
  onFrame(dtMs: number): void;
}

export interface FrameLoop {
  start(): void;
  stop(): void;
  isRunning(): boolean;
}

export function createFrameLoop({ frames, visibility, onFrame }: FrameLoopOptions): FrameLoop {
  let running = false;
  let handle: unknown = null;
  let pending = false;
  let last: number | null = null;
  let unsubscribe: (() => void) | null = null;

  function request(): void {
    pending = true;
    handle = frames.request(tick);
  }

  function cancelPending(): void {
    if (pending) frames.cancel(handle);
    pending = false;
    handle = null;
  }

  function tick(timestampMs: number): void {
    pending = false;
    handle = null;
    if (!running || visibility.hidden()) return;
    const dt = last === null ? 0 : Math.max(0, timestampMs - last);
    last = timestampMs;
    try {
      onFrame(dt);
    } catch (error) {
      stop();
      throw error;
    }
    if (running && !pending) request();
  }

  function onVisibility(): void {
    if (!running) return;
    if (visibility.hidden()) {
      cancelPending();
    } else if (!pending) {
      last = null;
      request();
    }
  }

  function start(): void {
    if (running) return;
    running = true;
    last = null;
    unsubscribe = visibility.onChange(onVisibility);
    if (!visibility.hidden()) request();
  }

  function stop(): void {
    running = false;
    cancelPending();
    last = null;
    if (unsubscribe !== null) {
      unsubscribe();
      unsubscribe = null;
    }
  }

  return { start, stop, isRunning: () => running };
}
