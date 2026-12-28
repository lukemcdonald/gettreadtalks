import type { Metadata } from 'next';

import { AuthPageLayout } from '@/components/layouts';
import { LoginForm } from '@/features/users/components/login-form';
import { PRIVATE_ROBOTS } from '@/lib/metadata';

export const metadata: Metadata = {
  robots: PRIVATE_ROBOTS,
};

export default function LoginPage() {
  return (
    <AuthPageLayout
      description="Sign in to your account to access your saved content."
      title="Sign In"
    >
      <LoginForm />
    </AuthPageLayout>
  );
}
