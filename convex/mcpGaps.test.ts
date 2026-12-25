import type { Doc, Id } from './_generated/dataModel';
import type { WithoutSystemFields } from 'convex/server';

import { describe, expect, it } from 'vitest';

import { insertSpeaker } from './model/speakers/test.factory';
import { insertTalk } from './model/talks/test.factory';
import { insertTalkOnTopic, insertTopic } from './model/topics/test.factory';
import { listContentGaps } from './model/users/mcp/gaps';
import { callTool, createApiKey } from './test.mcp';
import { createConvexTest, signInAs } from './test.setup';

type TalkFields = WithoutSystemFields<Doc<'talks'>>;

interface Gaps {
  continueCursor: string | null;
  notice: string | null;
  talks: {
    editUrl: string;
    missing: string[];
    status: string;
    summary: { message: string | null; state: string };
    study: { message: string | null; state: string };
    talkId: Id<'talks'>;
    title: string | null;
    transcript: { message: string | null; state: string };
    url: string | null;
  }[];
}

interface TalkSeed {
  fetch?: Partial<WithoutSystemFields<Doc<'talkTranscriptFetches'>>>;
  study?: Partial<WithoutSystemFields<Doc<'talkFeatures'>>>;
  talk?: Partial<TalkFields>;
  topics?: ('hope' | 'uncategorized')[];
}

const MINUTE_MS = 60 * 1000;

const complete = {
  study: { body: 'A study.' },
  talk: {
    format: 'sermon' as const,
    hasTranscript: true,
    scripture: 'Romans 8',
    summary: 'A summary.',
  },
  topics: ['hope'],
} satisfies TalkSeed;

async function seedGaps(role: 'admin' | 'user' = 'admin') {
  const t = createConvexTest();
  const { userId } = await signInAs(t, { email: 'luke@example.test', role });
  const { speakerId, topicIds } = await t.run(async (ctx) => ({
    speakerId: await insertSpeaker(ctx),
    topicIds: {
      hope: await insertTopic(ctx, { slug: 'hope', title: 'Hope' }),
      uncategorized: await insertTopic(ctx, {
        slug: 'uncategorized',
        title: 'Uncategorized',
      }),
    },
  }));
  const apiKey = await createApiKey(t, { scopes: ['content:write'], userId });
  const callGaps = async (toolArgs: Record<string, unknown> = {}) => {
    const { body } = await callTool(t, {
      apiKey,
      name: 'list_content_gaps',
      toolArgs,
    });

    return body.result;
  };

  return {
    addTalk: (seed: TalkSeed = {}) =>
      t.run(async (ctx) => {
        const talkId = await insertTalk(ctx, { speakerId, ...seed.talk });

        for (const topic of seed.topics ?? []) {
          // oxlint-disable-next-line no-await-in-loop -- writes in one transaction
          await insertTalkOnTopic(ctx, { talkId, topicId: topicIds[topic] });
        }

        if (seed.fetch) {
          await ctx.db.insert('talkTranscriptFetches', {
            checkedAt: Date.now(),
            status: 'success',
            talkId,
            ...seed.fetch,
          });
        }

        if (seed.study) {
          await ctx.db.insert('talkFeatures', {
            body: '',
            generatedAt: Date.now(),
            kind: 'study',
            talkId,
            updatedAt: Date.now(),
            ...seed.study,
          });
        }

        return talkId;
      }),
    callGaps,
    listGaps: async (toolArgs?: Record<string, unknown>): Promise<Gaps> => {
      const result = await callGaps(toolArgs);

      return result.structuredContent;
    },
    t,
    userId,
  };
}

function getTitles({ talks }: Gaps) {
  return talks.map((talk) => talk.title);
}

describe('list_content_gaps states', () => {
  const run = { generationRunId: 'run' };
  const serviceError = 'Summary service returned an error.';
  const studyError = 'Study service returned an error.';

  it.each<{
    expected: Partial<Record<'study' | 'summary' | 'transcript', string>>;
    missing: string[];
    name: string;
    seed: TalkSeed;
  }>([
    {
      expected: { study: 'saved', summary: 'saved', transcript: 'saved' },
      missing: [],
      name: 'everything is saved',
      seed: {},
    },
    {
      expected: { study: 'missing', summary: 'missing', transcript: 'missing' },
      missing: ['transcript', 'summary', 'study'],
      name: 'nothing was ever started',
      seed: {
        study: undefined,
        talk: { hasTranscript: undefined, summary: undefined },
      },
    },
    {
      expected: { summary: 'needs_review' },
      missing: ['summary'],
      name: 'a leftover summary draft awaits review',
      seed: { talk: { draftSummary: 'A draft.', summary: undefined } },
    },
    {
      expected: { study: 'needs_review' },
      missing: ['study'],
      name: 'an older study is hidden from the site',
      seed: { study: { body: 'A study.', status: 'draft' } },
    },
    {
      expected: { summary: 'failed' },
      missing: ['summary'],
      name: 'the summary failed',
      seed: { talk: { draftSummary: serviceError, summary: undefined } },
    },
    {
      expected: { transcript: 'needs_admin' },
      missing: ['transcript'],
      name: 'the transcript cost needs confirming',
      seed: {
        fetch: { errorCode: 'NEEDS_CONFIRMATION', status: 'failed' },
        talk: { hasTranscript: undefined },
      },
    },
    {
      expected: {
        study: 'not_possible',
        summary: 'not_possible',
        transcript: 'not_possible',
      },
      missing: ['transcript', 'summary', 'study'],
      name: 'the link is not supported',
      seed: {
        fetch: { errorCode: 'UNSUPPORTED_URL', status: 'failed' },
        study: undefined,
        talk: { hasTranscript: undefined, summary: undefined },
      },
    },
    {
      expected: { study: 'working', summary: 'working', transcript: 'working' },
      missing: ['transcript', 'summary', 'study'],
      name: 'a run is fetching the transcript, even after an older failure',
      seed: {
        fetch: {
          ...run,
          checkedAt: Date.now() - 5 * MINUTE_MS,
          status: 'pending',
        },
        study: undefined,
        talk: {
          ...run,
          draftSummary: serviceError,
          hasTranscript: undefined,
          summary: undefined,
        },
      },
    },
    {
      expected: { study: 'missing', summary: 'missing', transcript: 'working' },
      missing: ['transcript', 'summary', 'study'],
      name: 'only the transcript is being fetched again',
      seed: {
        fetch: { status: 'pending' },
        study: undefined,
        talk: { ...run, hasTranscript: undefined, summary: undefined },
      },
    },
    {
      expected: { study: 'working', summary: 'working' },
      missing: ['summary', 'study'],
      name: 'the summary is being written and the study failed before',
      seed: {
        fetch: run,
        study: undefined,
        talk: {
          ...run,
          draftStudy: studyError,
          draftSummary: 'pending',
          summary: undefined,
        },
      },
    },
    {
      expected: { study: 'working', summary: 'failed' },
      missing: ['summary', 'study'],
      name: 'the summary failed and the study is about to start',
      seed: {
        fetch: run,
        study: undefined,
        talk: { ...run, draftSummary: serviceError, summary: undefined },
      },
    },
    {
      expected: { study: 'stalled', summary: 'stalled' },
      missing: ['summary', 'study'],
      name: 'the summary stopped making progress',
      seed: {
        fetch: { ...run, checkedAt: Date.now() - 20 * MINUTE_MS },
        study: undefined,
        talk: { ...run, draftSummary: 'pending', summary: undefined },
      },
    },
    {
      expected: { transcript: 'stalled' },
      missing: ['transcript'],
      name: 'the transcript stopped making progress',
      seed: {
        fetch: { checkedAt: Date.now() - 20 * MINUTE_MS, status: 'pending' },
        talk: { hasTranscript: undefined },
      },
    },
    {
      expected: { study: 'saved', summary: 'saved' },
      missing: [],
      name: 'a stalled rewrite left the saved summary and study in place',
      seed: {
        fetch: { ...run, checkedAt: Date.now() - 20 * MINUTE_MS },
        talk: { ...run, draftStudy: 'pending', draftSummary: 'pending' },
      },
    },
    {
      expected: { study: 'missing', summary: 'missing', transcript: 'stalled' },
      missing: ['transcript', 'summary', 'study'],
      name: 'a run died while fetching the transcript',
      seed: {
        fetch: {
          ...run,
          checkedAt: Date.now() - 20 * MINUTE_MS,
          status: 'pending',
        },
        study: undefined,
        talk: { ...run, hasTranscript: undefined, summary: undefined },
      },
    },
    {
      expected: { study: 'working', summary: 'working' },
      missing: ['summary', 'study'],
      name: 'the transcript just landed and the summary is about to start',
      seed: {
        fetch: run,
        study: undefined,
        talk: { ...run, summary: undefined },
      },
    },
    {
      expected: { study: 'missing', summary: 'missing' },
      missing: ['summary', 'study'],
      name: 'a run died between steps',
      seed: {
        fetch: { ...run, checkedAt: Date.now() - 20 * MINUTE_MS },
        study: undefined,
        talk: { ...run, summary: undefined },
      },
    },
    {
      expected: { study: 'missing', summary: 'missing' },
      missing: ['summary', 'study'],
      name: 'the latest transcript belongs to another run',
      seed: {
        fetch: { generationRunId: 'other' },
        study: undefined,
        talk: { ...run, summary: undefined },
      },
    },
  ])('reports $name', async ({ expected, missing, seed }) => {
    const { addTalk, listGaps } = await seedGaps();
    const talk = await addTalk({
      ...complete,
      ...seed,
      talk: { ...complete.talk, ...seed.talk },
    });

    const { talks } = await listGaps({ talk });

    expect(talks).toMatchObject([
      {
        missing,
        ...Object.fromEntries(
          Object.entries(expected).map(([item, state]) => [item, { state }])
        ),
      },
    ]);
  });

  it('passes on the reason for a failure', async () => {
    const { addTalk, listGaps } = await seedGaps();
    const talk = await addTalk({
      fetch: {
        errorCode: 'NOT_FOUND',
        message: 'Not found.',
        status: 'failed',
      },
      talk: { draftSummary: serviceError },
    });

    const { talks } = await listGaps({ talk });

    expect(talks[0].transcript.message).toBe('Not found.');
    expect(talks[0].summary.message).toBe(serviceError);
  });

  it.each<{ missing: string[]; name: string; seed: TalkSeed }>([
    { missing: ['topics'], name: 'no topics', seed: { topics: [] } },
    {
      missing: ['topics'],
      name: 'only the uncategorized topic',
      seed: { topics: ['uncategorized'] },
    },
    {
      missing: [],
      name: 'a real topic beside uncategorized',
      seed: { topics: ['uncategorized', 'hope'] },
    },
    {
      missing: ['scripture'],
      name: 'a sermon with blank scripture',
      seed: { talk: { scripture: ' ' } },
    },
    {
      missing: ['scripture'],
      name: 'no format and no scripture',
      seed: { talk: { format: undefined, scripture: undefined } },
    },
    {
      missing: [],
      name: 'a debate with no scripture',
      seed: { talk: { format: 'debate', scripture: undefined } },
    },
  ])('checks details: $name', async ({ missing, seed }) => {
    const { addTalk, listGaps } = await seedGaps();
    const talk = await addTalk({
      ...complete,
      ...seed,
      talk: { ...complete.talk, ...seed.talk },
    });

    const { talks } = await listGaps({ talk });

    expect(talks[0].missing).toEqual(missing);
  });
});

describe('list_content_gaps lists', () => {
  it('lists drafts by creation, then published talks by publish date', async () => {
    const { addTalk, listGaps } = await seedGaps();
    await addTalk({ talk: { publishedAt: 1, title: 'Published first' } });
    await addTalk({ talk: { publishedAt: 3, title: 'Published last' } });
    await addTalk({
      talk: { publishedAt: 2, status: 'draft', title: 'Unpublished' },
    });
    await addTalk({ talk: { status: 'draft', title: 'Newest draft' } });

    const all = await listGaps();

    expect(getTitles(all)).toEqual([
      'Newest draft',
      'Unpublished',
      'Published last',
      'Published first',
    ]);
    expect(all).toMatchObject({ continueCursor: null, notice: null });
    expect(getTitles(await listGaps({ status: 'draft' }))).toEqual([
      'Newest draft',
      'Unpublished',
    ]);
    expect(getTitles(await listGaps({ status: 'published' }))).toEqual([
      'Published last',
      'Published first',
    ]);
  });

  it('lists a complete draft, but not a complete published talk', async () => {
    const { addTalk, listGaps } = await seedGaps();
    await addTalk(complete);
    await addTalk({
      ...complete,
      talk: { ...complete.talk, status: 'draft', title: 'Ready to publish' },
    });

    const all = await listGaps();
    const withoutStudy = await listGaps({ missing: ['study'] });

    expect(all).toMatchObject({
      talks: [{ missing: [], title: 'Ready to publish', url: null }],
    });
    expect(withoutStudy.talks).toEqual([]);
  });

  it('filters drafts and published talks by any of the missing items', async () => {
    const { addTalk, listGaps } = await seedGaps();
    const without = {
      scripture: { talk: { scripture: undefined } },
      study: { study: undefined },
      summary: { talk: { summary: undefined } },
      topics: { topics: [] },
      transcript: { talk: { hasTranscript: undefined } },
    } satisfies Record<string, TalkSeed>;

    for (const status of ['published', 'draft'] as const) {
      for (const [title, seed] of Object.entries<TalkSeed>(without)) {
        // oxlint-disable-next-line no-await-in-loop -- creation order sets the list order
        await addTalk({
          ...complete,
          ...seed,
          talk: { ...complete.talk, ...seed.talk, status, title },
        });
      }
    }

    for (const item of Object.keys(without)) {
      // oxlint-disable-next-line no-await-in-loop -- one filter at a time
      const gaps = await listGaps({ missing: [item] });

      expect(gaps.talks).toMatchObject([
        { status: 'draft', title: item },
        { status: 'published', title: item },
      ]);
    }

    expect(
      getTitles(
        await listGaps({ missing: ['summary', 'study'], status: 'draft' })
      )
    ).toEqual(['summary', 'study']);
  });

  it('moves on to published talks when drafts fill the page exactly', async () => {
    const { addTalk, listGaps } = await seedGaps();

    for (let index = 0; index < 25; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one transaction each
      await addTalk({ talk: { status: 'draft' } });
    }

    await addTalk({ talk: { title: 'Published' } });

    const first = await listGaps();
    const second = await listGaps({ cursor: first.continueCursor });

    expect(first.talks).toHaveLength(25);
    expect(first.notice).toContain('Incomplete');
    expect(getTitles(second)).toEqual(['Published']);
  });

  it('continues a status-filtered list with its cursor', async () => {
    const { addTalk, listGaps } = await seedGaps();
    await addTalk({ talk: { title: 'Published' } });

    for (let index = 0; index < 30; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- creation order sets the list order
      await addTalk({ talk: { status: 'draft', title: `Draft ${index}` } });
    }

    const first = await listGaps({ status: 'draft' });
    const second = await listGaps({
      cursor: first.continueCursor,
      status: 'draft',
    });

    expect(getTitles(first)).toHaveLength(25);
    expect(getTitles(second)).toEqual([
      'Draft 4',
      'Draft 3',
      'Draft 2',
      'Draft 1',
      'Draft 0',
    ]);
    expect(second).toMatchObject({ continueCursor: null, notice: null });
  });

  it('continues through a long list of drafts, then published talks', async () => {
    const { addTalk, listGaps } = await seedGaps();
    await addTalk({ talk: { title: 'Published' } });

    for (let index = 0; index < 30; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- creation order sets the list order
      await addTalk({ talk: { status: 'draft', title: `Draft ${index}` } });
    }

    const first = await listGaps();
    const second = await listGaps({ cursor: first.continueCursor });

    expect(getTitles(first)).toHaveLength(25);
    expect(getTitles(second)).toEqual([
      'Draft 4',
      'Draft 3',
      'Draft 2',
      'Draft 1',
      'Draft 0',
      'Published',
    ]);
    expect(second.continueCursor).toBeNull();
  });

  it('reads past complete talks to find one that needs work', async () => {
    const { addTalk, listGaps } = await seedGaps();
    await addTalk({ talk: { publishedAt: 1, title: 'Needs work' } });

    for (let index = 0; index < 26; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one transaction each
      await addTalk({
        ...complete,
        talk: { ...complete.talk, publishedAt: 2 },
      });
    }

    const gaps = await listGaps();

    expect(getTitles(gaps)).toEqual(['Needs work']);
    expect(gaps.continueCursor).toBeNull();
  });

  it('says the list is incomplete when it stops before finding any talk', async () => {
    let reads = 0;

    const gaps = await listContentGaps(() => {
      reads += 1;

      return Promise.resolve({
        continueCursor: String(reads),
        isDone: false,
        page: [],
      });
    }, {});

    expect(gaps.talks).toEqual([]);
    expect(gaps.continueCursor).toBe(`draft:${reads}`);
    expect(gaps.notice).toContain('Incomplete');
  });

  it('skips no talk when listed gaps are fixed between pages', async () => {
    const { addTalk, listGaps, t } = await seedGaps();

    for (let index = 0; index < 27; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- creation order sets the list order
      await addTalk({
        ...complete,
        talk: { ...complete.talk, summary: undefined, title: `Talk ${index}` },
      });
    }

    const first = await listGaps({ missing: ['summary'] });
    await t.run(async (ctx) => {
      for (const { talkId } of first.talks.slice(0, 5)) {
        // oxlint-disable-next-line no-await-in-loop -- writes in one transaction
        await ctx.db.patch(talkId, { summary: 'Fixed.' });
      }
    });
    const second = await listGaps({
      cursor: first.continueCursor,
      missing: ['summary'],
    });

    expect(getTitles(second)).toEqual(['Talk 1', 'Talk 0']);
  });

  it.each([{ cursor: 'draft:abc', status: 'published' }, { cursor: 'nope' }])(
    'refuses the cursor in $cursor',
    async (toolArgs) => {
      const { callGaps } = await seedGaps();

      const result = await callGaps(toolArgs);

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('cursor');
    }
  );
});

describe('list_content_gaps for one talk', () => {
  it('finds a published talk by ID, edit link, or public link', async () => {
    const { addTalk, listGaps } = await seedGaps();
    const talkId = await addTalk(complete);
    const byId = await listGaps({ talk: talkId });
    const [{ editUrl, url }] = byId.talks;

    expect(byId).toMatchObject({
      continueCursor: null,
      notice: null,
      talks: [{ missing: [], status: 'published', talkId }],
    });
    expect(url).toContain('/talks/john-bunyan/grace-abounding');
    expect(await listGaps({ talk: editUrl })).toEqual(byId);
    expect(await listGaps({ talk: `${url}?tab=study` })).toEqual(byId);
    expect(await listGaps({ talk: ` ${url} ` })).toEqual(byId);
  });

  it('ignores the list filters', async () => {
    const { addTalk, listGaps } = await seedGaps();
    const talk = await addTalk(complete);

    const { talks } = await listGaps({
      cursor: 'nope',
      missing: ['summary'],
      status: 'draft',
      talk,
    });

    expect(talks).toMatchObject([{ missing: [], talkId: talk }]);
  });

  it('refuses a talk it cannot find', async () => {
    const { callGaps } = await seedGaps();

    const results = [
      await callGaps({ talk: 'nope' }),
      await callGaps({
        talk: 'https://www.gettreadtalks.com/talks/john-bunyan/nope',
      }),
    ];

    expect(results).toMatchObject([{ isError: true }, { isError: true }]);
    expect(results[0].content[0].text).toContain('No talk matches');
  });

  it('gives a new chat a draft that get_draft_talk can open', async () => {
    const { addTalk, listGaps, t, userId } = await seedGaps();
    await addTalk({ talk: { status: 'draft' } });
    const { talks } = await listGaps({ status: 'draft' });

    const { body } = await callTool(t, {
      apiKey: await createApiKey(t, { scopes: ['content:write'], userId }),
      name: 'get_draft_talk',
      toolArgs: { talk: talks[0].talkId },
    });

    expect(body.result.structuredContent.talk.editUrl).toBe(talks[0].editUrl);
  });
});

describe('list_content_gaps access', () => {
  it('refuses a user who is not an admin, for a list or one talk', async () => {
    const { addTalk, callGaps } = await seedGaps('user');
    const talk = await addTalk({ talk: { title: 'Secret' } });

    const results = [await callGaps(), await callGaps({ talk })];

    for (const result of results) {
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Only TREAD Talks admins');
    }
  });

  it('refuses a connection without the permission or a token', async () => {
    const { t, userId } = await seedGaps();
    const apiKey = await createApiKey(t, {
      scopes: ['favorites:write'],
      userId,
    });

    const results = [
      await callTool(t, { apiKey, name: 'list_content_gaps' }),
      await callTool(t, { name: 'list_content_gaps' }),
    ];

    expect(results.map(({ status }) => status)).toEqual([403, 401]);
  });
});
