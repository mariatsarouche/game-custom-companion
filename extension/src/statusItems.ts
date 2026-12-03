import type { StatusView } from './statusView';

/** The part of vscode.StatusBarItem we set. */
export interface StatusItemLike {
  name?: string;
  text: string;
  tooltip?: unknown;
  command?: unknown;
  color?: unknown;
  backgroundColor?: unknown;
  show(): void;
  dispose(): unknown;
}

export interface StatusItemsApi<Item extends StatusItemLike, Colour> {
  /** Right-aligned status bar item with the given priority. */
  createItem(priority: number): Item;
  themeColor(id: string): Colour;
}

export const STATUS_PRIORITY = 100;

export interface StatusItems {
  render(view: StatusView): void;
  dispose(): void;
}

/** One item: "$(cc-ghost) 42 min" in the costume colour, with the tier background, tooltip and command. */
export function createStatusItems<Item extends StatusItemLike, Colour>(
  api: StatusItemsApi<Item, Colour>,
  command: string,
): StatusItems {
  const item = api.createItem(STATUS_PRIORITY);
  item.name = 'Costume Companion';
  item.command = command;
  return {
    render(view) {
      item.text = view.text;
      item.tooltip = view.tooltip;
      item.color = view.color;
      item.backgroundColor = view.background === null ? undefined : api.themeColor(view.background);
      item.show();
    },
    dispose() {
      item.dispose();
    },
  };
}
