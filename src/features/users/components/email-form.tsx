'use client';

import { useStartChangeEmail } from '@convex-dev/auth/methods/email-password/react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import {
  Button,
  Fieldset,
  FormError,
  PasswordField,
  TextField,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { formatAuthError } from '@/services/auth/config';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

interface EmailFormValues {
  currentPassword: string;
  email: string;
}

interface EmailFormProps {
  currentEmail: string;
}

export function EmailForm({ currentEmail }: EmailFormProps) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<EmailFormValues>({
    defaultValues: { currentPassword: '', email: currentEmail },
  });
  const { pending, startChangeEmail } = useStartChangeEmail(api.auth);

  const watchedEmail = useWatch({ control: form.control, name: 'email' });
  const hasChanged = watchedEmail !== currentEmail;

  async function onSubmit(values: EmailFormValues) {
    const result = await startChangeEmail({
      currentPassword: values.currentPassword,
      newEmail: values.email,
    });

    if (result.success) {
      setSentTo(values.email);
      form.reset({ currentPassword: '', email: currentEmail });
      return;
    }

    form.setError('root', { message: formatAuthError(result.userError) });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <Fieldset disabled={pending}>
        <FormError error={form.formState.errors.root} />
        {sentTo && (
          <output className="block text-sm">
            Check <strong>{sentTo}</strong> for a link to confirm your new
            address. Open it in this browser. Until then, your email stays{' '}
            {currentEmail}.
          </output>
        )}
        <TextField
          control={form.control}
          label="Email address"
          name="email"
          rules={{
            pattern: {
              message: 'Please enter a valid email address.',
              value: EMAIL_PATTERN,
            },
            required: 'Email address is required.',
          }}
          type="email"
        />
        {hasChanged && (
          <PasswordField
            control={form.control}
            label="Current password"
            name="currentPassword"
            required
            rules={{ required: 'Current password is required.' }}
          />
        )}
      </Fieldset>
      {hasChanged && (
        <div className="mt-4">
          <Button loading={pending} size="sm" type="submit">
            Update email
          </Button>
        </div>
      )}
    </form>
  );
}
