import { describe, expect, it, render, screen, vi } from '@/test';

import { ContentDeleteDialog } from './content-delete-dialog';

function renderDialog(contentTitle?: string) {
  const onDelete = vi.fn();
  const view = render(
    <ContentDeleteDialog
      contentTitle={contentTitle}
      contentType="talk"
      isDeleting={false}
      onDelete={onDelete}
      onOpenChange={vi.fn()}
      open
    />
  );

  return { ...view, onDelete };
}

describe('ContentDeleteDialog', () => {
  it('holds Delete until the exact title is typed', async () => {
    const { click, onDelete, type } = renderDialog('The Cross');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });

    expect(deleteButton).toBeDisabled();

    await type(screen.getByLabelText(/Type The Cross to confirm/u), 'The Cro');

    expect(deleteButton).toBeDisabled();

    await type(screen.getByTestId('delete-confirm-input'), 'ss');
    await click(deleteButton);

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('asks for "delete" when the content has no title', async () => {
    const { onDelete, type } = renderDialog();

    await type(
      screen.getByLabelText(/Type delete to confirm/u),
      'delete{Enter}'
    );

    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
