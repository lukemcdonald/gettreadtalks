import { describe, expect, it, render, screen } from '@/test';

import { ActionsGroup } from './actions-group';

describe('ActionsGroup', () => {
  it('disables a loading primary button and the menu trigger', () => {
    render(
      <ActionsGroup
        menuItems={[{ label: 'Delete', onClick: () => {} }]}
        primaryAction={{ label: 'Save', loading: true }}
      />
    );

    expect(screen.getByRole('button', { name: /Save/u })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'More actions' })).toBeDisabled();
  });

  it('exposes the save state on the primary button', () => {
    render(
      <ActionsGroup
        menuItems={[]}
        primaryAction={{ label: 'Save', saveState: 'dirty' }}
      />
    );

    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute(
      'data-save-state',
      'dirty'
    );
  });

  it('renders menu items in order with descriptions and a destructive delete', async () => {
    const { click } = render(
      <ActionsGroup
        menuItems={[
          {
            description: 'Moves the talk back to draft',
            label: 'Unpublish',
            onClick: () => {},
          },
          { label: 'Suggest', onClick: () => {} },
          {
            label: 'Delete',
            onClick: () => {},
            separator: true,
            variant: 'destructive',
          },
        ]}
        primaryAction={{ label: 'Save' }}
      />
    );

    await click(screen.getByRole('button', { name: 'More actions' }));

    const items = screen.getAllByRole('menuitem');

    expect(items.map((item) => item.textContent)).toEqual([
      'UnpublishMoves the talk back to draft',
      'Suggest',
      'Delete',
    ]);
    expect(items[2]).toHaveAttribute('data-variant', 'destructive');
  });
});
