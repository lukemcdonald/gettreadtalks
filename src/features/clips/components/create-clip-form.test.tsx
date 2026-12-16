/// <reference types="vitest/globals" />

import { describe, expect, it, render, screen, waitFor } from '@/test';

import { CreateClipForm } from './create-clip-form';

const { createClipAction } = vi.hoisted(() => ({
  createClipAction: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/manage/clips/new',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/clips/actions/create-clip', () => ({ createClipAction }));

describe('CreateClipForm', () => {
  it('creates a clip from a media URL alone', async () => {
    createClipAction.mockResolvedValue({
      data: { clipId: 'clips:new' },
      success: true,
    });
    const { click, type } = render(<CreateClipForm speakers={[]} talks={[]} />);

    await type(
      screen.getByLabelText(/Media URL/u),
      'https://www.youtube.com/watch?v=aaa'
    );
    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(createClipAction).toHaveBeenCalledTimes(1);
    });
    expect(createClipAction.mock.calls[0]?.[0]).toMatchObject({
      mediaUrl: 'https://www.youtube.com/watch?v=aaa',
      title: '',
    });
  });
});
