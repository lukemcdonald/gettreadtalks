interface EmailTemplateProps {
  email: string;
}

export type WelcomeEmailProps = EmailTemplateProps & {
  name: string;
  siteUrl: string;
};
