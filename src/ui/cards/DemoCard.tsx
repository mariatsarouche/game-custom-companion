import { useEffect, useState } from 'react';
import type { OutgoingEvent, Snapshot } from '../../core/types';
import type { DemoControls } from '../../ports/Platform';
import { tierName } from '../format';
import { FAST_FORWARD_STEPS } from '../forms';
import { GlassCard } from '../GlassCard';
import type { LogStore } from '../logStore';
import type { Shell } from '../shell';

export interface DemoCardProps {
  snapshot: Snapshot;
  shell: Shell;
  demo: DemoControls;
  log: LogStore;
}

function formatLogEntry(event: OutgoingEvent): string {
  switch (event.type) {
    case 'TierChanged':
      return `TierChanged ${event.from} to ${event.to}`;
    case 'ReminderIssued':
      return `ReminderIssued tier ${event.tier}`;
    case 'Warning':
      return `Warning ${event.code}: ${event.message}`;
    default: {
      const unreachable: never = event;
      return unreachable;
    }
  }
}

/** The demo controls, collapsed by default. This card shows the raw engine tier; every other card shows the presentation tier. */
export function DemoCard({ snapshot, shell, demo, log }: DemoCardProps) {
  const [entries, setEntries] = useState<OutgoingEvent[]>(() => log.list());
  useEffect(() => {
    const unsubscribe = log.subscribe(() => setEntries(log.list()));
    return unsubscribe;
  }, [log]);
  return (
    <GlassCard title="Demo controls" defaultOpen={false}>
      <div className="field-row">
        {FAST_FORWARD_STEPS.map((step) => (
          <button key={step.label} type="button" className="glass-button" onClick={() => shell.advance(step.ms)}>
            {step.label}
          </button>
        ))}
        <button type="button" className="glass-button" onClick={() => demo.reset()}>
          Reset demo
        </button>
      </div>
      <p className="stat-continuous">
        Engine tier: {tierName(snapshot.tier)} ({snapshot.tier})
      </p>
      <p className="stat-continuous">Ignored reminders: {snapshot.ignoredReminders}</p>
      <ul className="card-list">
        {entries.map((entry, index) => (
          <li key={index}>{formatLogEntry(entry)}</li>
        ))}
      </ul>
      <p className="hint">Ticking pauses in background tabs.</p>
    </GlassCard>
  );
}
