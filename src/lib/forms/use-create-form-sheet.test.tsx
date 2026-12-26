import { Activity } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { render, screen } from '@/test';

import { useCreateFormSheet } from './use-create-form-sheet';

function CreateForm({
  closeOnSuccess,
  onSuccess,
}: {
  closeOnSuccess?: boolean;
  onSuccess: () => void;
}) {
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
  onSuccess,
  visible,
}: {
  closeOnSuccess?: boolean;
  onSuccess: () => void;
  visible: boolean;
}) {
  return (
    <Activity mode={visible ? 'visible' : 'hidden'}>
      <CreateForm closeOnSuccess={closeOnSuccess} onSuccess={onSuccess} />
    </Activity>
  );
}

describe('useCreateFormSheet', () => {
  it.each([true, false])(
    'opens empty again after a create (closeOnSuccess: %s)',
    async (closeOnSuccess) => {
      const created = Promise.withResolvers<undefined>();
      const props = {
        closeOnSuccess,
        onSuccess: () => created.resolve(undefined),
      };
      const { rerender, ...user } = render(<Harness {...props} visible />);

      await user.type(screen.getByRole('textbox'), 'The Cross');
      await user.click(screen.getByRole('button', { name: 'Create' }));
      await created.promise;

      rerender(<Harness {...props} visible={false} />);
      rerender(<Harness {...props} visible />);

      expect(screen.getByRole('textbox')).toHaveValue('');
    }
  );
});
