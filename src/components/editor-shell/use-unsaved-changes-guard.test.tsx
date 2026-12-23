/// <reference types="vitest/globals" />
// oxlint-disable next/no-html-link-for-pages -- plain anchors stand in for any link the guard must catch

import { afterEach, describe, expect, it, render, screen } from '@/test';

import { UnsavedChangesDialog } from './unsaved-changes-dialog';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

function Editor({ isDirty }: { isDirty: boolean }) {
  const guard = useUnsavedChangesGuard(isDirty);

  return (
    <>
      <a href="/manage/talks?status=draft">Back</a>
      <a href="/manage/talks" target="_blank">
        New tab
      </a>
      <UnsavedChangesDialog {...guard} />
    </>
  );
}

const navigated = vi.fn();

// jsdom cannot navigate; record clicks that reach the document instead.
function recordNavigation(event: MouseEvent) {
  if (!event.defaultPrevented) {
    navigated((event.target as HTMLAnchorElement).getAttribute('href'));
  }

  event.preventDefault();
}

function setup(isDirty: boolean) {
  document.addEventListener('click', recordNavigation);

  return render(<Editor isDirty={isDirty} />);
}

describe('useUnsavedChangesGuard', () => {
  afterEach(() => {
    document.removeEventListener('click', recordNavigation);
    navigated.mockReset();
  });

  it('asks before leaving with unsaved changes', async () => {
    const { click } = setup(true);

    await click(screen.getByRole('link', { name: 'Back' }));

    expect(navigated).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('alertdialog', { name: /unsaved changes/iu })
    ).toBeInTheDocument();
  });

  it('stays on the page when the admin chooses Stay', async () => {
    const { click, router } = setup(true);

    await click(screen.getByRole('link', { name: 'Back' }));
    await click(await screen.findByRole('button', { name: 'Stay' }));

    expect(router.push).not.toHaveBeenCalled();
  });

  it('navigates when the admin chooses Leave', async () => {
    const { click, router } = setup(true);

    await click(screen.getByRole('link', { name: 'Back' }));
    await click(await screen.findByRole('button', { name: 'Leave' }));

    expect(router.push).toHaveBeenCalledWith('/manage/talks?status=draft');
  });

  it('lets links through when nothing is unsaved', async () => {
    const { click } = setup(false);

    await click(screen.getByRole('link', { name: 'Back' }));

    expect(navigated).toHaveBeenCalledWith('/manage/talks?status=draft');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('lets links through once the changes are saved', async () => {
    const { click, rerender, router } = setup(true);

    rerender(<Editor isDirty={false} />);
    await click(screen.getByRole('link', { name: 'Back' }));

    expect(navigated).toHaveBeenCalledWith('/manage/talks?status=draft');
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('lets modifier clicks and new-tab links through', async () => {
    const { click, keyboard } = setup(true);

    await click(screen.getByRole('link', { name: 'New tab' }));
    await keyboard('{Meta>}');
    await click(screen.getByRole('link', { name: 'Back' }));
    await keyboard('{/Meta}');

    expect(navigated).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('warns before unload only while dirty', () => {
    const { rerender } = render(<Editor isDirty />);
    const dirtyEvent = new Event('beforeunload', { cancelable: true });

    window.dispatchEvent(dirtyEvent);
    expect(dirtyEvent.defaultPrevented).toBe(true);

    rerender(<Editor isDirty={false} />);
    const cleanEvent = new Event('beforeunload', { cancelable: true });

    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);
  });
});
