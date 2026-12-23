import { loadFormOptions } from '@/app/manage/(editor)/_queries/load-form-options';
import { createTalkAction } from '@/features/talks/actions/create-talk';
import { CreateTalkForm } from '@/features/talks/components/create-talk-form';

export async function CreateTalkFormLoader() {
  const { collections, speakers, topics } = await loadFormOptions();

  return (
    <CreateTalkForm
      collections={collections}
      createTalkAction={createTalkAction}
      speakers={speakers}
      topics={topics}
    />
  );
}
