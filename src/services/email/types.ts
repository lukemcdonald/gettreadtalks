export interface EmailTemplateProps {
  email: string;
}

export type PasswordResetEmailProps = EmailTemplateProps & {
  resetUrl: string;
  token: string;
};

export type WelcomeEmailProps = EmailTemplateProps & {
  name: string;
  siteUrl: string;
};
