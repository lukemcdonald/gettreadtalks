import type { Id } from '@/convex/_generated/dataModel';
import type { ConvexReactClient } from 'convex/react';

import { getFunctionName } from 'convex/server';

import { buildSearchPageHref } from '@/features/search/utils';

import { registerSignedInWebMcpTools, registerWebMcpTools } from './tools';

const origin = 'https://www.gettreadtalks.com';

const john = {
  firstName: 'John',
  lastName: 'Doe',
  ministry: 'Sample Chapel',
  slug: 'john-doe',
};

const romansTalk = {
  publishedAt: Date.parse('2024-06-03T12:00:00.000Z'),
  scripture: 'Romans 8:28',
  slug: 'sample-sermon-on-romans-8',
  speaker: john,
  title: 'Sample Sermon on Romans 8',
  topicSlugs: ['grace'],
};

interface RegisteredTool {
  execute: (
    input: Record<string, unknown>,
    options: { signal: AbortSignal }
  ) => unknown;
  name: string;
}

function createModelContext() {
  const tools: RegisteredTool[] = [];

  return {
    modelContext: {
      registerTool: (tool: unknown) => {
        tools.push(tool as RegisteredTool);

        return Promise.resolve();
      },
    },
    tools,
  };
}

function getExecute(tools: RegisteredTool[], name: string) {
  const tool = tools.find((registered) => registered.name === name);

  if (!tool) {
    throw new Error(`missing ${name}`);
  }

  return tool.execute;
}

describe('registerWebMcpTools', () => {
  it('is a no-op when modelContext is missing', async () => {
    const navigate = vi.fn();
    const searchTalks = vi.fn();

    await registerWebMcpTools({
      document: {},
      navigate,
      origin,
      searchTalks,
      signal: new AbortController().signal,
    });

    expect(navigate).not.toHaveBeenCalled();
    expect(searchTalks).not.toHaveBeenCalled();
  });

  it('search_talks returns formatted talks and navigates to the search page', async () => {
    const navigate = vi.fn();
    const { modelContext, tools } = createModelContext();
    const searches: { limit: number; search: string }[] = [];
    const searchTalks = (args: { limit: number; search: string }) => {
      searches.push(args);

      return Promise.resolve({ talks: [romansTalk] });
    };

    await registerWebMcpTools({
      document: { modelContext },
      navigate,
      origin,
      searchTalks,
      signal: new AbortController().signal,
    });

    const result = await getExecute(tools, 'search_talks')(
      { query: 'Romans' },
      { signal: new AbortController().signal }
    );

    expect(navigate).toHaveBeenCalledWith(buildSearchPageHref('Romans'));
    expect(searches).toEqual([{ limit: 5, search: 'Romans' }]);
    expect(result).toEqual({
      talks: [
        {
          publishedAt: '2024-06-03T12:00:00.000Z',
          scripture: 'Romans 8:28',
          slug: 'sample-sermon-on-romans-8',
          speaker: {
            ministry: 'Sample Chapel',
            name: 'John Doe',
            slug: 'john-doe',
            url: 'https://www.gettreadtalks.com/speakers/john-doe',
          },
          title: 'Sample Sermon on Romans 8',
          topics: ['grace'],
          url: 'https://www.gettreadtalks.com/talks/john-doe/sample-sermon-on-romans-8',
        },
      ],
    });
  });

  it('search_talks includes format when the talk has one', async () => {
    const navigate = vi.fn();
    const { modelContext, tools } = createModelContext();
    const searchTalks = () =>
      Promise.resolve({
        talks: [{ ...romansTalk, format: 'debate' as const }],
      });

    await registerWebMcpTools({
      document: { modelContext },
      navigate,
      origin,
      searchTalks,
      signal: new AbortController().signal,
    });

    const result = await getExecute(tools, 'search_talks')(
      { query: 'Romans' },
      { signal: new AbortController().signal }
    );

    expect(result).toEqual({
      talks: [
        expect.objectContaining({
          format: 'debate',
          slug: 'sample-sermon-on-romans-8',
        }),
      ],
    });
  });

  it.each([
    {
      expected: { href: '/talks/john-doe/sample-sermon-on-romans-8' },
      navigations: ['/talks/john-doe/sample-sermon-on-romans-8'],
      origin: 'http://localhost:3000',
      talk: 'https://www.gettreadtalks.com/talks/john-doe/sample-sermon-on-romans-8',
    },
    {
      expected: expect.objectContaining({ code: 'CROSS_ORIGIN' }),
      navigations: [],
      talk: 'https://evil.example/talks/john-doe/x',
    },
    {
      expected: expect.objectContaining({ code: 'INVALID_TALK' }),
      navigations: [],
      talk: '/manage/talks',
    },
  ])(
    'open_talk handles $talk',
    async ({ expected, navigations, origin: pageOrigin = origin, talk }) => {
      const visited: string[] = [];
      const navigate = (href: string) => {
        visited.push(href);
      };
      const { modelContext, tools } = createModelContext();

      await registerWebMcpTools({
        document: { modelContext },
        navigate,
        origin: pageOrigin,
        searchTalks: vi.fn(),
        signal: new AbortController().signal,
      });

      const result = await getExecute(tools, 'open_talk')(
        { talk },
        { signal: new AbortController().signal }
      );

      expect(result).toEqual(expected);
      expect(visited).toEqual(navigations);
    }
  );
});

type FunctionReference = Parameters<typeof getFunctionName>[0];

const talkId = 'talks:romans' as Id<'talks'>;

describe('registerSignedInWebMcpTools', () => {
  async function registerFlags(enabled: boolean, status = 'published') {
    const mutations: { args: unknown; name: string }[] = [];
    const mutate = (reference: FunctionReference, args: unknown) => {
      mutations.push({ args, name: getFunctionName(reference) });

      return Promise.resolve(null);
    };
    const query = (reference: FunctionReference) => {
      if (getFunctionName(reference) === 'talks:getTalkBySlug') {
        return Promise.resolve({
          speaker: john,
          talk: { ...romansTalk, _id: talkId, status },
          topics: [{ slug: 'grace' }],
        });
      }

      return Promise.resolve(!enabled);
    };
    const { modelContext, tools } = createModelContext();

    await registerSignedInWebMcpTools({
      document: { modelContext },
      mutate: mutate as unknown as ConvexReactClient['mutation'],
      origin,
      query: query as unknown as ConvexReactClient['query'],
      refreshLists: () => Promise.resolve(),
      signal: new AbortController().signal,
    });

    return { mutations, tools };
  }

  it.each([
    { enabled: true, mutation: 'users:favoriteTalk', tool: 'set_favorite' },
    { enabled: false, mutation: 'users:unfavoriteTalk', tool: 'set_favorite' },
    { enabled: true, mutation: 'users:finishTalk', tool: 'set_finished' },
    { enabled: false, mutation: 'users:unfinishTalk', tool: 'set_finished' },
  ])(
    '$tool calls $mutation when enabled is $enabled',
    async ({ enabled, mutation, tool }) => {
      const { mutations, tools } = await registerFlags(enabled);

      await getExecute(tools, tool)(
        { enabled, talk: '/talks/john-doe/sample-sermon-on-romans-8' },
        { signal: new AbortController().signal }
      );

      expect(mutations).toEqual([{ args: { talkId }, name: mutation }]);
    }
  );

  it('does not change an unpublished talk', async () => {
    const { mutations, tools } = await registerFlags(true, 'draft');
    const result = await getExecute(tools, 'set_favorite')(
      { enabled: true, talk: '/talks/john-doe/sample-sermon-on-romans-8' },
      { signal: new AbortController().signal }
    );

    expect(result).toHaveProperty('error');
    expect(mutations).toEqual([]);
  });

  it('returns an error for a talk that is not on this site', async () => {
    const { mutations, tools } = await registerFlags(true);
    const result = await getExecute(tools, 'set_favorite')(
      { enabled: true, talk: 'https://evil.example/talks/john-doe/x' },
      { signal: new AbortController().signal }
    );

    expect(result).toHaveProperty('error');
    expect(mutations).toEqual([]);
  });
});
