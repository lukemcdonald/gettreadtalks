'use client';

import type { ResetPasswordData } from '@/features/users/schemas/password-form';
import type { CompletePasswordRecoveryState } from '@convex-dev/auth/methods/email-password/react';

import { useCompletePasswordRecovery } from '@convex-dev/auth/methods/email-password/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import {
  AuthPageForm,
  NewPasswordFields,
} from '@/features/users/components/auth-form';
import { EmailLinkStatus } from '@/features/users/components/email-link-status';
import { resetPasswordSchema } from '@/features/users/schemas/password-form';
import { formatAuthError } from '@/services/auth/config';

type ReadyState = Extract<CompletePasswordRecoveryState, { status: 'ready' }>;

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
      onSubmit={form.handleSubmit(async ({ newPassword }) => {
        const result = await state.completePasswordRecovery({ newPassword });

        if (result.status === 'error') {
          form.setError('root', { message: formatAuthError(result.userError) });
        }
      })}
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
