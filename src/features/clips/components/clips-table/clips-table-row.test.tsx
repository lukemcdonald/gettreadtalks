import type { AdminClip } from '@/features/clips/types';

import { Table, TableBody } from '@/components/ui';
import { buildClipPath } from '@/features/clips/utils';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { render, screen } from '@/test';

import { ClipsTableRow } from './clips-table-row';

describe('ClipsTableRow', () => {
  function createClip(overrides: Partial<AdminClip> = {}): AdminClip {
    return {
      _creationTime: 1,
      _id: 'clips:grace' as AdminClip['_id'],
      mediaUrl: 'https://example.com/clip',
      slug: 'grace-clip',
      speaker: {
        _creationTime: 1,
        _id: 'speakers:john-piper' as NonNullable<AdminClip['speaker']>['_id'],
        firstName: 'John',
        lastName: 'Piper',
        slug: 'john-piper',
      },
      status: 'published',
      talkTitle: 'Grace Abounding',
      title: 'Grace Clip',
      ...overrides,
    } as AdminClip;
  }

  function setup(clip: AdminClip) {
    return render(
      <Table>
        <TableBody>
          <ClipsTableRow clip={clip} />
        </TableBody>
      </Table>
    );
  }

  it('opens the edit drawer from the title and shows the talk underneath', () => {
    const clip = createClip();
    setup(clip);

    expect(screen.getByRole('link', { name: clip.title })).toHaveAttribute(
      'href',
      buildEntityEditPath('clips', clip._id)
    );
    expect(screen.getByText('Grace Abounding')).toBeVisible();
  });

  it('opens the clip actions menu from the row', async () => {
    const clip = createClip();
    const { click } = setup(clip);

    await click(screen.getByRole('button', { name: 'More actions' }));

    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute(
      'href',
      buildEntityEditPath('clips', clip._id)
    );
    expect(screen.getByRole('menuitem', { name: 'View' })).toHaveAttribute(
      'href',
      buildClipPath(clip)
    );
  });

  it.each<{ clip: Partial<AdminClip>; reason: string }>([
    { clip: { status: 'draft' }, reason: 'a draft clip' },
    {
      clip: {
        talkId: 'talks:grace' as AdminClip['talkId'],
        talkStatus: 'draft',
      },
      reason: 'a published clip whose talk is a draft',
    },
  ])('offers no View in the row menu for $reason', async ({ clip }) => {
    const { click } = setup(createClip(clip));

    await click(screen.getByRole('button', { name: 'More actions' }));

    expect(screen.queryByRole('menuitem', { name: 'View' })).toBeNull();
  });
});
