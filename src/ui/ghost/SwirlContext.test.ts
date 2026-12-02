import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Ghost } from './Ghost';
import { SwirlContext } from './SwirlContext';

const render = (crop: 'full' | 'head', phase: 'rise' | 'out' | null) =>
  renderToStaticMarkup(createElement(SwirlContext.Provider, { value: phase }, createElement(Ghost, { tier: 0, crop })));

describe('Ghost and the costume swirl', () => {
  it('the full ghost has a swirl wrapper inside the shell, carrying the phase, with the scaled .ghost inside it', () => {
    const html = render('full', 'out');
    expect(html).toMatch(/<div class="ghost-shell"[^>]*><div class="ghost-swirl" data-phase="out"><div class="ghost"/);
  });
  it('with no change running the wrapper has no phase', () => {
    expect(render('full', null)).not.toContain('data-phase');
  });
  it('a head (toast avatar) has no wrapper and ignores the phase', () => {
    const html = render('head', 'out');
    expect(html).not.toContain('ghost-swirl');
    expect(html).not.toContain('data-phase');
  });
});
