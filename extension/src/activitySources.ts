import type { ActivityTracker } from './activity';

/** Documents of these schemes change without the user (log panels), so they do not count as activity. */
export const IGNORED_SCHEMES: readonly string[] = ['output', 'log'];

interface DocLike {
  uri: { scheme: string };
}
interface EditorLike {
  document: DocLike;
}
interface DisposableLike {
  dispose(): unknown;
}
type Subscribe<T> = (listener: (event: T) => void) => DisposableLike;

/** The vscode events used as signs of activity. The real vscode namespaces fit this shape (see extension.ts). */
export interface ActivityApi {
  onDidChangeTextDocument: Subscribe<{ document: DocLike; contentChanges: readonly unknown[] }>;
  onDidSaveTextDocument: Subscribe<DocLike>;
  onDidChangeTextEditorSelection: Subscribe<{ textEditor: EditorLike }>;
  onDidChangeTextEditorVisibleRanges: Subscribe<{ textEditor: EditorLike }>;
  onDidChangeActiveTextEditor: Subscribe<unknown>;
  onDidChangeActiveTerminal: Subscribe<unknown>;
  onDidOpenTerminal: Subscribe<unknown>;
  onDidChangeWindowState: Subscribe<{ focused: boolean }>;
}

const counts = (doc: DocLike): boolean => !IGNORED_SCHEMES.includes(doc.uri.scheme);

/**
 * Connects the events to the tracker. Window focus is always tracked; gaining focus also counts as
 * activity, losing it does not. No file-system watcher. Returns the subscriptions to dispose.
 */
export function registerActivitySources(api: ActivityApi, tracker: ActivityTracker): DisposableLike[] {
  const touch = (): void => tracker.onActivity();
  return [
    api.onDidChangeTextDocument((e) => {
      if (e.contentChanges.length > 0 && counts(e.document)) touch();
    }),
    api.onDidSaveTextDocument((doc) => {
      if (counts(doc)) touch();
    }),
    api.onDidChangeTextEditorSelection((e) => {
      if (counts(e.textEditor.document)) touch();
    }),
    api.onDidChangeTextEditorVisibleRanges((e) => {
      if (counts(e.textEditor.document)) touch();
    }),
    api.onDidChangeActiveTextEditor(touch),
    api.onDidChangeActiveTerminal(touch),
    api.onDidOpenTerminal(touch),
    api.onDidChangeWindowState((state) => {
      tracker.setFocused(state.focused);
      if (state.focused) touch();
    }),
  ];
}
