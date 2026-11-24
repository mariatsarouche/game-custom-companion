import { describe, expect, it, vi } from 'vitest';
import { SimulatedClock } from '../../core/clock';
import { createDemoControls } from './demoControls';
import type { KeyValueStore } from './keyValueStore';

const KEYS = { data: 'k-data', backup: 'k-backup', offset: 'k-offset' };

function setup() {
  const log: string[] = [];
  const data = new Map<string, string>([
    ['k-data', 'd'],
    ['k-backup', 'b'],
    ['k-offset', '1'],
    ['sentinel', 's'],
  ]);
  const store: KeyValueStore = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      log.push(`remove ${k}`);
      data.delete(k);
    },
  };
  const watcher = { startGame: vi.fn<(id: string) => void>(), stopGame: vi.fn<(id: string) => void>() };
  const clock = Object.assign(new SimulatedClock(1_000), { hold: () => () => {} });
  const controls = createDemoControls({
    clock,
    watcher,
    store,
    keys: KEYS,
    reload: () => {
      log.push('reload');
    },
  });
  return { controls, clock, watcher, data, log };
}

describe('createDemoControls', () => {
  it('reset removes three keys', () => {
    const { controls, data, log } = setup();
    controls.reset();
    expect([...data.keys()]).toEqual(['sentinel']);
    expect(log.filter((l) => l.startsWith('remove '))).toEqual([
      'remove k-data',
      'remove k-backup',
      'remove k-offset',
    ]);
  });

  it('reload once after removals', () => {
    const { controls, log } = setup();
    controls.reset();
    expect(log).toEqual(['remove k-data', 'remove k-backup', 'remove k-offset', 'reload']);
  });

  it('delegates and exposes clock', () => {
    const { controls, clock, watcher } = setup();
    expect(controls.clock).toBe(clock);
    controls.startGame('g');
    expect(watcher.startGame).toHaveBeenCalledTimes(1);
    expect(watcher.startGame).toHaveBeenCalledWith('g');
    expect(watcher.stopGame).not.toHaveBeenCalled();
    controls.stopGame('g');
    expect(watcher.stopGame).toHaveBeenCalledTimes(1);
    expect(watcher.stopGame).toHaveBeenCalledWith('g');
    expect(watcher.startGame).toHaveBeenCalledTimes(1);
  });
});
