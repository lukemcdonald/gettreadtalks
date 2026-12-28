import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { render, screen } from '@/test';

import { AuthCardForm } from './auth-card-form';
import { AuthEmailField } from './auth-email-field';

const schema = z.object({ email: z.email('Please enter a valid email.') });

function EmailForm() {
  const form = useForm({
    defaultValues: { email: '' },
    resolver: zodResolver(schema),
  });

  return (
    <AuthCardForm isSubmitting={false} onSubmit={form.handleSubmit(vi.fn())}>
      <AuthEmailField
        error={form.formState.errors.email}
        register={form.register('email')}
      />
      <button type="submit">Sign In</button>
    </AuthCardForm>
  );
}

describe('AuthCardForm', () => {
  it('shows a message when the email is malformed', async () => {
    const { click, type } = render(<EmailForm />);

    await type(screen.getByRole('textbox'), 'not-an-email');
    await click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText(/valid email/iu)).toBeVisible();
  });
});
