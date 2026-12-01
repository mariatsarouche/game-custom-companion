import { composeReminder, EMPTY_LINE_STATE } from '../../src/core/lines';
import type { LineState } from '../../src/core/lines';
import type { Rng } from '../../src/core/rng';
import type { CharacterPack, ModifierPack } from '../../src/core/themes';
import type { Ms, NotificationSettings, OutgoingEvent } from '../../src/core/types';
import type { Log } from './log';
import type { Settings } from './settings';

export const REMINDER_TITLE = 'Costume Companion';
export const ACK_BUTTON = 'Got it';
/** What {game} reads as in a message. */
export const GAME_TEXT = 'your code';
/**
 * The lines are filled with this marker as the game name, then the marker is replaced by GAME_TEXT,
 * capitalised where it starts a sentence. A private-use character never appears in pack lines.
 */
const GAME_MARKER = '\uE000';
const GAME_NAMES = [GAME_MARKER];

/**
 * Puts GAME_TEXT where the marker is: "Your code" at the start of the text or after . ! or ? and a
 * space, "your code" anywhere else.
 */
export function placeGameText(text: string): string {
  const capital = GAME_TEXT.charAt(0).toUpperCase() + GAME_TEXT.slice(1);
  return text.replace(/\uE000/g, (_match, offset: number) =>
    /(^|[.!?]\s+)$/.test(text.slice(0, offset)) ? capital : GAME_TEXT,
  );
}

/** The vscode.window calls used for reminders. */
export interface MessageApi {
  showInformationMessage(message: string, ...items: string[]): PromiseLike<string | undefined>;
  showWarningMessage(message: string, ...items: string[]): PromiseLike<string | undefined>;
}

export interface RemindersDeps {
  messages: MessageApi;
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
  rng: Rng;
  getSettings: () => Settings;
  getStatus: () => { continuousMinutes: number; notificationSettings: NotificationSettings };
  /** Got it on a reminder. */
  acknowledge: (reminderId: string, at: Ms) => void;
  now: () => Ms;
  /** Optional diagnostics. */
  log?: Log;
}

export interface Reminders {
  /** Shows a message for each ReminderIssued event. Other events are ignored. */
  handle(events: readonly OutgoingEvent[]): void;
}

export function createReminders(deps: RemindersDeps): Reminders {
  let lines: LineState = EMPTY_LINE_STATE;

  function show(reminderId: string, tier: 1 | 2, text: string): void {
    const message = `${REMINDER_TITLE}: ${text}`;
    const kind = tier === 1 ? 'information' : 'warning';
    let shown: PromiseLike<string | undefined>;
    try {
      shown =
        tier === 1
          ? deps.messages.showInformationMessage(message, ACK_BUTTON)
          : deps.messages.showWarningMessage(message, ACK_BUTTON);
    } catch (error) {
      deps.log?.info(`reminder ${reminderId}: show ${kind} message threw: ${String(error)}`);
      return;
    }
    deps.log?.info(`reminder ${reminderId}: ${kind} message shown: ${message}`);
    // Not awaited: a message the user leaves open must never block the tick loop.
    void Promise.resolve(shown).then(
      (choice) => {
        if (choice === ACK_BUTTON) {
          deps.acknowledge(reminderId, deps.now());
          deps.log?.info(`reminder ${reminderId}: Got it`);
        } else {
          deps.log?.info(`reminder ${reminderId}: dismissed`);
        }
      },
      (error: unknown) => {
        deps.log?.info(`reminder ${reminderId}: ${kind} message failed: ${String(error)}`);
      },
    );
  }

  return {
    handle(events) {
      for (const event of events) {
        if (event.type !== 'ReminderIssued') continue;
        const snapshot = deps.getStatus();
        if (!snapshot.notificationSettings.enabled) {
          deps.log?.info(`reminder ${event.reminderId}: not shown, notifications are disabled`);
          continue;
        }
        const settings = deps.getSettings();
        const character = deps.characters.find((c) => c.id === settings.costume) ?? deps.characters[0];
        const modifier = deps.modifiers.find((m) => m.id === settings.scareLevel);
        if (character === undefined || modifier === undefined) {
          deps.log?.info(`reminder ${event.reminderId}: not shown, no costume or scare level pack`);
          continue;
        }
        const result = composeReminder({
          character,
          modifier,
          tier: event.tier,
          state: lines,
          rng: deps.rng,
          gameNames: GAME_NAMES,
          minutes: snapshot.continuousMinutes,
        });
        lines = result.state;
        if (result.message === null || result.tier === 0) {
          deps.log?.info(`reminder ${event.reminderId}: not shown, no line for tier ${result.tier}`);
          continue;
        }
        show(event.reminderId, result.tier, placeGameText(result.message));
      }
    },
  };
}
