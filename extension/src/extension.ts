import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import { createWebLocalTime } from '../../src/adapters/web/webLocalTime';
import { SystemClock } from '../../src/core/clock';
import { SeededRng } from '../../src/core/rng';
import { createActivityTracker } from './activity';
import { registerActivitySources } from './activitySources';
import { CHOOSE_COSTUME_COMMAND, chooseCostume } from './commands';
import { createHost } from './host';
import { resolveSettings, SETTINGS_SECTION } from './settings';
import { createReminders } from './reminders';
import { createStatusItems } from './statusItems';
import { buildStatusView } from './statusView';

const POLL_MS = 15_000;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const clock = new SystemClock();
  const tracker = createActivityTracker({ clock, focused: vscode.window.state.focused });
  const host = await createHost({
    clock,
    rng: new SeededRng(clock.now()),
    ids: randomUUID,
    localTime: createWebLocalTime(),
    memento: context.globalState,
    tracker,
  });

  const status = createStatusItems(
    {
      createItem: (priority) => vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, priority),
      themeColor: (id) => new vscode.ThemeColor(id),
    },
    CHOOSE_COSTUME_COMMAND,
  );
  context.subscriptions.push({ dispose: () => status.dispose() });
  const characterIds = host.characters.map((c) => c.id);
  const readSettings = () => resolveSettings(vscode.workspace.getConfiguration(SETTINGS_SECTION), characterIds);
  let settings = readSettings();
  const refresh = (): void => {
    const view = buildStatusView(host.engine.getSnapshot(), settings, host.modifiers);
    status.render(view);
  };

  host.applySettings(settings);
  refresh();

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration(SETTINGS_SECTION)) return;
      settings = readSettings();
      host.applySettings(settings);
      refresh();
    }),
    vscode.commands.registerCommand(CHOOSE_COSTUME_COMMAND, () =>
      chooseCostume(
        {
          showQuickPick: (items, options) => vscode.window.showQuickPick(items, options),
          updateSetting: (section, key, value) =>
            vscode.workspace.getConfiguration(section).update(key, value, vscode.ConfigurationTarget.Global),
        },
        host.characters.map((c) => ({ id: c.id, name: c.name })),
        readSettings().costume,
      ),
    ),
  );

  context.subscriptions.push(
    ...registerActivitySources(
      {
        onDidChangeTextDocument: (l) => vscode.workspace.onDidChangeTextDocument(l),
        onDidSaveTextDocument: (l) => vscode.workspace.onDidSaveTextDocument(l),
        onDidChangeTextEditorSelection: (l) => vscode.window.onDidChangeTextEditorSelection(l),
        onDidChangeTextEditorVisibleRanges: (l) => vscode.window.onDidChangeTextEditorVisibleRanges(l),
        onDidChangeActiveTextEditor: (l) => vscode.window.onDidChangeActiveTextEditor(l),
        onDidChangeActiveTerminal: (l) => vscode.window.onDidChangeActiveTerminal(l),
        onDidOpenTerminal: (l) => vscode.window.onDidOpenTerminal(l),
        onDidChangeWindowState: (l) => vscode.window.onDidChangeWindowState(l),
      },
      tracker,
    ),
  );

  const reminders = createReminders({
    messages: {
      showInformationMessage: (message, ...items) => vscode.window.showInformationMessage(message, ...items),
      showWarningMessage: (message, ...items) => vscode.window.showWarningMessage(message, ...items),
    },
    characters: host.characters,
    modifiers: host.modifiers,
    rng: new SeededRng(clock.now() + 1),
    getSettings: () => settings,
    getSnapshot: () => host.engine.getSnapshot(),
    dispatch: (event) => host.engine.dispatch(event),
    now: () => clock.now(),
  });

  const timer = setInterval(() => {
    reminders.handle(host.poll());
    refresh();
  }, POLL_MS);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });
}

export function deactivate(): void {
  // Subscriptions are disposed by the host. Nothing else to clean up.
}
