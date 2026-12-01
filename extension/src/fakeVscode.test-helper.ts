// Test helper: a fake `vscode` module that records what the extension does. Not bundled.
type Handler = (event: unknown) => void;

export interface FakeItem {
  priority: number;
  text: string;
  tooltip?: unknown;
  color?: unknown;
  command?: unknown;
  backgroundColor?: { id: string };
  visible: boolean;
}

export function createFake() {
  const handlers = new Map<string, Handler>();
  const messages: { kind: 'info' | 'warning'; message: string; items: string[] }[] = [];
  const outputLines: string[] = [];
  const statusItems: FakeItem[] = [];
  const state = {
    settings: {} as Record<string, unknown>,
    messageChoice: undefined as string | undefined,
    rejectMessages: false,
    outputChannelNames: [] as string[],
  };
  const on = (name: string) => (listener: Handler) => {
    handlers.set(name, listener);
    return { dispose: () => handlers.delete(name) };
  };
  const vscode = {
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
        const item: FakeItem & { show(): void; hide(): void; dispose(): void } = {
          priority,
          text: '',
          visible: false,
          show: () => void (item.visible = true),
          hide: () => void (item.visible = false),
          dispose: () => void (item.visible = false),
        };
        statusItems.push(item);
        return item;
      },
      createOutputChannel: (name: string) => {
        state.outputChannelNames.push(name);
        return { appendLine: (line: string) => void outputLines.push(line), dispose: () => undefined };
      },
      showInformationMessage: async (message: string, ...items: string[]) => {
        messages.push({ kind: 'info', message, items });
        if (state.rejectMessages) throw new Error('blocked');
        return state.messageChoice;
      },
      showWarningMessage: async (message: string, ...items: string[]) => {
        messages.push({ kind: 'warning', message, items });
        if (state.rejectMessages) throw new Error('blocked');
        return state.messageChoice;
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
      getConfiguration: () => ({ get: (key: string) => state.settings[key], update: async () => undefined }),
      onDidChangeConfiguration: on('config'),
      onDidChangeTextDocument: on('text'),
      onDidSaveTextDocument: on('save'),
    },
    commands: { registerCommand: () => ({ dispose: () => undefined }) },
  };
  function reset(settings: Record<string, unknown>): void {
    handlers.clear();
    messages.length = 0;
    outputLines.length = 0;
    statusItems.length = 0;
    state.settings = { ...settings };
    state.messageChoice = undefined;
    state.rejectMessages = false;
    state.outputChannelNames.length = 0;
  }
  /** The item that carries the tooltip and the background (the minutes item, or the single item). */
  function mainItem(): FakeItem {
    const shown = statusItems.filter((i) => i.visible && typeof i.tooltip === 'string');
    const item = shown[shown.length - 1];
    if (item === undefined) throw new Error('no visible status bar item with a tooltip');
    return item;
  }
  /** Today, continuous and mood from the tooltip, and the tier from the background. */
  function readStatus() {
    const item = mainItem();
    const tooltip = String(item.tooltip);
    const today = Number(/Today: (\d+) min/.exec(tooltip)?.[1]);
    const continuous = Number(/Continuous: (\d+) min/.exec(tooltip)?.[1]);
    const mood = /Mood: (\w+)/.exec(tooltip)?.[1];
    const bg = item.backgroundColor?.id;
    const tier = bg === 'statusBarItem.errorBackground' ? 2 : bg === 'statusBarItem.warningBackground' ? 1 : 0;
    return { today, continuous, mood, tier, text: item.text };
  }
  function setSettings(patch: Record<string, unknown>): void {
    state.settings = { ...state.settings, ...patch };
    handlers.get('config')?.({ affectsConfiguration: () => true });
  }
  return { vscode, handlers, messages, outputLines, statusItems, state, reset, readStatus, setSettings };
}

export type Fake = ReturnType<typeof createFake>;

/** A context whose globalState can be shared between activations, like a window reload. */
export function makeMemento() {
  const store = new Map<string, unknown>();
  return {
    store,
    get: <T>(key: string) => store.get(key) as T | undefined,
    update: async (key: string, value: unknown) => void store.set(key, value),
  };
}

export function makeContext(globalState = makeMemento()) {
  return { subscriptions: [] as { dispose(): unknown }[], globalState };
}
