import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (event: unknown) => void;

// A fake vscode, built before extension.ts is imported. It records every call the extension makes.
const fake = vi.hoisted(() => {
  const handlers = new Map<string, (event: unknown) => void>();
  const messages: { kind: 'info' | 'warning'; message: string; items: string[] }[] = [];
  const outputLines: string[] = [];
  const statusItems: { priority: number; text: string; backgroundColor?: { id: string } }[] = [];
  const state = {
    settings: {} as Record<string, unknown>,
    messageChoice: undefined as string | undefined,
    rejectMessages: false,
    outputChannelNames: [] as string[],
  };
  return { handlers, messages, outputLines, statusItems, state };
});

vi.mock('vscode', () => {
  const on = (name: string) => (listener: Handler) => {
    fake.handlers.set(name, listener);
    return { dispose: () => fake.handlers.delete(name) };
  };
  return {
    StatusBarAlignment: { Left: 1, Right: 2 },
    ConfigurationTarget: { Global: 1 },
    ThemeColor: class {
      id: string;
      constructor(id: string) {
        this.id = id;
      }
    },
    window: {
      state: { focused: true },
      createStatusBarItem: (_alignment: number, priority: number) => {
        const item = { priority, text: '', show: () => undefined, dispose: () => undefined };
        fake.statusItems.push(item);
        return item;
      },
      createOutputChannel: (name: string) => {
        fake.state.outputChannelNames.push(name);
        return {
          appendLine: (line: string) => void fake.outputLines.push(line),
          dispose: () => undefined,
        };
      },
      showInformationMessage: async (message: string, ...items: string[]) => {
        fake.messages.push({ kind: 'info', message, items });
        if (fake.state.rejectMessages) throw new Error('blocked');
        return fake.state.messageChoice;
      },
      showWarningMessage: async (message: string, ...items: string[]) => {
        fake.messages.push({ kind: 'warning', message, items });
        if (fake.state.rejectMessages) throw new Error('blocked');
        return fake.state.messageChoice;
      },
      showQuickPick: async () => undefined,
      onDidChangeWindowState: on('window'),
      onDidChangeTextEditorSelection: on('selection'),
      onDidChangeTextEditorVisibleRanges: on('ranges'),
      onDidChangeActiveTextEditor: on('editor'),
      onDidChangeActiveTerminal: on('terminal'),
      onDidOpenTerminal: on('openTerminal'),
    },
    workspace: {
      getConfiguration: () => ({
        get: (key: string) => fake.state.settings[key],
        update: async () => undefined,
      }),
      onDidChangeConfiguration: on('config'),
      onDidChangeTextDocument: on('text'),
      onDidSaveTextDocument: on('save'),
    },
    commands: { registerCommand: () => ({ dispose: () => undefined }) },
  };
});

const MIN = 60_000;
const TICK = 15_000;

function makeContext() {
  const store = new Map<string, unknown>();
  return {
    subscriptions: [] as { dispose(): unknown }[],
    globalState: {
      get: <T>(key: string) => store.get(key) as T | undefined,
      update: async (key: string, value: unknown) => void store.set(key, value),
    },
  };
}

/** Types for a minute (activity every 15 s keeps the idle timer fresh), then lets the interval tick. */
async function codeFor(minutes: number): Promise<void> {
  for (let t = 0; t < minutes * MIN; t += TICK) {
    fake.handlers.get('selection')?.({ textEditor: { document: { uri: { scheme: 'file' } } } });
    await vi.advanceTimersByTimeAsync(TICK);
  }
}

describe('activate() with a mocked vscode', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 2, 9, 0, 0) });
    fake.handlers.clear();
    fake.messages.length = 0;
    fake.outputLines.length = 0;
    fake.statusItems.length = 0;
    fake.state.settings = { maxContinuous: 10, dailyLimit: 240, breakLength: 10, idleMinutes: 5 };
    fake.state.messageChoice = undefined;
    fake.state.rejectMessages = false;
    fake.state.outputChannelNames.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function start() {
    const { activate } = await import('./extension');
    const context = makeContext();
    await activate(context as never);
    return context;
  }

  it('shows an information message at tier 1 and a warning message at tier 2', async () => {
    const context = await start();
    await codeFor(8); // 8 of 10 minutes = 80% -> tier 1 (threshold 75%)
    expect(fake.messages.map((m) => m.kind)).toEqual(['info']);
    expect(fake.messages[0].message.startsWith('Costume Companion: ')).toBe(true);
    expect(fake.messages[0].items).toEqual(['Got it']);
    expect(fake.messages[0].message).not.toContain('coding');
    await codeFor(3); // past 10 minutes -> tier 2
    expect(fake.messages.map((m) => m.kind)).toEqual(['info', 'warning']);
    // The status bar reached the error background in the same run.
    expect(fake.statusItems).toHaveLength(1);
    expect(fake.statusItems[0].text).toMatch(/^\$\(cc-ghost\) 1[01] min$/);
    expect(fake.statusItems[0].backgroundColor?.id).toBe('statusBarItem.errorBackground');
    context.subscriptions.forEach((s) => s.dispose());
  });

  it('shows each reminder once, not on every tick', async () => {
    const context = await start();
    await codeFor(9);
    expect(fake.messages).toHaveLength(1);
    context.subscriptions.forEach((s) => s.dispose());
  });

  it('logs each reminder and how it was shown to the "Costume Companion" output channel', async () => {
    const context = await start();
    await codeFor(11);
    expect(fake.state.outputChannelNames).toEqual(['Costume Companion']);
    const issued = fake.outputLines.filter((l) => l.includes('reminder issued'));
    expect(issued).toHaveLength(2);
    expect(issued[0]).toContain('tier 1');
    expect(issued[1]).toContain('tier 2');
    expect(fake.outputLines.filter((l) => l.includes('information message shown'))).toHaveLength(1);
    expect(fake.outputLines.filter((l) => l.includes('warning message shown'))).toHaveLength(1);
    expect(fake.outputLines.some((l) => l.includes('tier changed: 0 -> 1'))).toBe(true);
    expect(fake.outputLines.some((l) => l.includes('tier changed: 1 -> 2'))).toBe(true);
    expect(fake.outputLines.some((l) => l.includes('settings: costume coven') && l.includes('max continuous 10'))).toBe(true);
    // Every line has a timestamp.
    for (const line of fake.outputLines) expect(line).toMatch(/^\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\] /);
    context.subscriptions.forEach((s) => s.dispose());
  });

  it('Got it acknowledges through the real wiring and is logged', async () => {
    fake.state.messageChoice = 'Got it';
    const context = await start();
    await codeFor(8);
    expect(fake.messages).toHaveLength(1);
    expect(fake.outputLines.some((l) => l.endsWith(': Got it'))).toBe(true);
    context.subscriptions.forEach((s) => s.dispose());
  });

  it('logs why no reminder came when the tier rises again in the same run', async () => {
    const context = await start();
    await codeFor(11); // tier 1 and tier 2 reminded
    fake.state.settings = { ...fake.state.settings, maxContinuous: 60 };
    fake.handlers.get('config')?.({ affectsConfiguration: () => true });
    await codeFor(1); // tier drops to 0
    fake.state.settings = { ...fake.state.settings, maxContinuous: 10 };
    fake.handlers.get('config')?.({ affectsConfiguration: () => true });
    await codeFor(1); // back to tier 2 in the same run: no new message
    expect(fake.messages.map((m) => m.kind)).toEqual(['info', 'warning']);
    expect(fake.outputLines.some((l) => l.includes('no reminder for tier 2: already reminded'))).toBe(true);
    context.subscriptions.forEach((s) => s.dispose());
  });

  it('logs an engine warning: corrupt saved data at startup', async () => {
    const { activate } = await import('./extension');
    const context = makeContext();
    await context.globalState.update('costumeCompanion.data', '{not json');
    await activate(context as never);
    expect(fake.outputLines.some((l) => l.includes('engine warning (startup): STORAGE_CORRUPT'))).toBe(true);
    context.subscriptions.forEach((s) => s.dispose());
  });

  it('logs a message call that fails instead of hiding it', async () => {
    fake.state.rejectMessages = true;
    const context = await start();
    await codeFor(8);
    expect(fake.messages).toHaveLength(1);
    expect(fake.outputLines.some((l) => l.includes('information message failed: Error: blocked'))).toBe(true);
    context.subscriptions.forEach((s) => s.dispose());
  });
});
