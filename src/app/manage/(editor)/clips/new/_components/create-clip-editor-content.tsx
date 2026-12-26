import {
  loadSpeakerOptions,
  loadTalkOptions,
} from '@/app/manage/(editor)/_queries/load-form-options';
import { createClipAction } from '@/features/clips/actions/create-clip';
import { CreateClipForm } from '@/features/clips/components/create-clip-form';

export async function CreateClipEditorContent() {
  const [speakers, talks] = await Promise.all([
    loadSpeakerOptions(),
    loadTalkOptions(),
  ]);

  return (
    <CreateClipForm
      createClipAction={createClipAction}
      speakers={speakers}
      talks={talks}
    />
  );
}
