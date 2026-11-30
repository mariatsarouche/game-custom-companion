// The object the Electron preload script exposes to the page (desktop/preload.cjs).
// This file declares its shape only. It has no import of electron (R1.2).

export interface DesktopBridge {
  /**
   * Receive the names of the running processes: an array of strings, delivered when the page
   * subscribes and then after every poll of the main process. Returns an unsubscribe function.
   */
  subscribeProcesses(callback: (names: readonly string[]) => void): () => void;
}

declare global {
  interface Window {
    /** Present only inside the desktop app. */
    desktopBridge?: DesktopBridge;
  }
}
