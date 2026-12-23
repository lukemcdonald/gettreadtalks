import type { RenderOptions } from '@/test';
import type { ComponentProps } from 'react';

import { describe, expect, it, render, screen, vi } from '@/test';

import { ShareButton } from './share-button';

describe('ShareButton', () => {
  const MOCK_TITLE = 'Romans 8';
  const PREVIOUS_CLIPBOARD = 'previous clipboard text';

  function setup(
    props: Partial<ComponentProps<typeof ShareButton>> = {},
    options?: RenderOptions
  ) {
    return render(<ShareButton title={MOCK_TITLE} {...props} />, options);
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

    const { click } = setup({ appearance: 'label', onShare });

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
});
