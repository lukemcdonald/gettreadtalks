import { render, screen } from '@/test';

import {
  HeaderSearchDesktopTrigger,
  SearchHotkeyLabelText,
} from './header-search-triggers';

describe('HeaderSearchDesktopTrigger', () => {
  const MOCK_HOTKEY = '⌘K';

  it('keeps the Mac hotkey accessible name when reserving Ctrl K width', () => {
    render(
      <HeaderSearchDesktopTrigger
        hotkey={<SearchHotkeyLabelText>{MOCK_HOTKEY}</SearchHotkeyLabelText>}
      />
    );

    expect(
      screen.getByRole('button', { name: `Search ${MOCK_HOTKEY}` })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Ctrl K/u })
    ).not.toBeInTheDocument();
  });
});
