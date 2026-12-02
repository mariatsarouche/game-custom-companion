import { describe, expect, it } from 'vitest';
import { createLogStore } from '../../ui/logStore';
import { forwardWarnings } from './consoleWarnings';

const warning = (code: string, message = 'm') => ({ type: 'Warning' as const, code, message });

describe('forwardWarnings', () => {
  it('writes the warnings already in the log, then each new one, once each', () => {
    const log = createLogStore();
    log.append(warning('STORAGE_FALLBACK', 'storage unavailable'));
    const out: string[] = [];
    forwardWarnings(log, (m) => out.push(m));
    expect(out).toEqual(['[Costume Companion] STORAGE_FALLBACK: storage unavailable']);
    log.append(warning('SOUND_FAILED', 'Sound failed: HTTP 404'));
    expect(out).toEqual([
      '[Costume Companion] STORAGE_FALLBACK: storage unavailable',
      '[Costume Companion] SOUND_FAILED: Sound failed: HTTP 404',
    ]);
  });

  it('ignores entries that are not warnings', () => {
    const log = createLogStore();
    const out: string[] = [];
    forwardWarnings(log, (m) => out.push(m));
    log.append({ type: 'ReminderIssued', reminderId: 'r', tier: 1, at: 0 });
    log.append({ type: 'TierChanged', from: 0, to: 1, at: 0 });
    expect(out).toEqual([]);
  });

  it('does not repeat a warning when other entries arrive later', () => {
    const log = createLogStore();
    const out: string[] = [];
    forwardWarnings(log, (m) => out.push(m));
    log.append(warning('A'));
    log.append({ type: 'TierChanged', from: 0, to: 1, at: 0 });
    log.append(warning('B'));
    expect(out).toEqual(['[Costume Companion] A: m', '[Costume Companion] B: m']);
  });

  it('two identical warnings are two lines', () => {
    const log = createLogStore();
    const out: string[] = [];
    forwardWarnings(log, (m) => out.push(m));
    log.append(warning('SOUND_FAILED', 'x'));
    log.append(warning('SOUND_FAILED', 'x'));
    expect(out.length).toBe(2);
  });

  it('stops after unsubscribe', () => {
    const log = createLogStore();
    const out: string[] = [];
    const stop = forwardWarnings(log, (m) => out.push(m));
    stop();
    log.append(warning('A'));
    expect(out).toEqual([]);
  });
});
