'use client';

import type { CompletePasswordRecoveryState } from '@convex-dev/auth/methods/email-password/react';
import type { UseFormReturn } from 'react-hook-form';

import { useCompletePasswordRecovery } from '@convex-dev/auth/methods/email-password/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import {
  AuthPageForm,
  NewPasswordFields,
} from '@/features/users/components/auth-form';
import { EmailLinkStatus } from '@/features/users/components/email-link-status';
import { newPasswordSchema } from '@/features/users/schemas/password-form';
import { formatAuthError } from '@/services/auth/config';

const resetPasswordSchema = z
  .object({
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    newPassword: newPasswordSchema,
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords must match.',
    path: ['confirmPassword'],
  });

type ResetPasswordData = z.infer<typeof resetPasswordSchema>;

type ReadyState = Extract<CompletePasswordRecoveryState, { status: 'ready' }>;

async function submitResetPassword(
  completePasswordRecovery: ReadyState['completePasswordRecovery'],
  form: UseFormReturn<ResetPasswordData>,
  values: ResetPasswordData
) {
  const result = await completePasswordRecovery({
    newPassword: values.newPassword,
  });

  if (result.status === 'error') {
    form.setError('root', { message: formatAuthError(result.userError) });
  }
}

function NewPasswordForm({ state }: { state: ReadyState }) {
  const form = useForm<ResetPasswordData>({
    defaultValues: { confirmPassword: '', newPassword: '' },
    mode: 'onTouched',
    resolver: zodResolver(resetPasswordSchema),
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <AuthPageForm
      error={errors.root}
      footer={
        <Button loading={isSubmitting} type="submit">
          Reset password
        </Button>
      }
      isSubmitting={isSubmitting}
      onSubmit={form.handleSubmit((values) =>
        submitResetPassword(state.completePasswordRecovery, form, values)
      )}
    >
      <NewPasswordFields control={form.control} />
    </AuthPageForm>
  );
}

export function ResetPasswordForm({ emailCode }: { emailCode: string }) {
  const state = useCompletePasswordRecovery(api.auth, { emailCode });

  useEffect(() => {
    if (state.status === 'complete') {
      // Full reload so server components read the new auth cookies.
      window.location.assign('/account');
    }
  }, [state.status]);

  if (state.status === 'ready') {
    return <NewPasswordForm state={state} />;
  }

  return (
    <EmailLinkStatus
      restartHref="/forgot-password"
      restartLabel="Request a new reset link"
      userError={state.status === 'error' ? state.userError : undefined}
    />
  );
}
