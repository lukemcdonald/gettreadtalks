import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from '@/components/ui';
import { buildClipPath } from '@/features/clips/utils';
import { buildSpeakerPath, getSpeakerName } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';
import { loadUserFavorites } from '@/features/users/queries/load-user-favorites';

import { AccountTable } from '../_components/account-table';
import {
  FavoriteClipRow,
  FavoriteSpeakerRow,
} from './_components/favorite-entity-row';
import { FavoriteTalkRow } from './_components/favorite-talk-row';

type UserFavorites = Awaited<ReturnType<typeof loadUserFavorites>>;

function FavoritesEmpty() {
  return (
    <div className="p-6">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No favorites yet</EmptyTitle>
          <EmptyDescription>
            Start exploring to build your collection!
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}

function FavoritesTabs({ clips, speakers, talks }: UserFavorites) {
  const tabs = [
    { count: talks.length, label: 'Talks', value: 'talks' },
    { count: speakers.length, label: 'Speakers', value: 'speakers' },
    { count: clips.length, label: 'Clips', value: 'clips' },
  ].filter((tab) => tab.count > 0);

  return (
    <Tabs defaultValue={tabs[0]?.value ?? 'talks'}>
      <div className="border-input border-b px-6">
        <TabsList variant="underline">
          {tabs.map((tab) => (
            <TabsTab key={tab.value} value={tab.value}>
              {tab.label}
              <Badge
                className="not-in-data-active:text-muted-foreground"
                variant="outline"
              >
                {tab.count}
              </Badge>
            </TabsTab>
          ))}
        </TabsList>
      </div>
      <TabsPanel value="talks">
        <AccountTable label="Talk">
          {talks.map((talk) => (
            <FavoriteTalkRow
              href={talk.speaker ? buildTalkPath(talk) : ''}
              key={talk._id}
              scripture={talk.scripture}
              speaker={talk.speaker}
              talkId={talk._id}
              title={talk.title}
            />
          ))}
        </AccountTable>
      </TabsPanel>
      <TabsPanel value="speakers">
        <AccountTable label="Speaker">
          {speakers.map((speaker) => (
            <FavoriteSpeakerRow
              href={buildSpeakerPath(speaker)}
              key={speaker._id}
              speakerId={speaker._id}
              title={getSpeakerName(speaker)}
            />
          ))}
        </AccountTable>
      </TabsPanel>
      <TabsPanel value="clips">
        <AccountTable label="Clip">
          {clips.map((clip) => (
            <FavoriteClipRow
              clipId={clip._id}
              href={buildClipPath(clip)}
              key={clip._id}
              title={clip.title}
            />
          ))}
        </AccountTable>
      </TabsPanel>
    </Tabs>
  );
}

export default async function FavoritesPage() {
  const { clips, speakers, talks } = await loadUserFavorites();
  const total = clips.length + speakers.length + talks.length;

  return (
    <>
      <PageHeader
        description="Talks, speakers, and clips you've saved."
        title="Favorites"
      />
      <Card>
        {total === 0 ? (
          <FavoritesEmpty />
        ) : (
          <FavoritesTabs clips={clips} speakers={speakers} talks={talks} />
        )}
      </Card>
    </>
  );
}
