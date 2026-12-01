import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import { createWebLocalTime } from '../../src/adapters/web/webLocalTime';
import { SystemClock } from '../../src/core/clock';
import { SeededRng } from '../../src/core/rng';
import { createActivityTracker } from './activity';
import { CHOOSE_COSTUME_COMMAND, chooseCostume } from './commands';
import { createHost } from './host';
import { resolveSettings, SETTINGS_SECTION } from './settings';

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

  const characterIds = host.characters.map((c) => c.id);
  const readSettings = () => resolveSettings(vscode.workspace.getConfiguration(SETTINGS_SECTION), characterIds);
  host.applySettings(readSettings());

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration(SETTINGS_SECTION)) host.applySettings(readSettings());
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
    vscode.workspace.onDidChangeTextDocument((e) => {
      // Only real edits: no empty change events, no output or log panels.
      if (e.contentChanges.length > 0 && (e.document.uri.scheme === 'file' || e.document.uri.scheme === 'untitled')) {
        tracker.onEdit();
      }
    }),
    vscode.window.onDidChangeWindowState((state) => {
      tracker.setFocused(state.focused);
    }),
  );

  const timer = setInterval(() => {
    host.poll();
  }, POLL_MS);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });
}

export function deactivate(): void {
  // Subscriptions are disposed by the host. Nothing else to clean up.
}
