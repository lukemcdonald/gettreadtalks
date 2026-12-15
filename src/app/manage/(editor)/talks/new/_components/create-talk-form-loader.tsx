import { loadFormOptions } from '@/app/manage/(editor)/_queries/load-form-options';
import { CreateTalkForm } from '@/features/talks/components/create-talk-form';

export async function CreateTalkFormLoader() {
  const { collections, speakers, topics } = await loadFormOptions();

  return (
    <CreateTalkForm
      collections={collections}
      speakers={speakers}
      topics={topics}
    />
  );
}
