import { SETTINGS_SECTION } from './settings';

export const CHOOSE_COSTUME_COMMAND = 'costumeCompanion.chooseCostume';

export interface CostumeChoice {
  id: string;
  name: string;
}

export interface QuickPickItemLike {
  label: string;
  description: string;
  picked: boolean;
}

/** The vscode calls the command needs. */
export interface ChooseCostumeApi {
  showQuickPick(items: QuickPickItemLike[], options: { title: string; placeHolder: string }): PromiseLike<QuickPickItemLike | undefined>;
  /** Writes one setting (global scope). */
  updateSetting(section: string, key: string, value: string): PromiseLike<void>;
}

/** Quick pick of the costumes that exist. Writes only the costume setting. Returns the chosen id. */
export async function chooseCostume(
  api: ChooseCostumeApi,
  costumes: readonly CostumeChoice[],
  currentId: string,
): Promise<string | undefined> {
  const items = costumes.map((c) => ({ label: c.name, description: c.id, picked: c.id === currentId }));
  const picked = await api.showQuickPick(items, { title: 'Costume Companion', placeHolder: 'Choose a costume' });
  if (picked === undefined) return undefined;
  await api.updateSetting(SETTINGS_SECTION, 'costume', picked.description);
  return picked.description;
}
