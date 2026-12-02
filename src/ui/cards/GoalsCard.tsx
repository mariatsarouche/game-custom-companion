import { useState } from 'react';
import type { Snapshot } from '../../core/types';
import { parseGoalsForm } from '../forms';
import { GlassCard, SavedNote } from '../GlassCard';
import type { Scheduler } from '../../ports/Scheduler';
import type { Shell } from '../shell';

export interface GoalsCardProps {
  snapshot: Snapshot;
  shell: Shell;
  scheduler: Scheduler;
}

/** The three goals as minute fields. A failed submit shows the errors and leaves the saved goals alone. */
export function GoalsCard({ snapshot, shell, scheduler }: GoalsCardProps) {
  const [saves, setSaves] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(() => String(snapshot.goals.dailyLimitMinutes));
  const [maxContinuous, setMaxContinuous] = useState(() => String(snapshot.goals.maxContinuousMinutes));
  const [breakLength, setBreakLength] = useState(() => String(snapshot.goals.breakMinutes));
  const [goalErrors, setGoalErrors] = useState<string[]>([]);

  function submitGoals(): void {
    const parsed = parseGoalsForm({
      dailyLimitMinutes: dailyLimit,
      maxContinuousMinutes: maxContinuous,
      breakMinutes: breakLength,
    });
    if (!parsed.ok) {
      setGoalErrors(parsed.errors);
      return;
    }
    setGoalErrors([]);
    shell.dispatch({ type: 'GoalsChanged', goals: parsed.goals });
    setSaves((count) => count + 1);
  }

  return (
    <GlassCard title="Goals" defaultOpen>
      <div className="form-grid">
        <label>
          <span>Daily limit (min)</span> <input value={dailyLimit} onChange={(e) => setDailyLimit(e.target.value)} />
        </label>
        <label>
          <span>Max continuous (min)</span>{' '}
          <input value={maxContinuous} onChange={(e) => setMaxContinuous(e.target.value)} />
        </label>
        <label>
          <span>Break length (min)</span>{' '}
          <input value={breakLength} onChange={(e) => setBreakLength(e.target.value)} />
        </label>
        <div className="form-actions form-buttons">
          <SavedNote scheduler={scheduler} saves={saves} />
          <button type="button" className="glass-button" onClick={submitGoals}>
            Save goals
          </button>
        </div>
      </div>
      {goalErrors.length > 0 && (
        <ul className="form-errors" role="alert">
          {goalErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}
