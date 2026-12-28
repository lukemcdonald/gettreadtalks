import { Activity } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { render, screen } from '@/test';

import { useCreateFormSheet } from './use-create-form-sheet';

function CreateForm({ onSuccess }: { onSuccess: () => void }) {
  const form = useForm({ defaultValues: { title: '' } });
  const { handleSubmit } = useCreateFormSheet({
    form,
    onOpenChange: vi.fn(),
    onSuccess,
    // Navigation hides an open sheet with Activity.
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
  onSuccess,
  visible,
}: {
  onSuccess: () => void;
  visible: boolean;
}) {
  return (
    <Activity mode={visible ? 'visible' : 'hidden'}>
      <CreateForm onSuccess={onSuccess} />
    </Activity>
  );
}

describe('useCreateFormSheet', () => {
  it('opens empty again after a create', async () => {
    const created = Promise.withResolvers<undefined>();
    const onSuccess = () => created.resolve(undefined);
    const { rerender, ...user } = render(
      <Harness onSuccess={onSuccess} visible />
    );

    await user.type(screen.getByRole('textbox'), 'The Cross');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await created.promise;

    rerender(<Harness onSuccess={onSuccess} visible={false} />);
    rerender(<Harness onSuccess={onSuccess} visible />);

    expect(screen.getByRole('textbox')).toHaveValue('');
  });
});
