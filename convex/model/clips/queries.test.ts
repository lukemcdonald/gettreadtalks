import { api } from '../../_generated/api';
import {
  createConvexTest,
  insertClip,
  insertSpeaker,
  insertTalk,
  seedVisibilityCatalog,
  signInAs,
  visibilitySlugs,
} from '../../test.setup';

describe('listAllClips', () => {
  it('includes the parent talk title for manage lists', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);
    const { asUser } = await signInAs(t, {
      email: 'admin@example.test',
      name: 'Admin',
      role: 'admin',
    });

    const result = await asUser.query(api.clips.listAllClips, {
      paginationOpts: {
        cursor: null,
        numItems: 20,
      },
      status: 'all',
    });
    const clip = result.page.find(
      (item) => item.slug === visibilitySlugs.clipOnPublishedTalk
    );

    expect(clip?.talkTitle).toBe('Grace Abounding');
  });
});

describe('listClipSlugs', () => {
  it('omits published clips whose parent talk is unpublished', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const clips = await t.query(api.clips.listClipSlugs, {});
    const slugs = clips.map((clip) => clip.slug).toSorted();

    expect(slugs).toEqual([
      visibilitySlugs.clipOnPublishedTalk,
      visibilitySlugs.standaloneClip,
    ]);
  });
});

describe('getClipBySlug', () => {
  it('returns a published clip on a published talk and hides a clip whose parent talk is unpublished', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const published = await t.query(api.clips.getClipBySlug, {
      slug: visibilitySlugs.clipOnPublishedTalk,
    });
    const unpublishedParent = await t.query(api.clips.getClipBySlug, {
      slug: visibilitySlugs.clipOnDraftTalk,
    });

    expect(published?.clip.slug).toBe(visibilitySlugs.clipOnPublishedTalk);
    expect(unpublishedParent).toBeNull();
  });

  it("returns the talk with its own speaker, not the clip's", async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      const talkId = await insertTalk(ctx, {
        speakerId: await insertSpeaker(ctx, { slug: 'talk-speaker' }),
      });

      await insertClip(ctx, {
        speakerId: await insertSpeaker(ctx, { slug: 'clip-speaker' }),
        talkId,
      });
    });

    const result = await t.query(api.clips.getClipBySlug, { slug: 'a-clip' });

    expect(result?.speaker?.slug).toBe('clip-speaker');
    expect(result?.talk?.speaker?.slug).toBe('talk-speaker');
  });
});

describe('listClips', () => {
  it('keeps a later page when a clip on an unpublished talk drops out', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const first = await t.query(api.clips.listClips, {
      paginationOpts: {
        cursor: null,
        numItems: 2,
      },
    });

    expect(first.page.map((clip) => clip.slug)).toEqual([
      visibilitySlugs.standaloneClip,
    ]);
    expect(first.isDone).toBe(false);

    const second = await t.query(api.clips.listClips, {
      paginationOpts: {
        cursor: first.continueCursor,
        numItems: 2,
      },
    });

    expect(second.page.map((clip) => clip.slug)).toEqual([
      visibilitySlugs.clipOnPublishedTalk,
    ]);
    expect(second.isDone).toBe(true);
  });
});
