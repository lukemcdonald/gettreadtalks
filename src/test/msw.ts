import { setupServer } from 'msw/node';

export const server = setupServer();

/** Requests no test planned a reply for. `network.setup.ts` fails the test that made any. */
export const unhandledRequests: string[] = [];
