import { register as registerResend } from '@convex-dev/resend/test';

import { components, internal } from './_generated/api';
import { resend } from './emails';
import { createConvexTest, serveSentry } from './test.setup';

describe('sendWelcomeEmail', () => {
  it('skips non-resend.dev recipients in test mode without throwing', async () => {
    const t = createConvexTest();

    await expect(
      t.action(internal.emails.sendWelcomeEmail, {
        email: 'person@example.com',
        name: 'Pat',
        userId: 'user_1',
      })
    ).resolves.toBeNull();
  });
});

async function sendTestEmail() {
  const t = createConvexTest();
  registerResend(t);
  const emailId = await t.run(
    async (ctx) =>
      await resend.sendEmailManually(
        ctx,
        {
          from: 'site@example.test',
          subject: 'Welcome',
          to: 'person@example.test',
        },
        () => Promise.resolve('resend_1')
      )
  );

  return { emailId, t };
}

describe('checkSendResult', () => {
  it('stops checking once Resend has accepted the email', async () => {
    const { emailId, t } = await sendTestEmail();

    await t.action(internal.emails.checkSendResult, {
      emailId,
      kind: 'welcome',
      startedAt: Date.now(),
    });

    const scheduled = await t.run(
      async (ctx) => await ctx.db.system.query('_scheduled_functions').collect()
    );

    expect(scheduled).toEqual([]);
  });

  it('reports a rejected email without the address', async () => {
    const reports = serveSentry();
    const { emailId, t } = await sendTestEmail();
    await t.mutation(components.resend.lib.updateManualEmail, {
      emailId,
      errorMessage: 'Invalid recipient: person@example.test',
      status: 'failed',
    });

    await t.action(internal.emails.checkSendResult, {
      emailId,
      kind: 'welcome',
      startedAt: Date.now(),
    });

    expect(reports).toHaveLength(1);
    expect(reports[0]).toContain('Invalid recipient: [redacted]');
    expect(reports[0]).not.toContain('person@example.test');
  });
});
