import { startTransition, Suspense, use, useState } from 'react';

import { act, render, screen } from '@/test';

import { useFilterParam } from './use-filter-param';

interface FilterButtonProps {
  name: string;
  onChange: () => void;
  value: string;
}

function FilterButton({ name, onChange, value }: FilterButtonProps) {
  const { update } = useFilterParam(name);

  return (
    <button
      onClick={() => {
        update(value);
        onChange();
      }}
      type="button"
    >
      {name}
    </button>
  );
}

function Page({ loading }: { loading: Promise<unknown> | null }) {
  if (loading) {
    use(loading);
  }

  return null;
}

/** Each change waits for `page`, as a navigation waits for its page to load. */
function Filters({ page }: { page: Promise<unknown> }) {
  const [loading, setLoading] = useState<Promise<unknown> | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  function load() {
    startTransition(() => {
      setLoading(page);
    });
  }

  return (
    <>
      <FilterButton name="search" onChange={load} value="grace" />
      <button onClick={() => setIsOpen(true)} type="button">
        Filters
      </button>
      {isOpen ? (
        <FilterButton name="speaker" onChange={load} value="john-owen" />
      ) : null}
      <Suspense>
        <Page loading={loading} />
      </Suspense>
    </>
  );
}

function setup() {
  const { promise, resolve } = Promise.withResolvers<null>();
  const { click, router } = render(<Filters page={promise} />, {
    pathname: '/talks',
  });

  return {
    finishLoading: async () => {
      await act(async () => {
        resolve(null);
        await promise;
      });
    },
    press: async (name: string) => {
      await click(screen.getByRole('button', { name }));
    },
    router,
  };
}

describe('useFilterParam', () => {
  it('keeps a change still loading when a filter opened after it changes too', async () => {
    const { press, router } = setup();

    await press('search');
    await press('Filters');
    await press('speaker');

    expect(router.push).toHaveBeenLastCalledWith(
      '/talks?search=grace&speaker=john-owen',
      undefined
    );
  });

  it('drops a change whose navigation ended without a new URL', async () => {
    const { finishLoading, press, router } = setup();

    await press('search');
    await finishLoading();
    await press('Filters');
    await press('speaker');

    expect(router.push).toHaveBeenLastCalledWith(
      '/talks?speaker=john-owen',
      undefined
    );
  });
});
