import type { ComponentProps } from 'react';

import { USER_ERROR_MESSAGE } from '@/services/errors';
import { captureException } from '@/services/errors/client';
import { render, screen } from '@/test';

import { ShareButton } from './share-button';

vi.mock('@/services/errors/client', { spy: true });

describe('ShareButton', () => {
  const MOCK_TITLE = 'Romans 8';
  const PREVIOUS_CLIPBOARD = 'previous clipboard text';

  function setup(props: Partial<ComponentProps<typeof ShareButton>> = {}) {
    return render(<ShareButton title={MOCK_TITLE} {...props} />);
  }

  it('uses the share sheet when one is available', async () => {
    const onShare = vi.fn();
    const share = vi.fn();

    const { click } = setup({ onShare, share });

    await click(screen.getByRole('button'));

    expect(share).toHaveBeenCalledWith({
      title: MOCK_TITLE,
      url: window.location.href,
    });
    expect(onShare).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledWith('share_api');
  });

  it('copies the URL and shows the copied state when share is unavailable', async () => {
    const onShare = vi.fn();

    const { click } = setup({ onShare });

    await click(screen.getByRole('button', { name: 'Share' }));

    expect(await navigator.clipboard.readText()).toBe(window.location.href);
    expect(onShare).toHaveBeenCalledWith('clipboard');
    expect(
      screen.getByRole('button', { name: 'Link copied' })
    ).toBeInTheDocument();
  });

  it('leaves the clipboard alone when the share sheet is dismissed', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const onShare = vi.fn();
    const abortError = new DOMException('Share canceled', 'AbortError');

    const { click } = setup({
      onShare,
      share: () => Promise.reject(abortError),
    });
    await navigator.clipboard.writeText(PREVIOUS_CLIPBOARD);

    await click(screen.getByRole('button'));

    expect(onShare).not.toHaveBeenCalled();
    expect(await navigator.clipboard.readText()).toBe(PREVIOUS_CLIPBOARD);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('shows a plain message and reports when copying fails', async () => {
    const failure = new Error('clipboard blocked');
    const onShare = vi.fn();

    const { click } = setup({ copy: () => Promise.reject(failure), onShare });

    await click(screen.getByRole('button', { name: 'Share' }));

    expect(await screen.findByText(USER_ERROR_MESSAGE)).toBeVisible();
    expect(onShare).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument();
    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      failure,
      expect.objectContaining({ fingerprint: ['error', 'copyShareLink'] })
    );
  });
});
