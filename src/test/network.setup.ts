import { afterAll, afterEach, beforeAll, expect } from 'vitest';

import { server, unhandledRequests } from './msw';

// `onUnhandledFrame: 'error'` only rejects the request, which app code may
// catch, so record every unhandled request and fail the test that made it.
server.events.on('request:unhandled', ({ request }) => {
  unhandledRequests.push(`${request.method} ${request.url}`);
});

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  expect(unhandledRequests.splice(0), 'requests with no MSW handler').toEqual(
    []
  );
});

afterAll(() => {
  server.close();
});
