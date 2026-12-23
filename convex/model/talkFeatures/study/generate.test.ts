import { HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { api, internal } from '../../../_generated/api';
import { ErrorCodes } from '../../../lib/errors';
import { serveAiGateway, serveTranscriptsApi } from '../../../test.msw';
import {
  createConvexTest,
  seedVisibilityCatalog,
  signInAs,
  visibilitySlugs,
} from '../../../test.setup';

const GENERATED_STUDY_BODY = `## Main points

### A father who runs
The father runs before the speech is finished. Luke 15:20

## Key passages

### Luke 15:11-32
The father runs to the returning son.`;

async function seedTalkWithTranscript() {
  const t = createConvexTest();
  await seedVisibilityCatalog(t);
  const published = await t.query(api.talks.getTalkBySlug, {
    speakerSlug: visibilitySlugs.publishedSpeaker,
    talkSlug: visibilitySlugs.publishedTalk,
  });

  expect(published).not.toBeNull();

  if (!published) {
    throw new Error('expected a published talk');
  }

  await t.mutation(internal.talks.upsertTalkTranscript, {
    source: 'youtube_captions',
    status: 'done',
    talkId: published.talk._id,
    text: 'Cleaned transcript for study generation.',
  });

  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });
  const { asUser: asMember } = await signInAs(t, {
    email: 'member@example.test',
    name: 'Member',
    role: 'user',
  });

  return {
    asAdmin,
    asMember,
    t,
    talkId: published.talk._id,
  };
}

describe('generateStudy', () => {
  it('fetches a missing transcript before generating', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);
    const published = await t.query(api.talks.getTalkBySlug, {
      speakerSlug: visibilitySlugs.publishedSpeaker,
      talkSlug: visibilitySlugs.publishedTalk,
    });

    expect(published).not.toBeNull();

    if (!published) {
      throw new Error('expected a published talk');
    }

    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      name: 'Admin',
      role: 'admin',
    });
    const talkId = published.talk._id;
    const fetchedTranscript = 'Fetched transcript for study generation.';

    serveTranscriptsApi(() => HttpResponse.json({ text: fetchedTranscript }));
    serveAiGateway({ study: GENERATED_STUDY_BODY });

    const created = await asAdmin.action(api.talkFeatures.generateStudy, {
      talkId,
    });

    expect(created.status).toBe('success');

    const loaded = await asAdmin.query(api.talks.getTalkTranscriptText, {
      talkId,
    });
    const draft = await asAdmin.query(api.talkFeatures.getTalkFeature, {
      kind: 'study',
      talkId,
    });

    expect(loaded?.text).toBe(fetchedTranscript);
    expect(draft?.body).toBe(GENERATED_STUDY_BODY);
  });

  it('saves a draft and refuses a manually edited or published study', async () => {
    const { asAdmin, asMember, t, talkId } = await seedTalkWithTranscript();

    serveAiGateway({ study: GENERATED_STUDY_BODY });

    await expect(
      t.action(api.talkFeatures.generateStudy, { talkId })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.AUTH_REQUIRED,
      },
    });
    await expect(
      asMember.action(api.talkFeatures.generateStudy, { talkId })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.FORBIDDEN,
      },
    });

    const created = await asAdmin.action(api.talkFeatures.generateStudy, {
      talkId,
    });

    expect(created.status).toBe('success');

    const draft = await asAdmin.query(api.talkFeatures.getTalkFeature, {
      kind: 'study',
      talkId,
    });

    expect(draft?.body).toBe(GENERATED_STUDY_BODY);
    expect(draft?.status).toBeUndefined();
    expect(draft?.manuallyEditedAt).toBeUndefined();

    const refusedFilled = await asAdmin.action(api.talkFeatures.generateStudy, {
      talkId,
    });

    expect(refusedFilled.status).toBe('failed');

    await asAdmin.mutation(api.talkFeatures.updateTalkFeature, {
      body: '## Main points\n\nHand-edited study.',
      kind: 'study',
      talkId,
    });

    const refusedManual = await asAdmin.action(api.talkFeatures.generateStudy, {
      talkId,
    });
    const manual = await asAdmin.query(api.talkFeatures.getTalkFeature, {
      kind: 'study',
      talkId,
    });

    expect(refusedManual).toEqual({
      errorCode: 'ALREADY_REVIEWED',
      message: 'This study has already been reviewed.',
      status: 'failed',
    });
    expect(manual?.body).toBe('## Main points\n\nHand-edited study.');
  });
});
