import type { Tier } from '../../core/types';
import type { SoundPlayer } from '../../ports/SoundPlayer';

export type Buf = object;

export interface Src {
  buffer: Buf | null;
  connect(dest: unknown): void;
  start(): void;
  stop(): void;
  onended: (() => void) | null;
}

export interface AudioCtx {
  decodeAudioData(bytes: ArrayBuffer): Promise<Buf>;
  createBufferSource(): Src;
  destination: unknown;
  resume(): Promise<void>;
}

export interface AudioPort {
  createContext(): AudioCtx | null;
  fetchBytes(url: string): Promise<ArrayBuffer>;
}

export interface SoundWarning {
  type: 'Warning';
  code: 'SOUND_FAILED';
  message: string;
}

export interface WebSoundPlayerOptions {
  audio: AudioPort;
  soundUrl: (tier: Tier) => string | null;
  onWarning: (w: SoundWarning) => void;
}

export type WebSoundPlayer = SoundPlayer & { unlock(): void };

export function createWebSoundPlayer(opts: WebSoundPlayerOptions): WebSoundPlayer {
  let ctx: AudioCtx | null = null;
  let unlocked = false;

  let warned = false;

  function warn(reason: unknown): void {
    if (warned) return;
    warned = true;
    const detail = reason instanceof Error && reason.message !== '' ? reason.message : 'unknown error';
    opts.onWarning({ type: 'Warning', code: 'SOUND_FAILED', message: `Sound failed: ${detail}` });
  }

  const cache = new Map<string, Promise<Buf>>();

  function load(c: AudioCtx, url: string): Promise<Buf> {
    let loading = cache.get(url);
    if (loading === undefined) {
      loading = opts.audio.fetchBytes(url).then((bytes) => c.decodeAudioData(bytes));
      const started = loading;
      cache.set(url, started);
      started.catch(() => {
        if (cache.get(url) === started) cache.delete(url);
      });
    }
    return loading;
  }

  let latest = 0;
  let current: { source: Src; ended: boolean } | null = null;

  async function play(c: AudioCtx, url: string, id: number): Promise<void> {
    try {
      const buffer = await load(c, url);
      if (id !== latest) return;
      if (current !== null && !current.ended) current.source.stop();
      const source = c.createBufferSource();
      const playing = { source, ended: false };
      source.onended = () => {
        playing.ended = true;
      };
      current = playing;
      source.buffer = buffer;
      source.connect(c.destination);
      source.start();
    } catch (error) {
      warn(error);
    }
  }

  return {
    unlock() {
      unlocked = true;
      if (ctx === null) {
        try {
          ctx = opts.audio.createContext();
        } catch {
          ctx = null;
        }
      }
      if (ctx !== null) {
        ctx.resume().catch((error: unknown) => {
          warn(error);
        });
      }
    },
    playReminder(tier) {
      if (!unlocked) return;
      const url = opts.soundUrl(tier);
      if (url === null) return;
      const c = ctx;
      if (c === null) {
        warn(new Error('no audio context'));
        return;
      }
      latest += 1;
      void play(c, url, latest);
    },
  };
}
