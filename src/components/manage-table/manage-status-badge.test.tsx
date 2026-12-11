import { describe, expect, it, render, screen } from '@/test';

import { ManageStatusBadge, ManageStatusDot } from './manage-status-badge';

describe('ManageStatusBadge', () => {
  it('labels published and draft with an outline badge', () => {
    const { rerender } = render(<ManageStatusBadge status="published" />);

    expect(screen.getByText('Published')).toBeVisible();

    rerender(<ManageStatusBadge status="draft" />);
    expect(screen.getByText('Draft')).toBeVisible();
  });
});

describe('ManageStatusDot', () => {
  it('exposes the status name for assistive tech', () => {
    render(<ManageStatusDot status="published" />);

    expect(screen.getByLabelText('Published')).toBeInTheDocument();
  });
});
