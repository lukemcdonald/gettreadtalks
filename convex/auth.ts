import { setupEmailPassword } from '@convex-dev/auth/methods/email-password/server';
import { setupConvexAuth } from '@convex-dev/auth/server';

import { site } from '../src/configs/site';
import { components, internal } from './_generated/api';
import { env } from './_generated/server';

const SITE_URL = (env.SITE_URL || site.url).replace(/\/$/u, '');

const auth = setupConvexAuth({ component: components.auth });

export const { isAuthenticated, refreshSession, signOut } = auth;

export const {
  changePassword,
  checkPasswordRecovery,
  completeChangeEmail,
  completePasswordRecovery,
  completeSignUpWithEmailPassword,
  signInWithEmailPassword,
  signUpWithEmailPassword,
  startChangeEmail,
  startPasswordRecovery,
} = setupEmailPassword(auth, {
  component: components.authEmail,
  emailSender: {
    apiKey: env.RESEND_API_KEY ?? '',
    from: `${site.name} <${env.SENDER_EMAIL ?? 'delivered@resend.dev'}>`,
    kind: 'resend',
    sendEmail: components.resend.lib.sendEmail,
  },
  passwordComponent: components.authPassword,
  urls: {
    changeEmail: `${SITE_URL}/confirm-email-change`,
    recovery: `${SITE_URL}/reset-password`,
    signUp: `${SITE_URL}/validate-email`,
  },
}).attachUserCallbacks({
  createUser: internal.model.users.callbacks.createUser,
  onSignIn: internal.model.users.callbacks.onSignIn,
});
