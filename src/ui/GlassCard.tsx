import type { ReactNode } from 'react';

export interface GlassCardProps {
  title: string;
  defaultOpen: boolean;
  children: ReactNode;
}

/**
 * One collapsible glass card, built on details and summary so the keyboard and screen readers work.
 * The open attribute comes from defaultOpen only. There is no state and nothing is saved, so React
 * does not reset the user's choice and a reload starts from defaultOpen again.
 */
export function GlassCard({ title, defaultOpen, children }: GlassCardProps) {
  return (
    <details className="glass-card" open={defaultOpen}>
      <summary>{title}</summary>
      <div className="glass-card-body">{children}</div>
    </details>
  );
}
