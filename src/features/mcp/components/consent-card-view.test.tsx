import type { ComponentProps } from 'react';

import { render, screen } from '@/test';

import { ConsentCardView } from './consent-card-view';

type ConsentCardProps = ComponentProps<typeof ConsentCardView>;
type AuthRequest = NonNullable<ConsentCardProps['request']>;

const redirectRequest: AuthRequest = {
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
} as AuthRequest;

const deviceRequest = {
  ...redirectRequest,
  kind: 'device',
  redirectUri: undefined,
  userCode: 'ABCD-EFGH',
} as AuthRequest;

function buildAnswer<TArgs, TResult>(result: TResult) {
  const calls = vi.fn<(args: TArgs) => void>();

  function respond(args: TArgs) {
    calls(args);

    return Promise.resolve(result);
  }

  return { calls, respond };
}

function buildProps(props: Partial<ConsentCardProps> = {}): ConsentCardProps {
  return {
    authorize: vi.fn(),
    findAuthRequest: vi.fn(),
    navigate: vi.fn(),
    onRequestIdChange: vi.fn(),
    request: redirectRequest,
    requestId: 'request-1',
    ...props,
  };
}

function renderCard(props: Partial<ConsentCardProps> = {}) {
  const cardProps = buildProps(props);

  return { ...render(<ConsentCardView {...cardProps} />), props: cardProps };
}

describe('ConsentCardView', () => {
  it('shows a loading card while the request is still loading', () => {
    renderCard({ request: undefined });

    expect(screen.getByTestId('consent-loading')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Allow' })
    ).not.toBeInTheDocument();
  });

  it('lists the requested scopes and labels the client name as unverified', () => {
    renderCard();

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
    renderCard({
      request: { ...redirectRequest, redirectUri: 'evilapp://claude.ai/cb' },
    });

    expect(screen.queryByText('claude.ai')).not.toBeInTheDocument();
    expect(screen.getByText(/evilapp:/u)).toBeVisible();
  });

  it('approves and then goes to the returned redirect', async () => {
    const redirectUrl = 'https://claude.ai/api/mcp/auth_callback?code=abc';
    const authorize = buildAnswer({ redirectUrl });
    const navigate = vi.fn();
    const { click } = renderCard({ authorize: authorize.respond, navigate });

    await click(screen.getByRole('button', { name: 'Allow' }));

    expect(authorize.calls).toHaveBeenCalledWith({
      approve: true,
      requestId: 'request-1',
    });
    expect(navigate).toHaveBeenCalledWith(redirectUrl);
    // The browser is leaving, so the decision cannot be made twice.
    for (const button of screen.getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });

  it('denies and follows the returned redirect', async () => {
    const redirectUrl =
      'https://claude.ai/api/mcp/auth_callback?error=access_denied';
    const authorize = buildAnswer({ redirectUrl });
    const navigate = vi.fn();
    const { click } = renderCard({ authorize: authorize.respond, navigate });

    await click(screen.getByRole('button', { name: 'Deny' }));

    expect(authorize.calls).toHaveBeenCalledWith({
      approve: false,
      requestId: 'request-1',
    });
    expect(navigate).toHaveBeenCalledWith(redirectUrl);
  });

  it('says it is done after opening an app, because this page stays open', async () => {
    const redirectUrl = 'cursor://anysphere.cursor/callback?code=abc';
    const navigate = vi.fn();
    const { click } = renderCard({
      authorize: buildAnswer({ redirectUrl }).respond,
      navigate,
    });

    await click(screen.getByRole('button', { name: 'Allow' }));

    expect(await screen.findByTestId('consent-done')).toBeVisible();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(redirectUrl);
  });

  it('keeps a device request from being approved until the code is confirmed', async () => {
    const authorize = buildAnswer({ redirectUrl: null });
    const navigate = vi.fn();
    const { click } = renderCard({
      authorize: authorize.respond,
      navigate,
      request: deviceRequest,
    });
    const allow = screen.getByRole('button', { name: 'Allow' });

    expect(screen.getByText('ABCD-EFGH')).toBeVisible();
    expect(allow).toBeDisabled();

    await click(screen.getByRole('checkbox'));
    await click(allow);

    expect(authorize.calls).toHaveBeenCalledWith({
      approve: true,
      requestId: 'request-1',
      userCode: 'ABCD-EFGH',
    });
    expect(await screen.findByTestId('consent-done')).toBeVisible();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('keeps the done message after the live request stops being pending', async () => {
    const pending = Promise.withResolvers<{ redirectUrl: null }>();
    const props = buildProps({
      authorize: () => pending.promise,
      request: deviceRequest,
    });
    const { click, rerender } = render(<ConsentCardView {...props} />);

    await click(screen.getByRole('checkbox'));
    await click(screen.getByRole('button', { name: 'Allow' }));
    rerender(
      <ConsentCardView
        {...props}
        request={{ ...deviceRequest, status: 'approved' }}
      />
    );

    expect(screen.queryByTestId('consent-invalid')).not.toBeInTheDocument();
    pending.resolve({ redirectUrl: null });
    expect(await screen.findByTestId('consent-done')).toBeVisible();
  });

  it('finds a device request by the code when the page has no request id', async () => {
    const findAuthRequest = buildAnswer('request-2');
    const onRequestIdChange = vi.fn();
    const { click, type } = renderCard({
      findAuthRequest: findAuthRequest.respond,
      onRequestIdChange,
      request: undefined,
      requestId: '',
    });

    await type(screen.getByRole('textbox', { name: 'Code' }), ' abcd-efgh ');
    await click(screen.getByRole('button', { name: 'Continue' }));

    expect(findAuthRequest.calls).toHaveBeenCalledWith({
      userCode: 'ABCD-EFGH',
    });
    expect(onRequestIdChange).toHaveBeenCalledWith('request-2');
  });

  it('says so when no request matches the code', async () => {
    const onRequestIdChange = vi.fn();
    const { click, type } = renderCard({
      findAuthRequest: () => Promise.resolve(null),
      onRequestIdChange,
      request: undefined,
      requestId: '',
    });

    await type(screen.getByRole('textbox', { name: 'Code' }), 'WXYZ-1234');
    await click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByTestId('consent-code-entry')).toBeVisible();
    expect(onRequestIdChange).not.toHaveBeenCalled();
  });

  it('shows the new request when the request id changes', async () => {
    const props = buildProps({
      authorize: buildAnswer({ redirectUrl: null }).respond,
    });
    const { click, rerender } = render(<ConsentCardView {...props} />);

    await click(screen.getByRole('button', { name: 'Allow' }));

    expect(await screen.findByTestId('consent-done')).toBeVisible();

    rerender(
      <ConsentCardView
        {...props}
        request={{ ...redirectRequest, clientName: 'Other agent' }}
        requestId="request-2"
      />
    );

    expect(screen.queryByTestId('consent-done')).not.toBeInTheDocument();
    expect(screen.getByTestId('consent-client-name')).toHaveTextContent(
      /Other agent/u
    );
  });

  it.each([
    ['unknown or expired', null],
    ['already used', { ...redirectRequest, status: 'approved' }],
  ] as const)(
    'shows a plain message and no Allow button for an %s request',
    (_label, request) => {
      renderCard({ request: request as AuthRequest | null });

      expect(screen.getByTestId('consent-invalid')).toBeVisible();
      expect(
        screen.queryByRole('button', { name: 'Allow' })
      ).not.toBeInTheDocument();
    }
  );
});
