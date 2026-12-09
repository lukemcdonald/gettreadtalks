import { loadFormOptions } from '@/app/manage/(editor)/_queries/load-form-options';
import { CreateClipForm } from '@/features/clips/components/create-clip-form';

export async function CreateClipEditorContent() {
  const { speakers, talks } = await loadFormOptions();

  return <CreateClipForm speakers={speakers} talks={talks} />;
}
