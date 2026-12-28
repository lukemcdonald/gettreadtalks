import { ManageTable, ManageTitleLink } from '@/components/manage-table';
import { TableCell, TableRow } from '@/components/ui';
import { loadTalksWithoutTranscript } from '@/features/talks/queries/load-talks-without-transcript';
import {
  buildTalkEditPath,
  formatTranscriptFetchFailure,
} from '@/features/talks/utils';

export async function TranscriptQueue() {
  const talks = await loadTalksWithoutTranscript();

  return (
    <ManageTable isEmpty={talks.length === 0} resource="transcripts">
      {talks.map((talk) => (
        <TableRow className="relative min-h-11" key={talk._id}>
          <TableCell className="whitespace-normal">
            <ManageTitleLink
              href={buildTalkEditPath(talk._id, 'transcript')}
              title={talk.title || 'Untitled talk'}
            />
          </TableCell>
          <TableCell className="text-muted-foreground whitespace-normal">
            {formatTranscriptFetchFailure(talk.lastError ?? {}) ?? '—'}
          </TableCell>
        </TableRow>
      ))}
    </ManageTable>
  );
}
