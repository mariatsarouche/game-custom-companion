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

/** Right-side priorities: higher sits further left, so the icon comes first and the minutes follow it. */
export const ICON_PRIORITY = 100;
export const MINUTES_PRIORITY = 99;

export interface StatusItems {
  /** Shows the view on both items. */
  render(view: StatusView): void;
  dispose(): void;
}

/** Two adjacent items: the ghost icon (no colour of its own) and the minutes (costume colour). */
export function createStatusItems<Item extends StatusItemLike, Colour>(
  api: StatusItemsApi<Item, Colour>,
  command: string,
): StatusItems {
  const icon = api.createItem(ICON_PRIORITY);
  const minutes = api.createItem(MINUTES_PRIORITY);
  icon.name = 'Costume Companion ghost';
  minutes.name = 'Costume Companion minutes';
  icon.command = command;
  minutes.command = command;
  return {
    render(view) {
      const background = view.background === null ? undefined : api.themeColor(view.background);
      icon.text = view.iconText;
      icon.tooltip = view.tooltip;
      icon.backgroundColor = background;
      minutes.text = view.text;
      minutes.tooltip = view.tooltip;
      minutes.color = view.color;
      minutes.backgroundColor = background;
      icon.show();
      minutes.show();
    },
    dispose() {
      icon.dispose();
      minutes.dispose();
    },
  };
}
