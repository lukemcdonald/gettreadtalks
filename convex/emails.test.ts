import { register as registerResend } from '@convex-dev/resend/test';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '../src/test/msw';
import { components, internal } from './_generated/api';
import { resend } from './emails';
import { createConvexTest } from './test.setup';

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

describe('checkSendResult', () => {
  it('reports a rejected email without the address', async () => {
    const reports: string[] = [];
    vi.stubEnv('SENTRY_DSN', 'https://key@sentry.example.test/1');
    server.use(
      http.post(
        'https://sentry.example.test/api/1/envelope/',
        async ({ request }) => {
          reports.push(await request.text());

          return new HttpResponse();
        }
      )
    );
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
          // oxlint-disable-next-line require-await -- the client expects a promise
          async () => 'resend_1'
        )
    );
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
