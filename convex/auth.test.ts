import { sessionIdentity } from '@convex-dev/auth/test';
import { describe, expect, it } from 'vitest';

import { api, components } from './_generated/api';
import { createConvexTest, readEmailedCode, TEST_PASSWORD } from './test.setup';

const EMAIL = 'welcome-signup@example.com';

function createClient() {
  const t = createConvexTest();

  return { client: t.withRequestMetadata({ ip: '203.0.113.1' }), t };
}

async function listWelcomeJobs(t: ReturnType<typeof createConvexTest>) {
  const scheduled = await t.run(
    async (ctx) => await ctx.db.system.query('_scheduled_functions').collect()
  );

  return scheduled.filter((job) => job.name.includes('sendWelcomeEmail'));
}

async function signUp(
  t: ReturnType<typeof createConvexTest>,
  client: ReturnType<typeof createClient>['client']
) {
  const started = await client.mutation(api.auth.signUpWithEmailPassword, {
    email: EMAIL,
    password: TEST_PASSWORD,
  });

  if (!started.success) {
    throw new Error(started.userError.error);
  }

  return started.browserSecret;
}

describe('email and password sign-up', () => {
  it('creates one user without a session until the emailed link is opened', async () => {
    const { client, t } = createClient();

    await signUp(t, client);

    const { sessions, users } = await t.run(async (ctx) => {
      const rows = await ctx.db.query('users').collect();
      const userSessions = await ctx.runQuery(
        components.auth.public.listSessions,
        { userId: rows[0]?._id ?? '' }
      );

      return { sessions: userSessions, users: rows };
    });

    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ role: 'user' });
    expect(sessions).toEqual([]);
    expect(await listWelcomeJobs(t)).toEqual([]);
  });

  it('signs in from the link and schedules the welcome email once', async () => {
    const { client, t } = createClient();
    const browserSecret = await signUp(t, client);

    const completed = await client.mutation(
      api.auth.completeSignUpWithEmailPassword,
      { browserSecret, emailCode: await readEmailedCode(t, EMAIL) }
    );

    expect(completed.status).toBe('complete');

    const welcomeJobs = await listWelcomeJobs(t);
    expect(welcomeJobs).toHaveLength(1);
    expect(welcomeJobs[0]?.args[0]).toMatchObject({
      email: EMAIL,
      name: 'welcome-signup',
    });

    const signedIn = await client.mutation(api.auth.signInWithEmailPassword, {
      email: EMAIL,
      password: TEST_PASSWORD,
    });

    expect(signedIn.status).toBe('complete');
    expect(await listWelcomeJobs(t)).toHaveLength(1);
  });

  it('signs the session out', async () => {
    const { client, t } = createClient();
    const browserSecret = await signUp(t, client);
    const completed = await client.mutation(
      api.auth.completeSignUpWithEmailPassword,
      { browserSecret, emailCode: await readEmailedCode(t, EMAIL) }
    );

    if (completed.status !== 'complete') {
      throw new Error(completed.userError.error);
    }

    const asUser = t.withIdentity(sessionIdentity(completed.tokens));
    expect(await asUser.query(api.users.getCurrentUser, {})).toMatchObject({
      email: EMAIL,
    });

    await t.mutation(api.auth.signOut, {
      refreshToken: completed.tokens.refreshToken,
    });

    expect(await asUser.query(api.users.getCurrentUser, {})).toBe(null);
  });
});

describe('password recovery', () => {
  it('sets the new password from the emailed link and signs in', async () => {
    const { client, t } = createClient();
    const signUpSecret = await signUp(t, client);
    await client.mutation(api.auth.completeSignUpWithEmailPassword, {
      browserSecret: signUpSecret,
      emailCode: await readEmailedCode(t, EMAIL),
    });

    const started = await client.mutation(api.auth.startPasswordRecovery, {
      email: EMAIL,
    });

    if (!started.success) {
      throw new Error(started.userError.error);
    }

    const newPassword = 'a-brand-new-password';
    const completed = await client.mutation(api.auth.completePasswordRecovery, {
      browserSecret: started.browserSecret,
      emailCode: await readEmailedCode(t, EMAIL),
      newPassword,
    });

    expect(completed.status).toBe('complete');

    const oldPassword = await client.mutation(
      api.auth.signInWithEmailPassword,
      { email: EMAIL, password: TEST_PASSWORD }
    );
    const signedIn = await client.mutation(api.auth.signInWithEmailPassword, {
      email: EMAIL,
      password: newPassword,
    });

    expect(oldPassword.status).toBe('error');
    expect(signedIn.status).toBe('complete');
  });
});
