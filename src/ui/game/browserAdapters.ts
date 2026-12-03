import type { FrameSource, VisibilitySource } from './frameLoop';
import type { FocusTarget, KeyLike } from './overlayController';
import { svgDataUrl } from './sprites';

/** The browser side of the game: thin wrappers over the DOM, kept out of the rules and the controllers. */
export const browserFrames: FrameSource = {
  request: (callback) => window.requestAnimationFrame(callback),
  cancel: (handle) => window.cancelAnimationFrame(handle as number),
};

export const browserVisibility: VisibilitySource = {
  hidden: () => document.visibilityState === 'hidden',
  onChange(listener) {
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  },
};

/** Document key events as KeyLike. Events with Ctrl, Alt or Meta are left to the browser. */
export const browserKeys = {
  onKeyDown(listener: (event: KeyLike) => void): () => void {
    const handler = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      listener({
        key: event.key,
        shiftKey: event.shiftKey,
        targetKind: event.target instanceof HTMLButtonElement ? 'button' : 'other',
        preventDefault: () => event.preventDefault(),
      });
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  },
};

/** The buttons inside the panel, in page order. */
export function panelButtons(panel: HTMLElement): HTMLButtonElement[] {
  return Array.from(panel.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
}

export function focusTarget(element: HTMLElement | null): FocusTarget | null {
  return element === null ? null : { focus: () => element.focus() };
}

/** Decodes an image from a data URL (no network). Resolves to null when it cannot be decoded. */
export function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (url === null) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** Decodes SVG text into an image through a data URL (no network). Resolves to null when it cannot be decoded. */
export function loadSvgImage(svg: string | null): Promise<HTMLImageElement | null> {
  return loadImage(svg === null ? null : svgDataUrl(svg));
}

/** The page going away for good (not just hidden). */
export const browserPage = {
  onPageHide(listener: () => void): () => void {
    window.addEventListener('pagehide', listener);
    return () => window.removeEventListener('pagehide', listener);
  },
};
