/// <reference types="vite/client" />

/** Every Convex test imports its test tools from here. Site tests use `@/test`, which loads React. */

import type { Id } from './_generated/dataModel';

import {
  registerEmail,
  registerResendStub,
  sentEmails,
} from '@convex-dev/auth/components/email/test';
import { registerPassword } from '@convex-dev/auth/components/password/test';
import { registerCore, sessionIdentity } from '@convex-dev/auth/test';
import { register as registerMcp } from '@convex-dev/mcp/test';
import { convexTest } from 'convex-test';
import { http, HttpResponse } from 'msw';

import { server } from '../src/test/msw';
import { api } from './_generated/api';
import { insertClip } from './model/clips/test.factory';
import { insertCollection } from './model/collections/test.factory';
import { insertSpeaker } from './model/speakers/test.factory';
import { insertTalk } from './model/talks/test.factory';
import { insertTalkOnTopic, insertTopic } from './model/topics/test.factory';
import schema from './schema';

export * from './model/affiliateLinks/test.factory';
export * from './model/clips/test.factory';
export * from './model/collections/test.factory';
export * from './model/speakers/test.factory';
export * from './model/talks/test.factory';
export * from './model/topics/test.factory';
export * from './test.mcp';
export * from './test.msw';
export { server } from '../src/test/msw';
export { delay, http, HttpResponse } from 'msw';
export type { JsonBodyType } from 'msw';

const modules = import.meta.glob([
  './**/*.{js,ts}',
  '!./**/*.d.ts',
  '!./**/*.factory.ts',
  '!./**/*.test.ts',
]);

export const TEST_PASSWORD = 'correct-horse-battery';

export function createConvexTest() {
  const t = convexTest(schema, modules);
  registerCore(t);
  registerEmail(t);
  registerPassword(t);
  registerResendStub(t);
  registerMcp(t);

  return t;
}

export type ConvexTest = ReturnType<typeof createConvexTest>;

/** Keeps scheduled functions, such as the transcript fetch a talk write starts, from running and reaching the network. */
export function holdScheduledFunctions() {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });
}

/** Turns Sentry reporting on and collects the text of each report. */
export function serveSentry() {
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

  return reports;
}

/** The `code` of the newest emailed link sent to an address. */
export async function readEmailedCode(t: ConvexTest, email: string) {
  const emails = await sentEmails(t);
  const sent = emails.findLast((row) => row.to.includes(email));
  const code = sent?.text?.match(/[?&]code=(?<code>[^\s&]+)/u)?.groups?.code;

  if (!code) {
    throw new Error(`No emailed link was sent to ${email}.`);
  }

  return decodeURIComponent(code);
}

/**
 * Sign up through Convex Auth, open the emailed link, and return a client
 * that calls as the new session.
 */
export async function signInAs(
  t: ConvexTest,
  params: {
    email: string;
    name?: string;
    role: 'admin' | 'user';
  }
) {
  const { email, name, role } = params;
  // The email component rate limits by client IP, which a test call lacks.
  const client = t.withRequestMetadata({ ip: '203.0.113.1' });
  const signUp = await client.mutation(api.auth.signUpWithEmailPassword, {
    email,
    password: TEST_PASSWORD,
  });

  if (!signUp.success) {
    throw new Error(`Sign-up failed: ${signUp.userError.error}`);
  }

  const completed = await client.mutation(
    api.auth.completeSignUpWithEmailPassword,
    {
      browserSecret: signUp.browserSecret,
      emailCode: await readEmailedCode(t, email),
    }
  );

  if (completed.status !== 'complete') {
    throw new Error(`Sign-up completion failed: ${completed.userError.error}`);
  }

  const userId = completed.tokens.userId as Id<'users'>;
  await t.run(async (ctx) => {
    await ctx.db.patch('users', userId, { name, role });
  });

  return {
    asUser: t.withIdentity(sessionIdentity(completed.tokens)),
    userId,
  };
}

export const visibilitySlugs = {
  clipOnDraftTalk: 'clip-on-draft-talk',
  clipOnPublishedTalk: 'clip-on-published-talk',
  draftSpeaker: 'draft-only-speaker',
  draftTalk: 'grace-draft',
  emptyCollection: 'empty-collection',
  emptyTopic: 'empty-topic',
  publishedCollection: 'published-collection',
  publishedSpeaker: 'john-bunyan',
  publishedTalk: 'grace-abounding',
  publishedTopic: 'published-topic',
  standaloneClip: 'standalone-grace-clip',
  unpublishedOnlyCollection: 'unpublished-only-collection',
  unpublishedOnlyTopic: 'unpublished-only-topic',
};

export async function seedVisibilityCatalog(t: ConvexTest) {
  await t.run(async (ctx) => {
    const draftSpeakerId = await insertSpeaker(ctx, {
      firstName: 'Draft',
      lastName: 'Only',
      slug: visibilitySlugs.draftSpeaker,
    });
    const publishedSpeakerId = await insertSpeaker(ctx, {
      slug: visibilitySlugs.publishedSpeaker,
    });

    await insertCollection(ctx, {
      slug: visibilitySlugs.emptyCollection,
      title: 'Empty Collection',
    });
    const publishedCollectionId = await insertCollection(ctx, {
      slug: visibilitySlugs.publishedCollection,
      title: 'Published Collection',
    });
    const unpublishedOnlyCollectionId = await insertCollection(ctx, {
      slug: visibilitySlugs.unpublishedOnlyCollection,
      title: 'Unpublished Collection',
    });

    await insertTopic(ctx, {
      slug: visibilitySlugs.emptyTopic,
      title: 'Empty Topic',
    });
    const publishedTopicId = await insertTopic(ctx, {
      slug: visibilitySlugs.publishedTopic,
      title: 'Published Topic',
    });
    const unpublishedOnlyTopicId = await insertTopic(ctx, {
      slug: visibilitySlugs.unpublishedOnlyTopic,
      title: 'Unpublished Topic',
    });

    const draftTalkId = await insertTalk(ctx, {
      collectionId: unpublishedOnlyCollectionId,
      slug: visibilitySlugs.draftTalk,
      speakerId: publishedSpeakerId,
      status: 'draft',
      title: 'Grace Draft',
    });
    const publishedTalkId = await insertTalk(ctx, {
      collectionId: publishedCollectionId,
      publishedAt: Date.parse('2024-06-01T12:00:00.000Z'),
      scripture: 'Romans 5:1-2',
      slug: visibilitySlugs.publishedTalk,
      speakerId: publishedSpeakerId,
    });

    await insertTalk(ctx, {
      slug: 'unpublished-from-draft-speaker',
      speakerId: draftSpeakerId,
      status: 'draft',
      title: 'Hidden Talk',
    });

    await insertClip(ctx, {
      publishedAt: Date.parse('2024-06-01T12:30:00.000Z'),
      slug: visibilitySlugs.clipOnPublishedTalk,
      speakerId: publishedSpeakerId,
      talkId: publishedTalkId,
      title: 'Grace Clip',
    });
    await insertClip(ctx, {
      publishedAt: Date.parse('2024-06-01T12:45:00.000Z'),
      slug: visibilitySlugs.clipOnDraftTalk,
      speakerId: publishedSpeakerId,
      talkId: draftTalkId,
      title: 'Grace Clip Draft',
    });
    await insertClip(ctx, {
      publishedAt: Date.parse('2024-06-01T13:00:00.000Z'),
      slug: visibilitySlugs.standaloneClip,
      speakerId: publishedSpeakerId,
      title: 'Standalone Grace Clip',
    });

    await insertTalkOnTopic(ctx, {
      talkId: publishedTalkId,
      topicId: publishedTopicId,
    });
    await insertTalkOnTopic(ctx, {
      talkId: draftTalkId,
      topicId: unpublishedOnlyTopicId,
    });
  });
}
