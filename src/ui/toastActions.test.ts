import { describe, expect, it } from 'vitest';
import { createToastActions } from './toastActions';

function setup() {
  const calls: string[] = [];
  const actions = createToastActions({
    shell: { acknowledge: (id) => calls.push(`shell.acknowledge:${id}`) },
    store: {
      acknowledged: (id) => calls.push(`store.acknowledged:${id}`),
      dismiss: (id) => calls.push(`store.dismiss:${id}`),
    },
  });
  return { calls, actions };
}

describe('createToastActions', () => {
  it('acknowledge calls the shell, then the store, with the same id', () => {
    const { calls, actions } = setup();
    actions.acknowledge('t1');
    expect(calls).toStrictEqual(['shell.acknowledge:t1', 'store.acknowledged:t1']);
  });

  it('dismiss only dismisses the toast', () => {
    const { calls, actions } = setup();
    actions.dismiss('t1');
    expect(calls).toStrictEqual(['store.dismiss:t1']);
  });
});
