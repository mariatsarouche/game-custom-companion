import { describe, expect, it, vi } from 'vitest';
import type { Tier } from '../../core/types';
import { createWebSoundPlayer } from './webSoundPlayer';
import type { AudioCtx, AudioPort, Buf, Src } from './webSoundPlayer';

interface FakeSrc extends Src {
  connect: ReturnType<typeof vi.fn<(dest: unknown) => void>>;
  start: ReturnType<typeof vi.fn<() => void>>;
  stop: ReturnType<typeof vi.fn<() => void>>;
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

interface Pending<T> {
  url: string;
  resolve: (value: T) => void;
  reject: (reason: Error) => void;
}

interface FakeOptions {
  holdFetch?: boolean;
  holdDecode?: boolean;
  failDecode?: boolean;
  failFetch?: boolean;
  failDecodeUrls?: string[];
  failFetchFirst?: number;
  failResume?: boolean;
  context?: 'ok' | 'null' | 'throw';
}

function makeFake(options: FakeOptions = {}) {
  const destination = { tag: 'destination' };
  const fetchCalls: string[] = [];
  const sources: FakeSrc[] = [];
  const counts = { contexts: 0, resumes: 0, decodes: 0 };
  const pendingFetch: Pending<ArrayBuffer>[] = [];
  const pendingDecode: Pending<Buf>[] = [];
  const ctx: AudioCtx = {
    destination,
    resume: () => {
      counts.resumes += 1;
      if (options.failResume === true) return Promise.reject(new Error('resume denied'));
      return Promise.resolve();
    },
    decodeAudioData: (bytes) => {
      counts.decodes += 1;
      const tagged = bytes as ArrayBuffer & { url: string };
      if (options.failDecode === true || options.failDecodeUrls?.includes(tagged.url) === true) {
        return Promise.reject(new Error('bad'));
      }
      const buf: Buf = { url: tagged.url };
      if (options.holdDecode !== true) return Promise.resolve(buf);
      return new Promise<Buf>((resolve, reject) => {
        pendingDecode.push({ url: tagged.url, resolve: () => resolve(buf), reject });
      });
    },
    createBufferSource: () => {
      const src: FakeSrc = {
        buffer: null,
        connect: vi.fn<(dest: unknown) => void>(),
        start: vi.fn<() => void>(),
        stop: vi.fn<() => void>(),
        onended: null,
      };
      sources.push(src);
      return src;
    },
  };
  const audio: AudioPort = {
    createContext: () => {
      counts.contexts += 1;
      if (options.context === 'null') return null;
      if (options.context === 'throw') throw new Error('no context');
      return ctx;
    },
    fetchBytes: (url) => {
      fetchCalls.push(url);
      if (options.failFetch === true) return Promise.reject(new Error('offline'));
      if (fetchCalls.length <= (options.failFetchFirst ?? 0)) {
        return Promise.reject(new Error('offline once'));
      }
      const bytes = Object.assign(new ArrayBuffer(1), { url });
      if (options.holdFetch !== true) return Promise.resolve(bytes);
      return new Promise<ArrayBuffer>((resolve, reject) => {
        pendingFetch.push({ url, resolve: () => resolve(bytes), reject });
      });
    },
  };
  return { audio, destination, fetchCalls, sources, counts, pendingFetch, pendingDecode };
}

const urlOf = (tier: Tier): string | null =>
  tier === 1 ? '/s/t1.mp3' : tier === 2 ? '/s/t2.mp3' : null;

function makePlayer(fakeOptions: FakeOptions = {}, map: (tier: Tier) => string | null = urlOf) {
  const fake = makeFake(fakeOptions);
  const soundUrl = vi.fn(map);
  const onWarning = vi.fn();
  const player = createWebSoundPlayer({ audio: fake.audio, soundUrl, onWarning });
  return { fake, soundUrl, onWarning, player };
}

describe('createWebSoundPlayer play', () => {
  it('after unlock playReminder plays the url of the tier', async () => {
    const { fake, soundUrl, player } = makePlayer();
    player.unlock();
    player.playReminder(1);
    await flush();
    expect(fake.fetchCalls).toStrictEqual(['/s/t1.mp3']);
    expect(fake.counts.decodes).toBe(1);
    expect(fake.sources).toHaveLength(1);
    const src = fake.sources[0];
    if (src === undefined) throw new Error('missing source');
    expect(src.buffer).toStrictEqual({ url: '/s/t1.mp3' });
    expect(src.connect).toHaveBeenCalledWith(fake.destination);
    expect(src.start).toHaveBeenCalledTimes(1);
    expect(soundUrl).toHaveBeenCalledWith(1);
  });

  it('a null url plays nothing', async () => {
    const { fake, onWarning, player } = makePlayer();
    player.unlock();
    player.playReminder(0);
    await flush();
    expect(fake.fetchCalls).toStrictEqual([]);
    expect(fake.sources).toHaveLength(0);
    expect(onWarning).not.toHaveBeenCalled();
  });

  it('unlock creates the context once and resumes it', () => {
    const { fake, player } = makePlayer();
    player.unlock();
    player.unlock();
    expect(fake.counts.contexts).toBe(1);
    expect(fake.counts.resumes).toBeGreaterThanOrEqual(1);
  });
});

describe('createWebSoundPlayer cache and unlock', () => {
  it('a second play of the same url reuses the buffer', async () => {
    const { fake, player } = makePlayer();
    player.unlock();
    player.playReminder(1);
    await flush();
    player.playReminder(1);
    await flush();
    player.playReminder(2);
    await flush();
    expect(fake.fetchCalls).toStrictEqual(['/s/t1.mp3', '/s/t2.mp3']);
    expect(fake.counts.decodes).toBe(2);
  });

  it('a play before unlock is a silent no-op', async () => {
    const { fake, onWarning, player } = makePlayer();
    player.playReminder(1);
    await flush();
    expect(fake.counts.contexts).toBe(0);
    expect(fake.fetchCalls).toHaveLength(0);
    expect(fake.sources).toHaveLength(0);
    expect(onWarning).not.toHaveBeenCalled();
  });

  it('two plays of one url before the first decode ends fetch once and decode once', async () => {
    const { fake, player } = makePlayer({ holdDecode: true }, () => '/s/same.mp3');
    player.unlock();
    player.playReminder(1);
    player.playReminder(2);
    await flush();
    for (const p of [...fake.pendingDecode]) p.resolve({});
    await flush();
    expect(fake.fetchCalls).toStrictEqual(['/s/same.mp3']);
    expect(fake.counts.decodes).toBe(1);
  });
});

describe('createWebSoundPlayer one sound at a time', () => {
  const totalStarts = (sources: { start: { mock: { calls: unknown[] } } }[]) =>
    sources.reduce((sum, src) => sum + src.start.mock.calls.length, 0);
  const sourceAt = (sources: FakeSrc[], index: number): FakeSrc => {
    const src = sources[index];
    if (src === undefined) throw new Error('missing source');
    return src;
  };

  it('a new sound stops the previous one still playing', async () => {
    const { fake, player } = makePlayer();
    player.unlock();
    player.playReminder(1);
    await flush();
    player.playReminder(2);
    await flush();
    expect(sourceAt(fake.sources, 0).stop).toHaveBeenCalledTimes(1);
    expect(sourceAt(fake.sources, 1).start).toHaveBeenCalledTimes(1);
  });

  it('a source that already ended is not stopped', async () => {
    const { fake, player } = makePlayer();
    player.unlock();
    player.playReminder(1);
    await flush();
    sourceAt(fake.sources, 0).onended?.();
    player.playReminder(2);
    await flush();
    expect(sourceAt(fake.sources, 0).stop).toHaveBeenCalledTimes(0);
  });

  it('the latest call wins when the older decode ends first', async () => {
    const { fake, player } = makePlayer({ holdDecode: true });
    player.unlock();
    player.playReminder(1);
    player.playReminder(2);
    await flush();
    expect(fake.pendingDecode.map((p) => p.url)).toStrictEqual(['/s/t1.mp3', '/s/t2.mp3']);
    fake.pendingDecode[0]?.resolve({});
    await flush();
    fake.pendingDecode[1]?.resolve({});
    await flush();
    expect(totalStarts(fake.sources)).toBe(1);
    expect(sourceAt(fake.sources, 0).buffer).toStrictEqual({ url: '/s/t2.mp3' });
  });

  it('the older decode ending after the newer one does not start', async () => {
    const { fake, player } = makePlayer({ holdDecode: true });
    player.unlock();
    player.playReminder(1);
    player.playReminder(2);
    await flush();
    fake.pendingDecode[1]?.resolve({});
    await flush();
    fake.pendingDecode[0]?.resolve({});
    await flush();
    expect(totalStarts(fake.sources)).toBe(1);
    expect(sourceAt(fake.sources, 0).buffer).toStrictEqual({ url: '/s/t2.mp3' });
  });
});

describe('createWebSoundPlayer failures', () => {
  const startsOf = (sources: FakeSrc[]) =>
    sources.reduce((sum, src) => sum + src.start.mock.calls.length, 0);

  it('a decode failure warns once and nothing starts', async () => {
    const { fake, onWarning, player } = makePlayer({ failDecode: true });
    player.unlock();
    player.playReminder(1);
    await flush();
    expect(onWarning).toHaveBeenCalledTimes(1);
    const warning: unknown = onWarning.mock.calls[0]?.[0];
    expect(warning).toMatchObject({ type: 'Warning', code: 'SOUND_FAILED' });
    const message = (warning as { message: unknown }).message;
    expect(typeof message === 'string' && message.length > 0).toBe(true);
    expect(startsOf(fake.sources)).toBe(0);
  });

  it('a fetch failure warns', async () => {
    const { fake, onWarning, player } = makePlayer({ failFetch: true });
    player.unlock();
    player.playReminder(1);
    await flush();
    expect(onWarning).toHaveBeenCalledTimes(1);
    const warning: unknown = onWarning.mock.calls[0]?.[0];
    expect(warning).toMatchObject({ type: 'Warning', code: 'SOUND_FAILED' });
    const message = (warning as { message: unknown }).message;
    expect(typeof message === 'string' && message.length > 0).toBe(true);
    expect(startsOf(fake.sources)).toBe(0);
  });

  it('no context warns on play after unlock', async () => {
    for (const context of ['null', 'throw'] as const) {
      const { fake, onWarning, player } = makePlayer({ context });
      player.unlock();
      player.playReminder(1);
      await flush();
      expect(onWarning).toHaveBeenCalledTimes(1);
      const warning: unknown = onWarning.mock.calls[0]?.[0];
      expect(warning).toMatchObject({ type: 'Warning', code: 'SOUND_FAILED' });
      expect(fake.sources).toHaveLength(0);
    }
  });

  it('no promise rejection escapes', async () => {
    const proc = (
      globalThis as unknown as {
        process: {
          on(event: 'unhandledRejection', fn: (reason: unknown) => void): void;
          off(event: 'unhandledRejection', fn: (reason: unknown) => void): void;
        };
      }
    ).process;
    const events: unknown[] = [];
    const listener = (reason: unknown) => {
      events.push(reason);
    };
    proc.on('unhandledRejection', listener);
    try {
      for (const options of [{ failDecode: true }, { failFetch: true }, { context: 'throw' as const }]) {
        const { player } = makePlayer(options);
        player.unlock();
        player.playReminder(1);
        await flush();
      }
      await flush();
    } finally {
      proc.off('unhandledRejection', listener);
    }
    expect(events).toHaveLength(0);
  });
});

describe('createWebSoundPlayer after a failure', () => {
  const startsOf = (sources: FakeSrc[]) =>
    sources.reduce((sum, src) => sum + src.start.mock.calls.length, 0);

  it('a second failure gives no second warning', async () => {
    const { onWarning, player } = makePlayer({ failDecode: true });
    player.unlock();
    player.playReminder(1);
    await flush();
    player.playReminder(2);
    await flush();
    expect(onWarning).toHaveBeenCalledTimes(1);
  });

  it('a later play is attempted after a failure', async () => {
    const { fake, player } = makePlayer({ failDecodeUrls: ['/s/t1.mp3'] });
    player.unlock();
    player.playReminder(1);
    await flush();
    player.playReminder(2);
    await flush();
    expect(startsOf(fake.sources)).toBe(1);
    expect(fake.sources[0]?.buffer).toStrictEqual({ url: '/s/t2.mp3' });
  });

  it('a failed fetch is not cached', async () => {
    const { fake, player } = makePlayer({ failFetchFirst: 1 });
    player.unlock();
    player.playReminder(1);
    await flush();
    player.playReminder(1);
    await flush();
    expect(fake.fetchCalls).toStrictEqual(['/s/t1.mp3', '/s/t1.mp3']);
    expect(startsOf(fake.sources)).toBe(1);
  });
});

describe('createWebSoundPlayer resume failure', () => {
  type RejectionHost = {
    process: {
      on(event: 'unhandledRejection', fn: (reason: unknown) => void): void;
      off(event: 'unhandledRejection', fn: (reason: unknown) => void): void;
    };
  };

  it('a rejected resume gives one SOUND_FAILED warning and no unhandled rejection', async () => {
    const proc = (globalThis as unknown as RejectionHost).process;
    const events: unknown[] = [];
    const listener = (reason: unknown) => {
      events.push(reason);
    };
    proc.on('unhandledRejection', listener);
    const { fake, onWarning, player } = makePlayer({ failResume: true });
    try {
      player.unlock();
      await flush();
      await flush();
    } finally {
      proc.off('unhandledRejection', listener);
    }
    expect(fake.counts.resumes).toBe(1);
    expect(onWarning).toHaveBeenCalledTimes(1);
    expect(onWarning.mock.calls[0]?.[0]).toMatchObject({ type: 'Warning', code: 'SOUND_FAILED' });
    expect(events).toHaveLength(0);
  });

  it('a rejected resume followed by a decode failure gives 1 warning in total', async () => {
    const { onWarning, player } = makePlayer({ failResume: true, failDecode: true });
    player.unlock();
    await flush();
    player.playReminder(1);
    await flush();
    expect(onWarning).toHaveBeenCalledTimes(1);
  });
});
