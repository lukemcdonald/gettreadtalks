import { loadFormOptions } from '@/app/manage/(editor)/_queries/load-form-options';
import { CreateTalkForm } from '@/features/talks/components/create-talk-form';

export async function CreateTalkFormLoader() {
  const { speakers } = await loadFormOptions();

  return <CreateTalkForm speakers={speakers} />;
}
