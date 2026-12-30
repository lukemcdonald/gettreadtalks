import { render, screen } from '@/test';

import { ListRemoveButton } from './list-remove-button';

describe('ListRemoveButton', () => {
  it('shows its label as a tooltip on keyboard focus', async () => {
    const { tab } = render(
      <ListRemoveButton icon="x" label="Remove talk" onRemove={vi.fn()} />
    );

    await tab();

    expect(screen.getByRole('button', { name: 'Remove talk' })).toHaveFocus();
    expect(await screen.findByText('Remove talk')).toBeVisible();
  });
});
