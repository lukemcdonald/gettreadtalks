import { AuthPageLayout } from '@/components/layouts';
import { RegisterForm } from '@/features/users/components/register-form';

export default function RegisterPage() {
  return (
    <AuthPageLayout
      description="Create a free account to save your favorite content."
      title="Create Account"
    >
      <RegisterForm />
    </AuthPageLayout>
  );
}
