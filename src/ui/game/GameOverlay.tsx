import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Rng } from '../../core/rng';
import { FAST_FORWARD_STEPS, motionAllowed } from '../forms';
import ghostRaw from '../ghost/ghost.svg?raw';
import type { Shell } from '../shell';
import type { BestStore } from './bestScore';
import { browserFrames, browserKeys, browserVisibility, focusTarget, loadImage, loadSvgImage, panelButtons } from './browserAdapters';
import { canvasBacking, draw } from './draw';
import type { Assets } from './draw';
import { createFrameLoop } from './frameLoop';
import { DEFAULT_CONFIG, jump, step } from './jumpGame';
import type { GameState, Phase } from './jumpGame';
import { createOverlayController } from './overlayController';
import type { OverlayController } from './overlayController';
import { startRound } from './round';
import type { Round } from './round';
import { bundledPumpkin, ghostSprite, readPalette } from './sprites';

export interface GameView {
  phase: Phase;
  score: number;
}

export interface GameOverlayProps {
  shell: Pick<Shell, 'advance'>;
  /** Source of the seed for each round. */
  rng: Rng;
  /** Best score store. Without it no best score is shown or kept. */
  best?: BestStore;
  /** The "Play a game" button, to give focus back to on close. */
  returnTo: () => HTMLElement | null;
  /** Called once when the overlay closes by Escape or the Close button. The caller ends the session. */
  onClose: () => void;
  /** The state the view starts in. Used by tests that render markup; the game always starts in ready. */
  initialView?: GameView;
}

/** The three fast-forward buttons of the Demo controls card, repeated in the panel because the page behind is inert. */
export function FastForwardButtons({ shell }: { shell: Pick<Shell, 'advance'> }) {
  return (
    <>
      {FAST_FORWARD_STEPS.map((item) => (
        <button key={item.label} type="button" className="glass-button" onClick={() => shell.advance(item.ms)}>
          {item.label}
        </button>
      ))}
    </>
  );
}

/** Lets go of whatever has focus (the button that opened the game), without moving focus onto anything else. */
function releaseFocus(): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) active.blur();
}

const READY_TEXT = 'Press Space, tap or click to start';

/**
 * The Ghost jump panel. It draws, reads input and wires the pure modules together; the rules live in
 * jumpGame.ts. It is not a top-layer dialog: it stacks below the toasts so reminders stay visible.
 */
export function GameOverlay({ shell, rng, best, returnTo, onClose, initialView }: GameOverlayProps) {
  const headingId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const playAgainRef = useRef<HTMLButtonElement>(null);
  const controllerRef = useRef<OverlayController | null>(null);
  const gameRef = useRef<Round | null>(null);
  const assetsRef = useRef<{ assets: Assets; ready: Promise<void> } | null>(null);
  const shownRef = useRef<GameView>(initialView ?? { phase: 'ready', score: 0 });
  const onCloseRef = useRef(onClose);
  const returnToRef = useRef(returnTo);
  const [round, setRound] = useState(0);
  const [view, setView] = useState<GameView>(initialView ?? { phase: 'ready', score: 0 });
  const [bestScore, setBestScore] = useState(() => best?.get() ?? 0);
  const [canvasMissing, setCanvasMissing] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
    returnToRef.current = returnTo;
  }, [onClose, returnTo]);

  const publish = useCallback((state: GameState) => {
    const shown = shownRef.current;
    if (shown.phase === state.phase && shown.score === state.score) return;
    shownRef.current = { phase: state.phase, score: state.score };
    setView(shownRef.current);
  }, []);

  const jumpInput = useCallback(() => {
    const game = gameRef.current;
    if (game === null) return;
    const next = jump(game.state);
    if (next === game.state) return;
    game.state = next;
    publish(next);
  }, [publish]);

  // Escape, Tab wrap, jump keys and focus in and out. Created once per mount; a teardown is silent
  // (no onClose, no focus move) so React Strict Mode's extra effect run cannot close the overlay.
  useEffect(() => {
    const panel = panelRef.current;
    if (panel === null) return undefined;
    let disposed = false;
    const controller = createOverlayController({
      keys: browserKeys,
      panel: {
        focusables: () => panelButtons(panel).map((button) => ({ focus: () => button.focus() })),
        focusedIndex: () => panelButtons(panel).indexOf(document.activeElement as HTMLButtonElement),
        focusPanel: () => panel.focus(),
        // On open the button that opened the game is let go, so Space cannot press it. The heading takes focus
        // later, after the first frame is drawn (see the round effect). Keys are read on the document, and Tab goes
        // to the first button.
        focusInitial: releaseFocus,
      },
      returnTo: () => (disposed ? null : focusTarget(returnToRef.current())),
      onJump: jumpInput,
      onClose: () => {
        if (!disposed) onCloseRef.current();
      },
    });
    controllerRef.current = controller;
    controller.open();
    return () => {
      disposed = true;
      controller.close();
      controllerRef.current = null;
    };
  }, [jumpInput]);

  // One round: palette from the tokens, sprites, a new game from a new seed, and the frame loop.
  // Reduced motion is read here, so a change takes effect at the next round.
  useEffect(() => {
    const canvas = canvasRef.current;
    const panel = panelRef.current;
    if (canvas === null || panel === null) return undefined;
    const ctx = canvas.getContext('2d');
    if (ctx === null) {
      setCanvasMissing(true);
      return undefined;
    }
    let cancelled = false;
    // The bitmap follows the size the canvas is shown at, times the device pixel ratio, so it stays crisp
    // at any panel size. Resizing clears a canvas, so a resize also redraws the current frame.
    let scale = 1;
    const fitBitmap = (): void => {
      const backing = canvasBacking(canvas.clientWidth, window.devicePixelRatio, DEFAULT_CONFIG);
      canvas.width = backing.width;
      canvas.height = backing.height;
      scale = backing.scale;
    };
    fitBitmap();
    const palette = readPalette((name) => getComputedStyle(panel).getPropertyValue(name));
    // The obstacle picture (pumpkin.png, else pumpkin.svg). Its shape is known before the round starts, so the
    // obstacles are made the visible size and the hitbox follows it. Without a picture they are circles.
    const pumpkin = bundledPumpkin();
    const config = { ...DEFAULT_CONFIG, obstacleAspect: pumpkin?.aspect ?? 1 };
    // The pictures are decoded once and kept for every round. A round that had to decode them again drew the
    // ghost as a plain light rectangle for the first frames, which showed as a white box flashing behind it.
    if (assetsRef.current === null) {
      const decoded: Assets = { ghost: null, obstacle: null, obstacleAspect: pumpkin?.aspect };
      const ready = Promise.all([loadSvgImage(ghostSprite(ghostRaw, palette)), loadImage(pumpkin?.url ?? null)]).then(([ghost, obstacle]) => {
        decoded.ghost = ghost;
        decoded.obstacle = obstacle;
      });
      assetsRef.current = { assets: decoded, ready };
    }
    const { assets, ready } = assetsRef.current;
    let started = false;
    const game = startRound(rng, motionAllowed);
    gameRef.current = game;
    shownRef.current = { phase: 'ready', score: 0 };
    setView(shownRef.current);
    const loop = createFrameLoop({
      frames: browserFrames,
      visibility: browserVisibility,
      onFrame(dtMs) {
        game.state = step(game.state, dtMs, game.rng, config, game.streakRng);
        draw(ctx, game.state, assets, palette, scale);
        publish(game.state);
        if (game.state.phase === 'over') {
          if (best !== undefined) setBestScore(best.submit(game.state.score));
          loop.stop();
        }
      },
    });
    // The first frame is drawn at once and the loop starts only when the pictures are ready, so no frame
    // shows a placeholder, and none is left empty between two rounds.
    void ready.then(() => {
      if (cancelled) return;
      started = true;
      draw(ctx, game.state, assets, palette, scale);
      loop.start();
      // Focus comes into the dialog once, on open, after the first frame is on screen: the heading, which is not a
      // control, so Space still jumps (keys are read on the document). The ring shows only for :focus-visible.
      if (round === 0) headingRef.current?.focus();
    });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      fitBitmap();
      if (started) draw(ctx, game.state, assets, palette, scale);
    });
    observer?.observe(canvas);
    return () => {
      cancelled = true;
      observer?.disconnect();
      loop.stop();
    };
  }, [round, rng, best, publish]);

  useEffect(() => {
    if (view.phase === 'over') playAgainRef.current?.focus();
  }, [view.phase]);

  return (
    <div className="jump-backdrop">
      <div className="jump-panel" role="dialog" aria-labelledby={headingId} tabIndex={-1} ref={panelRef}>
        <div className="jump-header">
          <h2 id={headingId} className="jump-title" tabIndex={-1} ref={headingRef}>
            Ghost jump
          </h2>
          <span className="jump-hint">Esc to close</span>
        </div>
        <p className="jump-stats">
          <span>Score: {view.score}</span>
          {best !== undefined && <span>Best: {bestScore}</span>}
        </p>
        <div className="jump-stage">
          <canvas
            ref={canvasRef}
            className="jump-canvas"
            role="img"
            aria-label="Ghost jump game"
            data-over={view.phase === 'over' ? 'true' : 'false'}
            onPointerDown={jumpInput}
          />
          {canvasMissing && <p className="jump-message">The game needs a canvas, which this browser does not provide.</p>}
          {!canvasMissing && view.phase === 'ready' && <p className="jump-message">{READY_TEXT}</p>}
          {view.phase === 'over' && (
            <div className="jump-message">
              <p className="jump-over">Game over</p>
              <p>Score: {view.score}</p>
              <button type="button" className="glass-button" ref={playAgainRef} onClick={() => setRound((r) => r + 1)}>
                Play again
              </button>
            </div>
          )}
        </div>
        <div className="jump-actions">
          <button type="button" className="glass-button" onClick={() => controllerRef.current?.close()}>
            Close
          </button>
          <FastForwardButtons shell={shell} />
        </div>
        <p className="jump-live" aria-live="polite">
          {view.phase === 'over' ? `Game over, score ${view.score}` : ''}
        </p>
      </div>
    </div>
  );
}
