import { USER_ERROR_MESSAGE } from '@/services/errors';
import { captureException } from '@/services/errors/client';
import { render, screen } from '@/test';

import { ProfileForm } from './profile-form';

vi.mock('@/services/errors/client', { spy: true });

describe('ProfileForm', () => {
  it('shows a plain message and reports once when saving throws', async () => {
    const failure = new Error('fetch failed: ECONNRESET');
    const { click, clear, type } = render(
      <ProfileForm
        currentName="Ada"
        updateProfileAction={() => Promise.reject(failure)}
      />
    );
    const name = screen.getByLabelText(/^Name/u);

    await clear(name);
    await type(name, 'Ada Lovelace');
    await click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText(USER_ERROR_MESSAGE)).toBeVisible();
    expect(screen.queryByText(/ECONNRESET/u)).not.toBeInTheDocument();
    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      failure,
      expect.objectContaining({ fingerprint: ['auth', 'updateProfile'] })
    );
  });
});
