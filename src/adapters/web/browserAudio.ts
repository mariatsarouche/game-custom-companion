import type { AudioCtx, AudioPort } from './webSoundPlayer';

export interface FetchResponse {
  ok: boolean;
  status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface BrowserAudioDeps {
  AudioContext: (new () => AudioCtx) | undefined;
  fetch: (url: string) => Promise<FetchResponse>;
}

export function createBrowserAudio(deps: BrowserAudioDeps): AudioPort {
  return {
    createContext() {
      const Ctor = deps.AudioContext;
      if (Ctor === undefined) return null;
      const ctx = new Ctor();
      return {
        destination: ctx.destination,
        decodeAudioData: (bytes) => ctx.decodeAudioData(bytes),
        createBufferSource: () => ctx.createBufferSource(),
        resume: () => ctx.resume(),
      };
    },
    async fetchBytes(url) {
      const response = await deps.fetch(url);
      if (!response.ok) throw new Error(`HTTP ${String(response.status)} for ${url}`);
      return response.arrayBuffer();
    },
  };
}
