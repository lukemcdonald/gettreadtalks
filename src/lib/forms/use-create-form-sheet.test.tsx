import { Activity } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { describe, expect, it, render, screen, vi, waitFor } from '@/test';

import { useCreateFormSheet } from './use-create-form-sheet';

const onSuccess = vi.fn();

function CreateForm({ closeOnSuccess }: { closeOnSuccess?: boolean }) {
  const form = useForm({ defaultValues: { title: '' } });
  const { handleSubmit } = useCreateFormSheet({
    closeOnSuccess,
    form,
    onOpenChange: vi.fn(),
    onSuccess,
    // Route sheets are always open; navigation hides them with Activity.
    open: true,
    submit: () => Promise.resolve({ data: {}, success: true as const }),
  });

  return (
    <form onSubmit={handleSubmit}>
      <Controller
        control={form.control}
        name="title"
        render={({ field }) => <input aria-label="Title" {...field} />}
      />
      <button type="submit">Create</button>
    </form>
  );
}

function Harness({
  closeOnSuccess,
  visible,
}: {
  closeOnSuccess?: boolean;
  visible: boolean;
}) {
  return (
    <Activity mode={visible ? 'visible' : 'hidden'}>
      <CreateForm closeOnSuccess={closeOnSuccess} />
    </Activity>
  );
}

describe('useCreateFormSheet', () => {
  it.each([true, false])(
    'opens empty again after a create (closeOnSuccess: %s)',
    async (closeOnSuccess) => {
      onSuccess.mockClear();
      const { rerender, ...user } = render(
        <Harness closeOnSuccess={closeOnSuccess} visible />
      );

      await user.type(screen.getByRole('textbox'), 'The Cross');
      await user.click(screen.getByRole('button', { name: 'Create' }));
      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalled();
      });

      rerender(<Harness closeOnSuccess={closeOnSuccess} visible={false} />);
      rerender(<Harness closeOnSuccess={closeOnSuccess} visible />);

      expect(screen.getByRole('textbox')).toHaveValue('');
    }
  );
});
