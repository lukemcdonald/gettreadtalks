'use client';

import type { UseFormReturn } from 'react-hook-form';

import { useSignInWithEmailPassword } from '@convex-dev/auth/methods/email-password/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Link } from '@/components/ui/link';
import { api } from '@/convex/_generated/api';
import {
  AuthCardForm,
  AuthEmailField,
  AuthFormActions,
  AuthPasswordField,
} from '@/features/users/components/auth-form';
import { buildPathQuery } from '@/lib/entities/paths';
import { track, waitForAnalytics } from '@/services/analytics';
import { formatAuthError } from '@/services/auth/config';
import { getSafeRedirect } from '@/utils';

const loginFormSchema = z.object({
  email: z.email('Please enter a valid email.'),
  password: z.string().min(1, 'Password is required.'),
});

type LoginFormData = z.infer<typeof loginFormSchema>;

type SignIn = ReturnType<typeof useSignInWithEmailPassword>['signIn'];

async function submitLogin(
  form: UseFormReturn<LoginFormData>,
  redirectTo: string,
  signIn: SignIn,
  { email, password }: LoginFormData
) {
  const result = await signIn({ email, password });

  if (result.status === 'complete') {
    await waitForAnalytics(track('signed_in'));
    // Full reload so server components read the new auth cookies.
    window.location.assign(redirectTo);
    return;
  }

  form.setError('root', { message: formatAuthError(result.userError) });
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = getSafeRedirect(searchParams.get('redirect'));
  const form = useForm<LoginFormData>({
    defaultValues: {
      email: searchParams.get('email') || '',
      password: '',
    },
    resolver: zodResolver(loginFormSchema),
  });
  const { signIn } = useSignInWithEmailPassword(api.auth);
  const { errors, isSubmitting } = form.formState;

  return (
    <AuthCardForm
      error={errors.root}
      isSubmitting={isSubmitting}
      onSubmit={form.handleSubmit((values) =>
        submitLogin(form, redirectTo, signIn, values)
      )}
    >
      <AuthEmailField error={errors.email} register={form.register('email')} />
      <AuthPasswordField
        autoComplete="current-password"
        error={errors.password}
        register={form.register('password')}
      >
        <div className="flex justify-end">
          <Link
            className="text-muted-foreground text-sm hover:underline"
            href="/forgot-password"
          >
            Forgot password?
          </Link>
        </div>
      </AuthPasswordField>
      <AuthFormActions
        isSubmitting={isSubmitting}
        label="Sign In"
        testId="sign-in-submit"
      >
        <p className="text-muted-foreground text-center text-sm">
          Don&apos;t have an account?{' '}
          <Link
            className="text-foreground hover:underline"
            href={`/register${buildPathQuery({ redirect: searchParams.get('redirect') ?? undefined })}`}
          >
            Create one
          </Link>
        </p>
      </AuthFormActions>
    </AuthCardForm>
  );
}
