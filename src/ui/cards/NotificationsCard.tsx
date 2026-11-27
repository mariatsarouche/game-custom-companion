import type { Snapshot } from '../../core/types';
import { GlassCard } from '../GlassCard';
import type { Shell } from '../shell';

export interface NotificationsCardProps {
  snapshot: Snapshot;
  shell: Shell;
}

/** Two independent switches: notifications on or off, and sound muted or not. */
export function NotificationsCard({ snapshot, shell }: NotificationsCardProps) {
  return (
    <GlassCard title="Notifications" defaultOpen>
      <label>
        <input
          type="checkbox"
          checked={snapshot.notificationSettings.enabled}
          onChange={(e) =>
            shell.dispatch({ type: 'NotificationSettingsChanged', settings: { enabled: e.target.checked } })
          }
        />{' '}
        Notifications enabled
      </label>
      <p className="hint">Turning this off stops the toasts.</p>
      <label>
        <input
          type="checkbox"
          checked={snapshot.notificationSettings.muted}
          onChange={(e) =>
            shell.dispatch({ type: 'NotificationSettingsChanged', settings: { muted: e.target.checked } })
          }
        />{' '}
        Muted
      </label>
      <p className="hint">Turning this on stops the sound.</p>
    </GlassCard>
  );
}
