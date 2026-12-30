import type { TalkId } from '@/features/talks/types';

import { redirect } from 'next/navigation';

import {
  loadCollectionOptions,
  loadSpeakerOptions,
  loadTopicOptions,
} from '@/app/manage/(editor)/_queries/load-form-options';
import { TalkEditorContainer } from '@/app/manage/(editor)/talks/[talkId]/_components/talk-editor-container';
import { destroyTalkAction } from '@/features/talks/actions/destroy-talk';
import { publishTalkAction } from '@/features/talks/actions/publish-talk';
import { unpublishTalkAction } from '@/features/talks/actions/unpublish-talk';
import { updateTalkAction } from '@/features/talks/actions/update-talk';
import { updateTalkFeatureAction } from '@/features/talks/actions/update-talk-study';
import {
  loadTalk,
  loadTalkFeature,
  loadTalkTranscript,
} from '@/features/talks/queries/load-talk';
import { loadTalkTopics } from '@/features/talks/queries/load-talk-topics';
import {
  ADMIN_LIST_PATHS,
  buildEntityEditPath,
  getLoginRedirect,
} from '@/lib/entities/paths';
import { requireAdminUser } from '@/services/auth/server';

interface TalkEditorLoaderProps {
  params: Promise<{ talkId: TalkId }>;
}

export async function TalkEditorLoader({ params }: TalkEditorLoaderProps) {
  const { talkId } = await params;

  await requireAdminUser(
    getLoginRedirect(buildEntityEditPath('talks', talkId))
  );

  const [talk, collections, speakers, topics] = await Promise.all([
    loadTalk(talkId),
    loadCollectionOptions(),
    loadSpeakerOptions(),
    loadTopicOptions(),
  ]);

  if (!talk) {
    redirect(ADMIN_LIST_PATHS.talks);
  }

  // These queries refuse a malformed id, so they wait until the talk is found.
  const [talkTopics, feature, transcript] = await Promise.all([
    loadTalkTopics(talkId),
    loadTalkFeature(talkId),
    loadTalkTranscript(talkId),
  ]);

  return (
    <TalkEditorContainer
      collections={collections}
      destroyTalkAction={destroyTalkAction}
      hasTranscript={Boolean(transcript)}
      key={talk._id}
      publishTalkAction={publishTalkAction}
      speakers={speakers}
      studyFeature={feature}
      talk={{
        ...talk,
        topicIds: talkTopics.map((topic) => topic._id),
      }}
      topics={topics}
      unpublishTalkAction={unpublishTalkAction}
      updateTalkAction={updateTalkAction}
      updateTalkFeatureAction={updateTalkFeatureAction}
    />
  );
}
