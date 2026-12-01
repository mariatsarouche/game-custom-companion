import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import { createWebLocalTime } from '../../src/adapters/web/webLocalTime';
import { SystemClock } from '../../src/core/clock';
import { SeededRng } from '../../src/core/rng';
import { createActivityTracker } from './activity';
import { createHost } from './host';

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

  context.subscriptions.push(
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
