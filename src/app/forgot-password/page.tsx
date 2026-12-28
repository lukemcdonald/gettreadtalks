import { AuthPageLayout } from '@/components/layouts';
import { ForgotPasswordForm } from '@/features/users/components/forgot-password-form';

export default function ForgotPasswordPage() {
  return (
    <AuthPageLayout
      description="Enter your email and we'll send you a reset link."
      title="Forgot password"
    >
      <ForgotPasswordForm />
    </AuthPageLayout>
  );
}
