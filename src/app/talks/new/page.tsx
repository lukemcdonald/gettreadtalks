import type { ManageTalksSearchParams } from '@/app/manage/(area)/talks/_components/talks-content';

import { CreateTalkSheetPage } from '@/app/@sheet/_components/create-talk-sheet-page';
import { AdminSheetFallback } from '@/app/_components/admin-sheet-fallback';
import ManageTalksPage from '@/app/manage/(area)/talks/page';
import { ADMIN_LIST_PATHS, buildEntityNewPath } from '@/lib/entities/paths';

export default function Page({
  searchParams,
}: {
  searchParams: Promise<ManageTalksSearchParams>;
}) {
  return (
    <AdminSheetFallback
      returnPath={buildEntityNewPath('talks')}
      sheet={<CreateTalkSheetPage closeHref={ADMIN_LIST_PATHS.talks} />}
    >
      <ManageTalksPage searchParams={searchParams} />
    </AdminSheetFallback>
  );
}
