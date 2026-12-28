import { act, renderHook } from '@/test';

import { useOptimisticToggle } from './use-optimistic-toggle';

describe('useOptimisticToggle', () => {
  function setup(data: boolean) {
    const onToggle = vi.fn();
    const hook = renderHook(
      (props: { data: boolean }) =>
        useOptimisticToggle({ data: props.data, onToggle }),
      { initialProps: { data } }
    );

    return { ...hook, onToggle };
  }

  it('shows the new state before the data catches up', () => {
    const { onToggle, result } = setup(false);

    act(() => result.current.toggle());

    expect(result.current.isActive).toBe(true);
    expect(onToggle).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('follows a later change made somewhere else', () => {
    const { rerender, result } = setup(false);

    act(() => result.current.toggle());
    rerender({ data: true });
    rerender({ data: false });

    expect(result.current.isActive).toBe(false);
  });
});
