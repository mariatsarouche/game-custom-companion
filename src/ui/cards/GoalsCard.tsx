import { useState } from 'react';
import type { Snapshot } from '../../core/types';
import { parseGoalsForm } from '../forms';
import { GlassCard } from '../GlassCard';
import type { Shell } from '../shell';

export interface GoalsCardProps {
  snapshot: Snapshot;
  shell: Shell;
}

/** The three goals as minute fields. A failed submit shows the errors and leaves the saved goals alone. */
export function GoalsCard({ snapshot, shell }: GoalsCardProps) {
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
  }

  return (
    <GlassCard title="Goals" defaultOpen>
      <p className="hint">
        Current goals: daily {snapshot.goals.dailyLimitMinutes} min, continuous{' '}
        {snapshot.goals.maxContinuousMinutes} min, break {snapshot.goals.breakMinutes} min
      </p>
      <div className="field-row">
        <label>
          <span>Daily limit (minutes)</span> <input value={dailyLimit} onChange={(e) => setDailyLimit(e.target.value)} />
        </label>
        <label>
          <span>Max continuous (minutes)</span>{' '}
          <input value={maxContinuous} onChange={(e) => setMaxContinuous(e.target.value)} />
        </label>
        <label>
          <span>Break length (minutes)</span>{' '}
          <input value={breakLength} onChange={(e) => setBreakLength(e.target.value)} />
        </label>
        <button type="button" className="glass-button" onClick={submitGoals}>
          Save goals
        </button>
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
