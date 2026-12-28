import type { McpCatalog } from './tools';

import {
  createTreadMcpHandler,
  listClips,
  listCollections,
  listSpeakers,
  listTopics,
  loadClip,
  loadCollection,
  loadTalk,
  searchTalks,
} from './tools';

const john = {
  firstName: 'John',
  lastName: 'Doe',
  ministry: 'Sample Chapel',
  slug: 'john-doe',
};

const graceTopic = {
  slug: 'grace',
  title: 'Grace',
};

const romansTalk = {
  format: 'debate' as const,
  publishedAt: Date.parse('2024-06-03T12:00:00.000Z'),
  scripture: 'Romans 8:28',
  slug: 'sample-sermon-on-romans-8',
  speaker: john,
  title: 'Sample Sermon on Romans 8',
  topicSlugs: ['grace'],
};

const psalmsTalk = {
  publishedAt: Date.parse('2024-06-02T12:00:00.000Z'),
  scripture: 'Psalm 23:1-3',
  slug: 'sample-talk-the-lord-is-my-shepherd',
  speaker: john,
  title: 'Sample Talk: The Lord Is My Shepherd',
  topicSlugs: ['prayer'],
};

const psalmsCollection = {
  description: 'An example series.',
  slug: 'example-series-the-psalms',
  title: 'Example Series: The Psalms',
};

const noCondemnationClip = {
  description: 'A clip from Romans 8.',
  publishedAt: Date.parse('2024-06-03T12:30:00.000Z'),
  slug: 'sample-clip-no-condemnation',
  speaker: john,
  title: 'Sample Clip: No Condemnation',
};

function parseToolJson(result: {
  content: { text: string; type: string }[];
  isError?: boolean;
}) {
  const [part] = result.content;
  if (!part) {
    throw new Error('expected tool content');
  }

  return JSON.parse(part.text) as Record<string, unknown>;
}

function createCatalog(overrides: Partial<McpCatalog> = {}): McpCatalog {
  const publishedTalks = [romansTalk, psalmsTalk];

  return {
    loadClipBySlug: (slug) => {
      if (slug !== noCondemnationClip.slug) {
        return Promise.resolve(null);
      }

      return Promise.resolve({
        clip: noCondemnationClip,
        speaker: john,
        talk: {
          slug: romansTalk.slug,
          speaker: john,
          status: 'published',
          title: romansTalk.title,
        },
      });
    },
    loadClips: ({ search } = {}) => {
      const clips = search
        ? [noCondemnationClip].filter((clip) =>
            clip.title.toLowerCase().includes(search.toLowerCase())
          )
        : [noCondemnationClip];

      return Promise.resolve({
        clips,
        continueCursor: '',
        isDone: true,
      });
    },
    loadCollectionBySlug: (slug) => {
      if (slug !== psalmsCollection.slug) {
        return Promise.resolve(null);
      }

      return Promise.resolve({
        collection: psalmsCollection,
        talks: [psalmsTalk],
      });
    },
    loadCollections: () =>
      Promise.resolve({
        collections: [
          {
            collection: psalmsCollection,
            speakers: [john],
            talkCount: 1,
          },
        ],
      }),
    loadSpeakers: () => Promise.resolve({ speakers: [john] }),
    loadTalkBySlug: (speakerSlug, talkSlug) => {
      const talk = publishedTalks.find(
        (item) => item.speaker.slug === speakerSlug && item.slug === talkSlug
      );

      if (!talk) {
        return Promise.resolve(null);
      }

      return Promise.resolve({
        clips: talk.slug === romansTalk.slug ? [noCondemnationClip] : [],
        collection: talk.slug === psalmsTalk.slug ? psalmsCollection : null,
        speaker: talk.speaker,
        summary: null,
        talk,
        topics: talk.topicSlugs.includes('grace') ? [graceTopic] : [],
      });
    },
    loadTalks: ({ format, search, speakerSlugs, topicSlugs } = {}) => {
      let talks = publishedTalks;

      if (search) {
        talks = talks.filter((talk) =>
          talk.title.toLowerCase().includes(search.toLowerCase())
        );
      }

      if (format) {
        talks = talks.filter(
          (talk) => 'format' in talk && talk.format === format
        );
      }

      if (speakerSlugs?.length) {
        talks = talks.filter((talk) =>
          speakerSlugs.includes(talk.speaker.slug)
        );
      }

      if (topicSlugs?.length) {
        talks = talks.filter((talk) =>
          talk.topicSlugs.some((slug) => topicSlugs.includes(slug))
        );
      }

      return Promise.resolve({
        continueCursor: '',
        isDone: true,
        talks,
      });
    },
    loadTopicsWithCounts: () =>
      Promise.resolve([{ count: 2, topic: graceTopic }]),
    ...overrides,
  };
}

describe('searchTalks', () => {
  it('returns canonical talk urls for published talks', async () => {
    const result = await searchTalks({ query: 'Romans' }, createCatalog());
    const body = parseToolJson(result);
    const talks = body.talks as { title: string; url: string }[];

    expect(result.isError).toBe(false);
    expect(talks.length).toBe(1);
    expect(talks[0]?.title).toBe('Sample Sermon on Romans 8');
    expect(talks[0]?.url).toBe(
      'https://www.gettreadtalks.com/talks/john-doe/sample-sermon-on-romans-8'
    );
  });

  it('includes format when set and returns only that format', async () => {
    const result = await searchTalks({ format: 'debate' }, createCatalog());
    const body = parseToolJson(result);
    const talks = body.talks as { format?: string; slug: string }[];

    expect(talks).toEqual([
      expect.objectContaining({
        format: 'debate',
        slug: 'sample-sermon-on-romans-8',
      }),
    ]);
  });

  it('still filters by speaker and topic', async () => {
    const bySpeakerAndTopic = await searchTalks(
      { speaker: 'john-doe', topic: 'prayer' },
      createCatalog()
    );
    const speakerBody = parseToolJson(bySpeakerAndTopic);
    const speakerTalks = speakerBody.talks as { slug: string }[];

    expect(speakerTalks.map((talk) => talk.slug)).toEqual([
      'sample-talk-the-lord-is-my-shepherd',
    ]);

    const combined = await searchTalks(
      { format: 'debate', speaker: 'john-doe', topic: 'grace' },
      createCatalog()
    );
    const combinedBody = parseToolJson(combined);
    const combinedTalks = combinedBody.talks as { slug: string }[];

    expect(combinedTalks.map((talk) => talk.slug)).toEqual([
      'sample-sermon-on-romans-8',
    ]);
  });
});

describe('loadTalk', () => {
  it('returns the talk with canonical urls', async () => {
    const result = await loadTalk(
      {
        speakerSlug: 'john-doe',
        talkSlug: 'sample-sermon-on-romans-8',
      },
      createCatalog()
    );
    const body = parseToolJson(result);
    const talk = body.talk as { url: string };
    const speaker = body.speaker as { url: string };
    const clips = body.clips as { url: string }[];

    expect(result.isError).toBe(false);
    expect(talk.url).toBe(
      'https://www.gettreadtalks.com/talks/john-doe/sample-sermon-on-romans-8'
    );
    expect(speaker.url).toBe('https://www.gettreadtalks.com/speakers/john-doe');
    expect(clips[0]?.url).toBe(
      'https://www.gettreadtalks.com/clips/sample-clip-no-condemnation'
    );
  });

  it('includes format when set and omits it when unset', async () => {
    const debate = await loadTalk(
      {
        speakerSlug: 'john-doe',
        talkSlug: 'sample-sermon-on-romans-8',
      },
      createCatalog()
    );
    const debateBody = parseToolJson(debate);
    const debateTalk = debateBody.talk as { format?: string };

    expect(debateTalk.format).toBe('debate');

    const unset = await loadTalk(
      {
        speakerSlug: 'john-doe',
        talkSlug: 'sample-talk-the-lord-is-my-shepherd',
      },
      createCatalog()
    );
    const unsetBody = parseToolJson(unset);

    expect(unsetBody.talk).not.toHaveProperty('format');
  });

  it('returns not found for a missing talk', async () => {
    const result = await loadTalk(
      { speakerSlug: 'john-doe', talkSlug: 'draft-talk' },
      createCatalog()
    );
    const body = parseToolJson(result);

    expect(result.isError).toBe(true);
    expect(body.error).toBe('Talk not found.');
  });
});

describe('listSpeakers', () => {
  it('returns canonical speaker urls', async () => {
    const result = await listSpeakers({}, createCatalog());
    const body = parseToolJson(result);
    const speakers = body.speakers as { name: string; url: string }[];

    expect(speakers[0]?.name).toBe('John Doe');
    expect(speakers[0]?.url).toBe(
      'https://www.gettreadtalks.com/speakers/john-doe'
    );
  });
});

describe('listTopics', () => {
  it('returns canonical topic urls and talk counts', async () => {
    const result = await listTopics({}, createCatalog());
    const body = parseToolJson(result);
    const topics = body.topics as {
      talkCount: number;
      title: string;
      url: string;
    }[];

    expect(topics[0]?.title).toBe('Grace');
    expect(topics[0]?.talkCount).toBe(2);
    expect(topics[0]?.url).toBe('https://www.gettreadtalks.com/topics/grace');
  });
});

describe('listCollections', () => {
  it('returns canonical collection urls', async () => {
    const result = await listCollections({}, createCatalog());
    const body = parseToolJson(result);
    const collections = body.collections as {
      talkCount: number;
      url: string;
    }[];

    expect(collections[0]?.talkCount).toBe(1);
    expect(collections[0]?.url).toBe(
      'https://www.gettreadtalks.com/collections/example-series-the-psalms'
    );
  });
});

describe('loadCollection', () => {
  it('returns the collection talks with canonical urls', async () => {
    const result = await loadCollection(
      { slug: 'example-series-the-psalms' },
      createCatalog()
    );
    const body = parseToolJson(result);
    const talks = body.talks as { url: string }[];

    expect(result.isError).toBe(false);
    expect(talks[0]?.url).toBe(
      'https://www.gettreadtalks.com/talks/john-doe/sample-talk-the-lord-is-my-shepherd'
    );
  });

  it('returns not found for an unknown collection', async () => {
    const result = await loadCollection({ slug: 'missing' }, createCatalog());
    const body = parseToolJson(result);

    expect(result.isError).toBe(true);
    expect(body.error).toBe('Collection not found.');
  });

  it('returns not found when a collection has no published talks', async () => {
    const result = await loadCollection(
      { slug: 'empty-series' },
      createCatalog({
        loadCollectionBySlug: (slug) => {
          if (slug !== 'empty-series') {
            return Promise.resolve(null);
          }

          return Promise.resolve({
            collection: {
              slug: 'empty-series',
              title: 'Empty Series',
            },
            talks: [],
          });
        },
      })
    );
    const body = parseToolJson(result);

    expect(result.isError).toBe(true);
    expect(body.error).toBe('Collection not found.');
  });
});

describe('listClips', () => {
  it('returns canonical clip urls', async () => {
    const result = await listClips({ query: 'condemnation' }, createCatalog());
    const body = parseToolJson(result);
    const clips = body.clips as { title: string; url: string }[];

    expect(clips.length).toBe(1);
    expect(clips[0]?.title).toBe('Sample Clip: No Condemnation');
    expect(clips[0]?.url).toBe(
      'https://www.gettreadtalks.com/clips/sample-clip-no-condemnation'
    );
  });
});

describe('loadClip', () => {
  it('returns the clip with canonical urls', async () => {
    const result = await loadClip(
      { slug: 'sample-clip-no-condemnation' },
      createCatalog()
    );
    const body = parseToolJson(result);
    const clip = body.clip as { url: string };
    const talk = body.talk as { url: string };

    expect(result.isError).toBe(false);
    expect(clip.url).toBe(
      'https://www.gettreadtalks.com/clips/sample-clip-no-condemnation'
    );
    expect(talk.url).toBe(
      'https://www.gettreadtalks.com/talks/john-doe/sample-sermon-on-romans-8'
    );
  });

  it('returns not found for a missing clip', async () => {
    const result = await loadClip({ slug: 'missing' }, createCatalog());
    const body = parseToolJson(result);

    expect(result.isError).toBe(true);
    expect(body.error).toBe('Clip not found.');
  });

  it('returns a clip that has no parent talk', async () => {
    const result = await loadClip(
      { slug: noCondemnationClip.slug },
      createCatalog({
        loadClipBySlug: () =>
          Promise.resolve({
            clip: noCondemnationClip,
            speaker: john,
            talk: null,
          }),
      })
    );
    const body = parseToolJson(result);

    expect(result.isError).toBe(false);
    expect(body.clip).toMatchObject({ slug: noCondemnationClip.slug });
    expect(body.talk).toBeNull();
  });

  it("links the parent talk under the talk's own speaker", async () => {
    const result = await loadClip(
      { slug: noCondemnationClip.slug },
      createCatalog({
        loadClipBySlug: () =>
          Promise.resolve({
            clip: noCondemnationClip,
            speaker: null,
            talk: {
              slug: romansTalk.slug,
              speaker: john,
              status: 'published',
              title: romansTalk.title,
            },
          }),
      })
    );
    const body = parseToolJson(result);

    expect(body.talk).toMatchObject({
      url: 'https://www.gettreadtalks.com/talks/john-doe/sample-sermon-on-romans-8',
    });
  });

  it('returns not found when the parent talk is unpublished', async () => {
    const result = await loadClip(
      { slug: 'draft-parent-clip' },
      createCatalog({
        loadClipBySlug: (slug) => {
          if (slug !== 'draft-parent-clip') {
            return Promise.resolve(null);
          }

          return Promise.resolve({
            clip: {
              slug: 'draft-parent-clip',
              title: 'Clip on a draft talk',
            },
            speaker: john,
            talk: {
              slug: 'draft-talk',
              speaker: john,
              status: 'draft',
              title: 'Draft Talk',
            },
          });
        },
      })
    );
    const body = parseToolJson(result);

    expect(result.isError).toBe(true);
    expect(body.error).toBe('Clip not found.');
  });
});

async function postMcp(
  handler: (request: Request) => Promise<Response>,
  method: string,
  params: Record<string, unknown>,
  id = 1
) {
  return await handler(
    new Request('https://www.gettreadtalks.com/mcp', {
      body: JSON.stringify({
        id,
        jsonrpc: '2.0',
        method,
        params,
      }),
      headers: {
        Accept: 'application/json, text/event-stream',
        'Content-Type': 'application/json',
      },
      method: 'POST',
    })
  );
}

describe('createTreadMcpHandler', () => {
  it('rejects an oversized search query', async () => {
    const handler = createTreadMcpHandler(createCatalog());
    await postMcp(handler, 'initialize', {
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0.0' },
      protocolVersion: '2025-11-25',
    });
    await postMcp(handler, 'notifications/initialized', {});
    const response = await postMcp(
      handler,
      'tools/call',
      {
        arguments: { query: 'x'.repeat(201) },
        name: 'search_talks',
      },
      2
    );
    const body = await response.text();

    expect(response.ok).toBe(true);
    expect(body.includes('Sample Sermon on Romans 8')).toBe(false);
    expect(body).toMatch(/200.{0,20}character/iu);
  });
});

describe('tool list', () => {
  it('lists catalog and account tools before sign-in', async () => {
    const handler = createTreadMcpHandler(createCatalog());
    const response = await handler(
      new Request('https://www.gettreadtalks.com/mcp', {
        body: JSON.stringify({ id: 1, jsonrpc: '2.0', method: 'tools/list' }),
        headers: {
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
          'MCP-Protocol-Version': '2025-06-18',
        },
        method: 'POST',
      })
    );
    const text = await response.text();
    const { result } = JSON.parse(text.slice(text.indexOf('{'))) as {
      result: { tools: { inputSchema: unknown; name: string }[] };
    };

    expect(result.tools.map((tool) => tool.name).toSorted()).toEqual([
      'create_talk',
      'favorite_talk',
      'finish_talk',
      'get_clip',
      'get_collection',
      'get_draft_talk',
      'get_talk',
      'list_clips',
      'list_collections',
      'list_content_gaps',
      'list_my_favorites',
      'list_my_finished_talks',
      'list_speakers',
      'list_topics',
      'search_talks',
      'unfavorite_talk',
      'unfinish_talk',
      'update_draft_talk',
    ]);
    expect(
      result.tools.find((tool) => tool.name === 'favorite_talk')?.inputSchema
    ).toMatchObject({ required: ['speakerSlug', 'talkSlug'] });
    expect(
      result.tools.find((tool) => tool.name === 'list_clips')?.inputSchema
    ).toMatchObject({
      properties: {
        limit: { description: expect.stringMatching(/^Maximum results /u) },
      },
    });
  });
});

describe('protocol support', () => {
  function buildRequest(method: string, params: Record<string, unknown> = {}) {
    return new Request('https://www.gettreadtalks.com/mcp', {
      body: JSON.stringify({
        id: 1,
        jsonrpc: '2.0',
        method,
        params: {
          ...params,
          _meta: {
            'io.modelcontextprotocol/clientCapabilities': {},
            'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          },
        },
      }),
      headers: {
        Accept: 'application/json, text/event-stream',
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': '2026-07-28',
        'Mcp-Method': method,
      },
      method: 'POST',
    });
  }

  it('does not offer tool list updates', async () => {
    const handler = createTreadMcpHandler(createCatalog());

    const response = await handler(buildRequest('server/discover'));

    await expect(response.json()).resolves.toMatchObject({
      result: { capabilities: { tools: { listChanged: false } } },
    });
  });

  it('tells clients that it can report back on tasks', async () => {
    const handler = createTreadMcpHandler(createCatalog());

    const response = await handler(buildRequest('server/discover'));

    await expect(response.json()).resolves.toMatchObject({
      result: {
        capabilities: {
          extensions: { 'io.modelcontextprotocol/tasks': {} },
        },
      },
    });
  });

  it('ends a subscription request instead of holding it open', async () => {
    const handler = createTreadMcpHandler(createCatalog());

    const response = await handler(
      buildRequest('subscriptions/listen', {
        notifications: { toolsListChanged: true },
      })
    );

    // Reading the whole body hangs if the stream stays open.
    await expect(response.text()).resolves.toContain(
      'Subscription limit reached'
    );
  });
});
