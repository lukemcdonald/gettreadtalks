import { PageContainer } from '@/components/page-container';
import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Separator,
} from '@/components/ui';
import { deleteAccount } from '@/features/users/actions/delete-account';
import { DeleteAccountForm } from '@/features/users/components/delete-account-form';
import { EmailForm } from '@/features/users/components/email-form';
import { PasswordForm } from '@/features/users/components/password-form';
import { ProfileForm } from '@/features/users/components/profile-form';
import { getCurrentUser } from '@/services/auth/server';

export default async function AccountPage() {
  const user = await getCurrentUser();

  return (
    <>
      <PageHeader
        description="Update your profile, email, and password."
        title="Settings"
      />
      <PageContainer width="narrow">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Profile settings</CardTitle>
              <CardDescription>
                Update the name and email associated with your account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ProfileForm currentName={user?.name ?? ''} />
            </CardContent>

            <Separator className="bg-input" />

            <CardHeader>
              <CardTitle>Email settings</CardTitle>
              <CardDescription>
                Manage the email address associated with your account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <EmailForm currentEmail={user?.email ?? ''} />
            </CardContent>

            <Separator className="bg-input" />

            <CardHeader>
              <CardTitle>Password settings</CardTitle>
              <CardDescription>
                Update the password associated with your account.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PasswordForm />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Delete your account</CardTitle>
              <CardDescription>
                Once you delete your account, you will lose all data associated
                with it.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DeleteAccountForm deleteAccountAction={deleteAccount} />
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    </>
  );
}
