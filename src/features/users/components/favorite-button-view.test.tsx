/// <reference types="vitest/globals" />

import type { ComponentProps } from 'react';

import { describe, expect, it, render, screen } from '@/test';

import { FavoriteButtonView } from './favorite-button-view';

type FavoriteButtonProps = ComponentProps<typeof FavoriteButtonView>;

describe('FavoriteButtonView', () => {
  function setup(props: Partial<FavoriteButtonProps> = {}) {
    return render(
      <FavoriteButtonView
        entity="talk"
        isFavorited={false}
        isLoading={false}
        onToggle={vi.fn()}
        {...props}
      />
    );
  }

  it.each([
    { isFavorited: false, pressed: 'false' },
    { isFavorited: true, pressed: 'true' },
  ])(
    'shows pressed=$pressed and toggles on click when isFavorited is $isFavorited',
    async ({ isFavorited, pressed }) => {
      const onToggle = vi.fn();
      const { click } = setup({ isFavorited, onToggle });
      const button = screen.getByTestId('favorite-talk');

      expect(button).toHaveAttribute('aria-pressed', pressed);

      await click(button);

      expect(onToggle).toHaveBeenCalledTimes(1);
    }
  );

  it('disables while the change is saving', () => {
    setup({ isFavorited: true, isLoading: true });

    expect(screen.getByTestId('favorite-talk')).toBeDisabled();
  });
});
