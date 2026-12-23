/// <reference types="vitest/globals" />

import { beforeEach, describe, expect, it, render, screen } from '@/test';

import { ConsentCard } from './consent-card';

const { authorize, authRequest, findAuthRequest } = vi.hoisted(() => ({
  authorize: vi.fn(),
  authRequest: { current: undefined as unknown },
  findAuthRequest: vi.fn(),
}));

vi.mock('convex/react', () => ({
  useAction: () => authorize,
  useMutation: () => findAuthRequest,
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

const deviceRequest = {
  ...redirectRequest,
  kind: 'device',
  redirectUri: undefined,
  userCode: 'ABCD-EFGH',
};

function renderCard(request: unknown, requestId = 'request-1') {
  authRequest.current = request;

  return render(<ConsentCard requestId={requestId} />);
}

describe('ConsentCard', () => {
  beforeEach(() => {
    authorize.mockReset();
    findAuthRequest.mockReset();
  });

  it('lists the requested scopes and labels the client name as unverified', () => {
    renderCard(redirectRequest);

    expect(screen.getByText('See your favorite talks')).toBeVisible();
    expect(
      screen.getByText('Add and remove your favorite talks')
    ).toBeVisible();
    expect(screen.getByTestId('consent-client-name')).toHaveTextContent(
      /Claude.*agent name not verified/iu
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
    const { click } = renderCard(deviceRequest);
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
    expect(await screen.findByTestId('consent-done')).toBeVisible();
  });

  it('keeps the done message after the live request stops being pending', async () => {
    const pending = Promise.withResolvers<{ redirectUrl: null }>();
    authorize.mockReturnValue(pending.promise);
    const { click, rerender } = renderCard(deviceRequest);

    await click(screen.getByRole('checkbox'));
    await click(screen.getByRole('button', { name: 'Allow' }));
    authRequest.current = { ...deviceRequest, status: 'approved' };
    rerender(<ConsentCard requestId="request-1" />);

    expect(screen.queryByTestId('consent-invalid')).not.toBeInTheDocument();
    pending.resolve({ redirectUrl: null });
    expect(await screen.findByTestId('consent-done')).toBeVisible();
  });

  it('finds a device request by the code when the page has no request id', async () => {
    findAuthRequest.mockResolvedValue('request-2');
    const { click, type } = renderCard(deviceRequest, '');

    await type(screen.getByRole('textbox', { name: 'Code' }), ' abcd-efgh ');
    await click(screen.getByRole('button', { name: 'Continue' }));

    expect(findAuthRequest).toHaveBeenCalledWith({ userCode: 'ABCD-EFGH' });
    expect(await screen.findByText('ABCD-EFGH')).toBeVisible();
  });

  it('says so when no request matches the code', async () => {
    findAuthRequest.mockResolvedValue(null);
    const { click, type } = renderCard(undefined, '');

    await type(screen.getByRole('textbox', { name: 'Code' }), 'WXYZ-1234');
    await click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByTestId('consent-code-entry')).toBeVisible();
  });

  it('shows the new request when the request id changes', () => {
    const { rerender } = renderCard(redirectRequest);
    const allow = screen.getByRole('button', { name: 'Allow' });

    authRequest.current = { ...redirectRequest, clientName: 'Other agent' };
    rerender(<ConsentCard requestId="request-2" />);

    expect(allow).not.toBeInTheDocument();
    expect(screen.getByTestId('consent-client-name')).toHaveTextContent(
      /Other agent/u
    );
  });

  it.each([
    ['unknown or expired', null],
    ['already used', { ...redirectRequest, status: 'approved' }],
  ])(
    'shows a plain message and no Allow button for an %s request',
    (_label, request) => {
      renderCard(request);

      expect(screen.getByTestId('consent-invalid')).toBeVisible();
      expect(
        screen.queryByRole('button', { name: 'Allow' })
      ).not.toBeInTheDocument();
    }
  );
});
