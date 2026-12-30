'use client';

import type { UseFormReturn } from 'react-hook-form';

import { useSignUpWithEmailPassword } from '@convex-dev/auth/methods/email-password/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui';
import { Link } from '@/components/ui/link';
import { api } from '@/convex/_generated/api';
import {
  AuthCardForm,
  AuthEmailField,
  AuthFormActions,
  AuthFormError,
  AuthPasswordField,
} from '@/features/users/components/auth-form';
import { EmailLinkSent } from '@/features/users/components/email-link-sent';
import { newPasswordSchema } from '@/features/users/schemas/password-form';
import { saveSignUpRedirect } from '@/features/users/utils';
import { buildPathQuery } from '@/lib/entities/paths';
import { formatAuthError } from '@/services/auth/config';
import { getSafeRedirect } from '@/utils';

const registerFormSchema = z.object({
  email: z.email('Please enter a valid email.'),
  password: newPasswordSchema,
});

type RegisterFormData = z.infer<typeof registerFormSchema>;

type SignUp = ReturnType<typeof useSignUpWithEmailPassword>['signUp'];

async function submitRegister(
  form: UseFormReturn<RegisterFormData>,
  redirectTo: string,
  setSentTo: (email: string) => void,
  signUp: SignUp,
  values: RegisterFormData
) {
  const result = await signUp(values);

  if (result.success) {
    saveSignUpRedirect(redirectTo);
    setSentTo(values.email);
    return;
  }

  form.setError('root', { message: formatAuthError(result.userError) });
}

export function RegisterForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const redirectTo = getSafeRedirect(searchParams.get('redirect'));
  const form = useForm<RegisterFormData>({
    defaultValues: {
      email: '',
      password: '',
    },
    resolver: zodResolver(registerFormSchema),
  });
  const { pending, signUp } = useSignUpWithEmailPassword(api.auth);
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit((values) =>
    submitRegister(form, redirectTo, setSentTo, signUp, values)
  );

  if (sentTo) {
    return (
      <EmailLinkSent email={sentTo}>
        <AuthFormError error={errors.root} />
        <Button
          loading={pending}
          onClick={() => submit()}
          size="sm"
          variant="outline"
        >
          Send the link again
        </Button>
      </EmailLinkSent>
    );
  }

  return (
    <AuthCardForm
      error={errors.root}
      isSubmitting={isSubmitting}
      onSubmit={submit}
    >
      <AuthEmailField error={errors.email} register={form.register('email')} />
      <AuthPasswordField
        autoComplete="new-password"
        error={errors.password}
        register={form.register('password')}
      />
      <AuthFormActions
        isSubmitting={isSubmitting}
        label="Create Account"
        testId="sign-up-submit"
      >
        <p className="text-muted-foreground text-center text-sm">
          Already have an account?{' '}
          <Link
            className="text-foreground hover:underline"
            href={`/login${buildPathQuery({ redirect: searchParams.get('redirect') ?? undefined })}`}
          >
            Sign in
          </Link>
        </p>
      </AuthFormActions>
    </AuthCardForm>
  );
}
