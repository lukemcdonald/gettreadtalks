/// <reference types="vitest/globals" />

import type { ComponentProps } from 'react';

import { describe, expect, it, render, screen } from '@/test';

import { FavoriteSpeakerButtonView } from './favorite-speaker-button-view';

type FavoriteSpeakerButtonProps = ComponentProps<
  typeof FavoriteSpeakerButtonView
>;

describe('FavoriteSpeakerButtonView', () => {
  function setup(props: Partial<FavoriteSpeakerButtonProps> = {}) {
    return render(
      <FavoriteSpeakerButtonView
        isFavorited={false}
        isLoading={false}
        onToggle={vi.fn()}
        {...props}
      />
    );
  }

  it('favorites a speaker that is not saved yet', async () => {
    const onToggle = vi.fn();
    const { click } = setup({ onToggle });
    const button = screen.getByTestId('favorite-speaker');

    expect(button).toHaveAttribute('aria-pressed', 'false');

    await click(button);

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('unfavorites a saved speaker', async () => {
    const onToggle = vi.fn();
    const { click } = setup({ isFavorited: true, onToggle });
    const button = screen.getByTestId('favorite-speaker');

    expect(button).toHaveAttribute('aria-pressed', 'true');

    await click(button);

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('disables while the change is saving', () => {
    setup({ isFavorited: true, isLoading: true });

    expect(screen.getByTestId('favorite-speaker')).toBeDisabled();
  });
});
