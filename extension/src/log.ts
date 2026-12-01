import type { Ms, OutgoingEvent } from '../../src/core/types';

/** The part of vscode.OutputChannel we use. */
export interface LineSink {
  appendLine(line: string): void;
}

export interface Log {
  info(text: string): void;
  /** One line per engine event worth seeing: reminders, tier changes, warnings. */
  events(events: readonly OutgoingEvent[], source: string): void;
}

function stamp(at: Ms): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

/** Writes timestamped lines to the "Costume Companion" output channel. Never throws. */
export function createLog(sink: LineSink, now: () => Ms): Log {
  const write = (text: string): void => {
    try {
      sink.appendLine(`[${stamp(now())}] ${text}`);
    } catch {
      // A broken channel must never break the extension.
    }
  };
  return {
    info: write,
    events(events, source) {
      const issued = events.some((e) => e.type === 'ReminderIssued');
      for (const event of events) {
        if (event.type === 'ReminderIssued') write(`reminder issued: tier ${event.tier} (id ${event.reminderId})`);
        else if (event.type === 'TierChanged') {
          write(`tier changed: ${event.from} -> ${event.to}`);
          // The engine reminds once per tier per run, and only while coding is counted.
          if (event.to > event.from && !issued) {
            write(`no reminder for tier ${event.to}: already reminded at this tier in this run, or not counting right now`);
          }
        }
        else write(`engine warning (${source}): ${event.code}: ${event.message}`);
      }
    },
  };
}
