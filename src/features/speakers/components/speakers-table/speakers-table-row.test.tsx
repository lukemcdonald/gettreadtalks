/// <reference types="vitest/globals" />

import type { Speaker } from '@/features/speakers/types';

import { Table, TableBody } from '@/components/ui';
import { buildSpeakerPath } from '@/features/speakers/utils';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { describe, expect, it, render, screen } from '@/test';

import { SpeakersTableRow } from './speakers-table-row';

describe('SpeakersTableRow', () => {
  const speaker = {
    _creationTime: 1,
    _id: 'speakers:john-piper' as Speaker['_id'],
    featured: true,
    firstName: 'John',
    lastName: 'Piper',
    ministry: 'Desiring God',
    slug: 'john-piper',
  } as Speaker;

  function setup({
    clipCount = 0,
    status = 'published',
    talkCount = 0,
  }: {
    clipCount?: number;
    status?: 'draft' | 'published';
    talkCount?: number;
  } = {}) {
    return render(
      <Table>
        <TableBody>
          <SpeakersTableRow
            clipCount={clipCount}
            speaker={speaker}
            status={status}
            talkCount={talkCount}
          />
        </TableBody>
      </Table>
    );
  }

  it('opens the edit drawer from the name and has no pencil control', () => {
    setup({ talkCount: 1 });
    const titleLink = screen.getByRole('link', { name: 'John Piper' });

    expect(titleLink).toHaveAttribute(
      'href',
      buildEntityEditPath('speakers', speaker._id)
    );
    expect(titleLink).not.toHaveAttribute('href', '');
    expect(
      screen.queryByRole('link', { name: 'Edit John Piper' })
    ).not.toBeInTheDocument();
    expect(screen.getByText('Desiring God')).toBeVisible();
    expect(screen.getByText('1')).toBeVisible();
  });

  it('opens the edit drawer from a speaker with no public content', () => {
    setup({ status: 'draft' });
    const titleLink = screen.getByRole('link', { name: 'John Piper' });

    expect(titleLink).toHaveAttribute(
      'href',
      buildEntityEditPath('speakers', speaker._id)
    );
  });

  it('opens the speaker actions menu from the row', async () => {
    const { click } = setup();

    await click(screen.getByRole('button', { name: 'More actions' }));

    expect(screen.getByRole('menuitem', { name: 'View' })).toHaveAttribute(
      'href',
      buildSpeakerPath(speaker)
    );
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  });
});
