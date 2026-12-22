import type { AuthConfig } from 'convex/server';

import { convexAuthProvider } from '@convex-dev/auth/server';

const authConfig = {
  providers: [convexAuthProvider()],
} satisfies AuthConfig;

export default authConfig;
