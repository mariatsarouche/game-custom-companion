/** One in-page welcome note: no sound, no OS notification. role="status" so a screen reader announces it politely. */
export function WelcomeNote({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  return (
    <div className="welcome-note" role="status">
      <p className="welcome-text">{text}</p>
      <button type="button" className="glass-button" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}
