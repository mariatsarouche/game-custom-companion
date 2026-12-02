import { describe, expect, it } from 'vitest';
import { createFrameLoop } from './frameLoop';
import type { FrameLoop } from './frameLoop';

function fakeFrames() {
  const queue: { id: number; callback: (t: number) => void; cancelled: boolean }[] = [];
  let nextId = 1;
  return {
    source: {
      request(callback: (t: number) => void) {
        const entry = { id: nextId, callback, cancelled: false };
        nextId += 1;
        queue.push(entry);
        return entry.id;
      },
      cancel(handle: unknown) {
        const entry = queue.find((e) => e.id === handle);
        if (entry !== undefined) entry.cancelled = true;
      },
    },
    /** Number of requested frames that are neither run nor cancelled. */
    pending: () => queue.filter((e) => !e.cancelled).length,
    /** Runs the oldest live frame with this timestamp. Returns false when none was pending. */
    flush(t: number): boolean {
      const entry = queue.find((e) => !e.cancelled);
      if (entry === undefined) return false;
      queue.splice(queue.indexOf(entry), 1);
      entry.callback(t);
      return true;
    },
    /** Runs a frame even if it was cancelled, as a browser could if a cancel came too late. */
    flushCancelled(t: number): void {
      const entry = queue.find((e) => e.cancelled);
      if (entry !== undefined) {
        queue.splice(queue.indexOf(entry), 1);
        entry.callback(t);
      }
    },
  };
}

function fakeVisibility(initiallyHidden = false) {
  let hidden = initiallyHidden;
  const listeners = new Set<() => void>();
  return {
    source: {
      hidden: () => hidden,
      onChange(listener: () => void) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
    set(value: boolean) {
      hidden = value;
      for (const l of [...listeners]) l();
    },
    listenerCount: () => listeners.size,
  };
}

function setup(hidden = false, onFrame?: (dt: number) => void) {
  const frames = fakeFrames();
  const visibility = fakeVisibility(hidden);
  const dts: number[] = [];
  const loop: FrameLoop = createFrameLoop({
    frames: frames.source,
    visibility: visibility.source,
    onFrame: (dt) => {
      dts.push(dt);
      onFrame?.(dt);
    },
  });
  return { frames, visibility, dts, loop };
}

describe('createFrameLoop', () => {
  it('the first frame gives dt 0 and later frames give the timestamp difference', () => {
    const { frames, dts, loop } = setup();
    loop.start();
    frames.flush(1000);
    frames.flush(1016);
    frames.flush(1050);
    expect(dts).toEqual([0, 16, 34]);
  });

  it('start while running does not queue a second frame', () => {
    const { frames, loop } = setup();
    loop.start();
    loop.start();
    expect(frames.pending()).toBe(1);
    expect(loop.isRunning()).toBe(true);
  });

  it('stop cancels the pending frame and no callback runs after it', () => {
    const { frames, dts, loop } = setup();
    loop.start();
    frames.flush(10);
    loop.stop();
    expect(frames.pending()).toBe(0);
    frames.flushCancelled(26);
    expect(dts).toEqual([0]);
    expect(loop.isRunning()).toBe(false);
  });

  it('stop removes the visibility listener, and stop twice is harmless', () => {
    const { visibility, loop } = setup();
    loop.start();
    expect(visibility.listenerCount()).toBe(1);
    loop.stop();
    loop.stop();
    expect(visibility.listenerCount()).toBe(0);
  });

  it('hidden cancels the pending frame and no onFrame runs while hidden', () => {
    const { frames, visibility, dts, loop } = setup();
    loop.start();
    frames.flush(0);
    visibility.set(true);
    expect(frames.pending()).toBe(0);
    frames.flushCancelled(16);
    expect(dts).toEqual([0]);
  });

  it('a frame that arrives while hidden does nothing and requests no next frame', () => {
    const { frames, visibility, dts, loop } = setup();
    loop.start();
    visibility.set(true);
    frames.flushCancelled(16);
    expect(dts).toEqual([]);
    expect(frames.pending()).toBe(0);
  });

  it('visible again resumes with dt 0 even after a long pause', () => {
    const { frames, visibility, dts, loop } = setup();
    loop.start();
    frames.flush(0);
    frames.flush(16);
    visibility.set(true);
    visibility.set(false);
    frames.flush(10_016);
    frames.flush(10_032);
    expect(dts).toEqual([0, 16, 0, 16]);
  });

  it('becoming visible twice in a row queues only one frame', () => {
    const { frames, visibility, loop } = setup();
    loop.start();
    visibility.set(true);
    visibility.set(false);
    visibility.set(false);
    expect(frames.pending()).toBe(1);
  });

  it('start while hidden waits for visible, then starts with dt 0', () => {
    const { frames, visibility, dts, loop } = setup(true);
    loop.start();
    expect(frames.pending()).toBe(0);
    expect(loop.isRunning()).toBe(true);
    visibility.set(false);
    frames.flush(500);
    expect(dts).toEqual([0]);
  });

  it('a visibility change after stop does not restart the loop', () => {
    const { frames, visibility, loop } = setup();
    loop.start();
    loop.stop();
    visibility.set(true);
    visibility.set(false);
    expect(frames.pending()).toBe(0);
  });

  it('a restart after stop begins again with dt 0', () => {
    const { frames, dts, loop } = setup();
    loop.start();
    frames.flush(100);
    loop.stop();
    loop.start();
    frames.flush(5000);
    expect(dts).toEqual([0, 0]);
  });

  it('a timestamp that goes backwards gives dt 0, never a negative step', () => {
    const { frames, dts, loop } = setup();
    loop.start();
    frames.flush(100);
    frames.flush(90);
    expect(dts).toEqual([0, 0]);
  });

  it('a throwing onFrame stops the loop, leaves no frame request and rethrows', () => {
    const { frames, visibility, loop } = setup(false, () => {
      throw new Error('boom');
    });
    loop.start();
    expect(() => frames.flush(0)).toThrow('boom');
    expect(frames.pending()).toBe(0);
    expect(loop.isRunning()).toBe(false);
    expect(visibility.listenerCount()).toBe(0);
  });

  it('onFrame may stop the loop: no further frame is requested', () => {
    let loopRef: FrameLoop | null = null;
    const { frames, loop } = setup(false, () => loopRef?.stop());
    loopRef = loop;
    loop.start();
    frames.flush(0);
    expect(frames.pending()).toBe(0);
  });
});
