import { describe, expect, it, vi } from 'vitest';
import { createBrowserAudio } from './browserAudio';
import type { FetchResponse } from './browserAudio';
import type { AudioCtx, Buf, Src } from './webSoundPlayer';

const DESTINATION = { tag: 'D' };

class FakeContext implements AudioCtx {
  destination = DESTINATION;
  decodeAudioData(): Promise<Buf> {
    return Promise.resolve({ id: 7 });
  }
  createBufferSource(): Src {
    return { buffer: null, connect: () => undefined, start: () => undefined, stop: () => undefined, onended: null };
  }
  resume(): Promise<void> {
    return Promise.resolve();
  }
}

const noFetch = (): Promise<FetchResponse> => Promise.reject(new Error('unused'));

describe('createBrowserAudio', () => {
  it('createContext wraps the injected AudioContext', async () => {
    const ctx = createBrowserAudio({ AudioContext: FakeContext, fetch: noFetch }).createContext();
    if (ctx === null) throw new Error('missing context');
    expect(ctx.destination).toBe(DESTINATION);
    await expect(ctx.decodeAudioData(new ArrayBuffer(1))).resolves.toStrictEqual({ id: 7 });
  });

  it('fetchBytes returns the bytes and rejects on a bad status', async () => {
    const good = vi.fn((): Promise<FetchResponse> =>
      Promise.resolve({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(new ArrayBuffer(3)) }),
    );
    const bytes = await createBrowserAudio({ AudioContext: FakeContext, fetch: good }).fetchBytes('/x.mp3');
    expect(bytes.byteLength).toBe(3);
    expect(good).toHaveBeenCalledWith('/x.mp3');
    const bad = (): Promise<FetchResponse> =>
      Promise.resolve({ ok: false, status: 404, arrayBuffer: () => Promise.resolve(new ArrayBuffer(3)) });
    await expect(
      createBrowserAudio({ AudioContext: FakeContext, fetch: bad }).fetchBytes('/x.mp3'),
    ).rejects.toThrow('404');
  });

  it('no AudioContext constructor gives a null context', () => {
    const audio = createBrowserAudio({ AudioContext: undefined, fetch: noFetch });
    expect(audio.createContext()).toBeNull();
  });
});
