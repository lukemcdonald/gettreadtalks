import {
  loadCollectionOptions,
  loadSpeakerOptions,
  loadTopicOptions,
} from '@/app/manage/(editor)/_queries/load-form-options';
import { CreateTalkFormContainer } from '@/app/manage/(editor)/talks/new/_components/create-talk-form-container';
import { createTalkAction } from '@/features/talks/actions/create-talk';

export async function CreateTalkFormLoader() {
  const [collections, speakers, topics] = await Promise.all([
    loadCollectionOptions(),
    loadSpeakerOptions(),
    loadTopicOptions(),
  ]);

  return (
    <CreateTalkFormContainer
      collections={collections}
      createTalkAction={createTalkAction}
      speakers={speakers}
      topics={topics}
    />
  );
}
