import { TableCell, TableRow } from '@/components/ui';
import { render, screen } from '@/test';

import { ManageTable } from './manage-table';

describe('ManageTable', () => {
  it('shows headers, or why the table is empty', () => {
    const { rerender } = render(
      <ManageTable isEmpty={false} resource="talks">
        <TableRow>
          <TableCell>A talk</TableCell>
          <TableCell>Published</TableCell>
          <TableCell>Menu</TableCell>
        </TableRow>
      </ManageTable>
    );

    expect(screen.getByRole('columnheader', { name: 'Title' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeVisible();

    rerender(<ManageTable isEmpty resource="talks" />);
    expect(screen.getByText('No talks yet')).toBeInTheDocument();

    rerender(<ManageTable isEmpty isFiltered resource="talks" />);
    expect(screen.getByText('No talks found')).toBeInTheDocument();
  });
});
