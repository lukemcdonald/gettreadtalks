import { api } from '../_generated/api';
import { createConvexTest, signInAs } from '../test.setup';

describe('loadById', () => {
  it('reads a malformed id from a manage URL as missing', async () => {
    const t = createConvexTest();
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      role: 'admin',
    });
    const id = 'not-an-id';

    await expect(
      Promise.all([
        asAdmin.query(api.clips.getClip, { id }),
        asAdmin.query(api.collections.getCollection, { collectionId: id }),
        asAdmin.query(api.speakers.getSpeaker, { speakerId: id }),
        asAdmin.query(api.talks.getTalk, { id }),
        asAdmin.query(api.topics.getTopic, { id }),
      ])
    ).resolves.toEqual([null, null, null, null, null]);
  });
});
