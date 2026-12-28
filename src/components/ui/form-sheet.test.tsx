import type { FormSheetProps } from './form-sheet';
import type { DetachedWindowAPI } from 'happy-dom';

import { render, screen } from '@/test';

import { FormSheet } from './form-sheet';

const { happyDOM } = window as unknown as { happyDOM: DetachedWindowAPI };
const DEFAULT_WIDTH = window.innerWidth;

describe('FormSheet', () => {
  afterEach(() => {
    happyDOM.setViewport({ width: DEFAULT_WIDTH });
  });

  function setViewportForLg(matchesLg: boolean) {
    happyDOM.setViewport({ width: matchesLg ? 1280 : 600 });
  }

  function setup(props: Partial<FormSheetProps> = {}, matchesLg = false) {
    setViewportForLg(matchesLg);

    return render(
      <FormSheet
        isPending={false}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
        open
        submitLabel="Create Talk"
        title="Add New Talk"
        {...props}
      >
        <p>Talk fields</p>
      </FormSheet>
    );
  }

  it('renders the title, fields, and actions', () => {
    setup();

    expect(
      screen.getByRole('heading', { name: 'Add New Talk' })
    ).toBeInTheDocument();
    expect(screen.getByText('Talk fields')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Create Talk' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('closes when Cancel is pressed', async () => {
    const onOpenChange = vi.fn();
    const { click } = setup({ onOpenChange });

    await click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps its submit from reaching a form that opened it', async () => {
    const onOuterSubmit = vi.fn();
    const onSubmit = vi.fn();
    const { click } = render(
      <form onSubmit={onOuterSubmit}>
        <FormSheet
          isPending={false}
          onOpenChange={vi.fn()}
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          open
          submitLabel="Create Speaker"
          title="Add New Speaker"
        >
          <p>Speaker fields</p>
        </FormSheet>
      </form>
    );

    await click(screen.getByTestId('form-sheet-submit'));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onOuterSubmit).not.toHaveBeenCalled();
  });

  it.each([
    { bars: 1, label: 'below lg', matchesLg: false, side: 'down' },
    { bars: 0, label: 'at lg', matchesLg: true, side: 'right' },
  ] as const)(
    'opens from the $side side with $bars drag bar $label',
    ({ bars, matchesLg, side }) => {
      setup({}, matchesLg);

      expect(
        screen.getByRole('dialog', { name: 'Add New Talk' })
      ).toHaveAttribute('data-swipe-direction', side);
      expect(screen.queryAllByTestId('drawer-bar')).toHaveLength(bars);
    }
  );
});
