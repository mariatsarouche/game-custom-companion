import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

function Hello({ name }: { name: string }) {
  return <button type="button">Hello {name}</button>;
}

describe('test harness', () => {
  it('renderToStaticMarkup renders a component in this Vitest setup (guard for the game component tests)', () => {
    expect(renderToStaticMarkup(<Hello name="ghost" />)).toBe('<button type="button">Hello ghost</button>');
  });
});
