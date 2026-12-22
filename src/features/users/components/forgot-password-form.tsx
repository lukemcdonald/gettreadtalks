'use client';

import type { UseFormReturn } from 'react-hook-form';

import { useStartPasswordRecovery } from '@convex-dev/auth/methods/email-password/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button, TextField } from '@/components/ui';
import { Link } from '@/components/ui/link';
import { api } from '@/convex/_generated/api';
import { AuthPageForm } from '@/features/users/components/auth-form';
import { EmailLinkSent } from '@/features/users/components/email-link-sent';
import { formatAuthError } from '@/services/auth/config';

const forgotPasswordSchema = z.object({
  email: z.email('Please enter a valid email address.'),
});

type ForgotPasswordData = z.infer<typeof forgotPasswordSchema>;

type StartPasswordRecovery = ReturnType<
  typeof useStartPasswordRecovery
>['startPasswordRecovery'];

async function submitForgotPassword(
  form: UseFormReturn<ForgotPasswordData>,
  setSentTo: (email: string) => void,
  startPasswordRecovery: StartPasswordRecovery,
  values: ForgotPasswordData
) {
  const result = await startPasswordRecovery({ email: values.email });

  if (result.success) {
    setSentTo(result.sentTo);
    return;
  }

  form.setError('root', { message: formatAuthError(result.userError) });
}

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<ForgotPasswordData>({
    defaultValues: {
      email: '',
    },
    mode: 'onTouched',
    resolver: zodResolver(forgotPasswordSchema),
  });
  const { startPasswordRecovery } = useStartPasswordRecovery(api.auth);
  const { errors, isSubmitting } = form.formState;

  if (sentTo) {
    return (
      <EmailLinkSent email={sentTo}>
        <Link
          className="text-muted-foreground text-sm hover:underline"
          href="/login"
        >
          Back to login
        </Link>
      </EmailLinkSent>
    );
  }

  return (
    <AuthPageForm
      error={errors.root}
      footer={
        <div className="flex items-center gap-4">
          <Button loading={isSubmitting} type="submit">
            Send reset link
          </Button>
          <Link
            className="text-muted-foreground text-sm hover:underline"
            href="/login"
          >
            Back to login
          </Link>
        </div>
      }
      isSubmitting={isSubmitting}
      onSubmit={form.handleSubmit((values) =>
        submitForgotPassword(form, setSentTo, startPasswordRecovery, values)
      )}
    >
      <TextField
        control={form.control}
        label="Email address"
        name="email"
        placeholder="name@example.com"
        required
        type="email"
      />
    </AuthPageForm>
  );
}
