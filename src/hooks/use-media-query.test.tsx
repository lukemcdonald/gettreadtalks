import type { DetachedWindowAPI } from 'happy-dom';

import { hydrateRoot } from 'react-dom/client';

import {
  afterEach,
  describe,
  expect,
  it,
  render,
  screen,
  vi,
  waitFor,
} from '@/test';

import { useMediaQuery } from './use-media-query';

const { happyDOM } = window as unknown as { happyDOM: DetachedWindowAPI };
const DEFAULT_WIDTH = window.innerWidth;

describe('useMediaQuery', () => {
  function MediaLabel() {
    const isDesktop = useMediaQuery('lg');

    return <p>{isDesktop ? 'Desktop layout' : 'Mobile layout'}</p>;
  }

  afterEach(() => {
    happyDOM.setViewport({ width: DEFAULT_WIDTH });
  });

  it('matches at a wide viewport', () => {
    happyDOM.setViewport({ width: 1280 });

    render(<MediaLabel />);

    expect(screen.getByText('Desktop layout')).toBeInTheDocument();
  });

  it('does not match at a narrow viewport', () => {
    happyDOM.setViewport({ width: 600 });

    render(<MediaLabel />);

    expect(screen.getByText('Mobile layout')).toBeInTheDocument();
  });

  it('hydrates unmatched server markup without an error when the query matches', async () => {
    happyDOM.setViewport({ width: 1280 });
    const consoleError = vi.spyOn(console, 'error');

    const container = document.createElement('div');
    container.innerHTML = '<p>Mobile layout</p>';
    document.body.append(container);

    const root = hydrateRoot(container, <MediaLabel />);

    await waitFor(() => {
      expect(screen.getByText('Desktop layout')).toBeInTheDocument();
    });

    expect(consoleError).not.toHaveBeenCalled();

    root.unmount();
    container.remove();
  });
});
