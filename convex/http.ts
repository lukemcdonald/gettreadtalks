import { httpRouter } from 'convex/server';

import { authComponent, createAuth } from './auth';

const http = httpRouter();

/**
 * Register the Better Auth routes with Convex HTTP router.
 *
 * @param http - The HTTP router.
 * @param createAuth - The function to create the Better Auth instance.
 */
authComponent.registerRoutes(http, createAuth);

export default http;
