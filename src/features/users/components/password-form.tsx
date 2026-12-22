'use client';

import type { PasswordFormData } from '@/features/users/schemas/password-form';
import type { ReactMutation } from 'convex/react';
import type { Control, UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from 'convex/react';
import { useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { Button, Fieldset, PasswordField } from '@/components/ui';
import { toastManager } from '@/components/ui/primitives/toast';
import { api } from '@/convex/_generated/api';
import { NewPasswordFields } from '@/features/users/components/auth-form';
import { passwordFormSchema } from '@/features/users/schemas/password-form';
import { formatAuthError } from '@/services/auth/config';

function usePasswordsMatch(control: Control<PasswordFormData>) {
  const confirmPassword = useWatch({ control, name: 'confirmPassword' });
  const newPassword = useWatch({ control, name: 'newPassword' });

  return newPassword.length > 0 && newPassword === confirmPassword;
}

type ChangePassword = ReactMutation<typeof api.auth.changePassword>;

async function submitPasswordUpdate(
  changePassword: ChangePassword,
  form: UseFormReturn<PasswordFormData>,
  values: PasswordFormData
) {
  const result = await changePassword({
    currentPassword: values.currentPassword,
    newPassword: values.newPassword,
    signOutOtherSessions: true,
  }).catch((error: unknown) => ({
    success: false as const,
    userError: { cause: error, error: 'OTHER_ERROR' as const },
  }));

  if (result.success) {
    toastManager.add({
      description:
        'Your password has been changed. Other devices were signed out.',
      title: 'Password updated',
      type: 'success',
    });
    form.reset();
    return;
  }

  toastManager.add({
    description: formatAuthError(result.userError),
    title: 'Failed to update password',
    type: 'error',
  });
}

export function PasswordForm() {
  const [isPending, startTransition] = useTransition();
  const form = useForm<PasswordFormData>({
    defaultValues: {
      confirmPassword: '',
      currentPassword: '',
      newPassword: '',
    },
    mode: 'onTouched',
    resolver: zodResolver(passwordFormSchema),
  });
  const changePassword = useMutation(api.auth.changePassword);
  const passwordsMatch = usePasswordsMatch(form.control);

  return (
    <form
      onSubmit={form.handleSubmit((values) => {
        startTransition(async () => {
          await submitPasswordUpdate(changePassword, form, values);
        });
      })}
    >
      <Fieldset disabled={isPending}>
        <NewPasswordFields control={form.control} />
        {passwordsMatch && (
          <PasswordField
            control={form.control}
            label="Current password"
            name="currentPassword"
            required
          />
        )}
      </Fieldset>
      {passwordsMatch && (
        <div className="mt-4">
          <Button loading={isPending} size="sm" type="submit">
            Update password
          </Button>
        </div>
      )}
    </form>
  );
}
