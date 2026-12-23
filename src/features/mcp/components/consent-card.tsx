'use client';

import { useAction, useMutation, useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@/convex/_generated/api';

import { ConsentCardView } from './consent-card-view';

function navigateTo(url: string) {
  window.location.assign(url);
}

function ConsentCardLive({
  requestId: initialRequestId,
}: {
  requestId: string;
}) {
  const [requestId, setRequestId] = useState(initialRequestId);
  const authorize = useAction(api.mcp.authorize);
  const findAuthRequest = useMutation(api.mcp.findAuthRequest);
  const request = useQuery(
    api.mcp.getAuthRequest,
    requestId ? { requestId } : 'skip'
  );

  return (
    <ConsentCardView
      authorize={authorize}
      findAuthRequest={findAuthRequest}
      navigate={navigateTo}
      onRequestIdChange={setRequestId}
      request={request}
      requestId={requestId}
    />
  );
}

export function ConsentCard({ requestId }: { requestId: string }) {
  // Keyed so a new request id in the URL resets the code entry flow.
  return <ConsentCardLive key={requestId} requestId={requestId} />;
}
