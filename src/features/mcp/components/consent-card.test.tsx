/// <reference types="vitest/globals" />

import { beforeEach, describe, expect, it, render, screen } from '@/test';

import { ConsentCard } from './consent-card';

const { authorize, authRequest } = vi.hoisted(() => ({
  authorize: vi.fn(),
  authRequest: { current: undefined as unknown },
}));

vi.mock('convex/react', () => ({
  useAction: () => authorize,
  useQuery: () => authRequest.current,
}));

const redirectRequest = {
  clientId: 'client-1',
  clientName: 'Claude',
  kind: 'redirect',
  redirectUri: 'https://claude.ai/api/mcp/auth_callback',
  scopes: [
    { description: 'See your favorite talks', name: 'favorites:read' },
    {
      description: 'Add and remove your favorite talks',
      name: 'favorites:write',
    },
  ],
  serverName: 'TREAD Talks account',
  status: 'pending',
};

function renderCard(request: unknown) {
  authRequest.current = request;

  return render(<ConsentCard requestId="request-1" />);
}

describe('ConsentCard', () => {
  beforeEach(() => {
    authorize.mockReset();
  });

  it('lists the requested scopes and labels the client name as unverified', () => {
    renderCard(redirectRequest);

    expect(screen.getByText('See your favorite talks')).toBeVisible();
    expect(
      screen.getByText('Add and remove your favorite talks')
    ).toBeVisible();
    expect(screen.getByTestId('consent-client-name')).toHaveTextContent(
      /Claude.*unverified/u
    );
    expect(screen.getByText('claude.ai')).toBeVisible();
  });

  it('names an app scheme instead of a host it could spoof', () => {
    renderCard({ ...redirectRequest, redirectUri: 'evilapp://claude.ai/cb' });

    expect(screen.queryByText('claude.ai')).not.toBeInTheDocument();
    expect(screen.getByText(/evilapp:/u)).toBeVisible();
  });

  it('denies and follows the returned redirect', async () => {
    const assign = vi
      .spyOn(window.location, 'assign')
      .mockImplementation(() => {});
    authorize.mockResolvedValue({
      redirectUrl:
        'https://claude.ai/api/mcp/auth_callback?error=access_denied',
    });
    const { click } = renderCard(redirectRequest);

    await click(screen.getByRole('button', { name: 'Deny' }));

    expect(authorize).toHaveBeenCalledWith({
      approve: false,
      requestId: 'request-1',
    });
    expect(assign).toHaveBeenCalledWith(
      'https://claude.ai/api/mcp/auth_callback?error=access_denied'
    );
    assign.mockRestore();
  });

  it('keeps a device request from being approved until the code is confirmed', async () => {
    authorize.mockResolvedValue({ redirectUrl: null });
    const { click } = renderCard({
      ...redirectRequest,
      kind: 'device',
      redirectUri: undefined,
      userCode: 'ABCD-EFGH',
    });
    const allow = screen.getByRole('button', { name: 'Allow' });

    expect(screen.getByText('ABCD-EFGH')).toBeVisible();
    expect(allow).toBeDisabled();

    await click(screen.getByRole('checkbox'));
    await click(allow);

    expect(authorize).toHaveBeenCalledWith({
      approve: true,
      requestId: 'request-1',
      userCode: 'ABCD-EFGH',
    });
    expect(await screen.findByText(/go back to your agent/iu)).toBeVisible();
  });

  it.each([
    ['unknown or expired', null],
    ['already used', { ...redirectRequest, status: 'approved' }],
  ])(
    'shows a plain message and no Allow button for an %s request',
    (_label, request) => {
      renderCard(request);

      expect(screen.getByText(/no longer valid/iu)).toBeVisible();
      expect(
        screen.queryByRole('button', { name: 'Allow' })
      ).not.toBeInTheDocument();
    }
  );
});
