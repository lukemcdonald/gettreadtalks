import authEmail from '@convex-dev/auth/components/email/convex.config.js';
import authPassword from '@convex-dev/auth/components/password/convex.config.js';
import auth from '@convex-dev/auth/convex.config.js';
import rateLimiter from '@convex-dev/rate-limiter/convex.config';
import resend from '@convex-dev/resend/convex.config';
import { defineApp } from 'convex/server';
import { v } from 'convex/values';

import betterAuth from './betterAuth/convex.config';

const app = defineApp({
  env: {
    RESEND_API_KEY: v.optional(v.string()),
    SENDER_EMAIL: v.optional(v.string()),
    SITE_URL: v.optional(v.string()),
  },
});

app.use(auth);
app.use(authEmail);
app.use(authPassword);
app.use(betterAuth);
app.use(rateLimiter);
app.use(resend);

export default app;
