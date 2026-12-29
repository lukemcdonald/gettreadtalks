import type { ActionResult } from '@/lib/forms/types';

import { waitFor } from '@testing-library/react';

import { captureException } from '@/services/errors/client';
import { render, screen, within } from '@/test';

import { DeleteAccountForm } from './delete-account-form';

vi.mock('@/services/errors/client', { spy: true });

describe('DeleteAccountForm', () => {
  async function openDialog(
    deleteAccountAction: () => Promise<ActionResult<null>>
  ) {
    const calls: unknown[][] = [];
    const view = render(
      <DeleteAccountForm
        deleteAccountAction={async (...args) => {
          calls.push(args);
          return await deleteAccountAction();
        }}
      />
    );
    const [trigger] = screen.getAllByRole('button', { name: 'Delete Account' });

    await view.click(trigger);

    return {
      ...view,
      calls,
      dialog: await screen.findByRole('alertdialog'),
    };
  }

  it('sends the password from the confirm dialog and shows the server error', async () => {
    const { calls, click, dialog, type } = await openDialog(() =>
      Promise.resolve({
        errors: { _form: 'Could not delete this account.' },
        success: false,
      })
    );

    await type(within(dialog).getByLabelText(/^Password/u), 'correct-horse');
    await click(within(dialog).getByRole('button', { name: 'Delete Account' }));

    expect(
      await screen.findByText('Could not delete this account.')
    ).toBeVisible();
    expect(calls).toEqual([[{ password: 'correct-horse' }]]);
  });

  it('attaches a password rejection to the password field', async () => {
    const { click, dialog, type } = await openDialog(() =>
      Promise.resolve({
        errors: { password: 'Check your password and try again.' },
        success: false,
      })
    );
    const password = within(dialog).getByLabelText(/^Password/u);

    await type(password, 'wrong-password');
    await click(within(dialog).getByRole('button', { name: 'Delete Account' }));

    expect(
      await within(dialog).findByText('Check your password and try again.')
    ).toBeVisible();
    expect(password).toHaveAccessibleDescription(
      'Check your password and try again.'
    );
  });

  it('shows a plain message and reports once when deleting throws', async () => {
    const failure = new Error('fetch failed: ECONNRESET');
    const { click, dialog, type } = await openDialog(() =>
      Promise.reject(failure)
    );

    await type(within(dialog).getByLabelText(/^Password/u), 'correct-horse');
    await click(within(dialog).getByRole('button', { name: 'Delete Account' }));

    expect(
      await within(dialog).findByText('Something went wrong. Please try again.')
    ).toBeVisible();
    expect(screen.queryByText(/ECONNRESET/u)).not.toBeInTheDocument();
    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      failure,
      expect.objectContaining({ fingerprint: ['auth', 'deleteAccount'] })
    );
  });

  it('clears the password and error when the dialog is closed and reopened', async () => {
    const { click, dialog, type } = await openDialog(() =>
      Promise.resolve({
        errors: { _form: 'Could not delete this account.' },
        success: false,
      })
    );
    const password = within(dialog).getByLabelText(/^Password/u);

    await type(password, 'stale-password');
    await click(within(dialog).getByRole('button', { name: 'Delete Account' }));
    expect(
      await screen.findByText('Could not delete this account.')
    ).toBeVisible();

    await click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    const [trigger] = screen.getAllByRole('button', { name: 'Delete Account' });
    await click(trigger);

    const reopened = await screen.findByRole('alertdialog');
    expect(within(reopened).getByLabelText(/^Password/u)).toHaveValue('');
    expect(
      screen.queryByText('Could not delete this account.')
    ).not.toBeInTheDocument();
  });
});
