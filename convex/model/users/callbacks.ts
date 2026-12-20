import { v } from 'convex/values';

import { components, internal } from '../../_generated/api';
import { internalMutation } from '../../_generated/server';
import { formatErrorMessage } from '../../lib/utils';

const vEmailPasswordMethod = v.object({
  name: v.literal('emailPassword'),
  profile: v.object({}),
});

/**
 * Create the app-owned user record for a new Convex Auth account. Email
 * lives in the auth email component, so the record starts with only a role.
 */
export const createUser = internalMutation({
  args: { method: vEmailPasswordMethod },
  handler: async (ctx) => await ctx.db.insert('users', { role: 'user' }),
  returns: v.id('users'),
});

/**
 * Send the welcome email on the first sign-in. Sign-up has no session or
 * verified email yet, so this is the first point where both exist.
 */
export const onSignIn = internalMutation({
  args: { method: vEmailPasswordMethod, userId: v.id('users') },
  handler: async (ctx, args) => {
    const user = await ctx.db.get('users', args.userId);

    if (!user || user.welcomedAt !== undefined) {
      return null;
    }

    await ctx.db.patch('users', args.userId, { welcomedAt: Date.now() });

    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId: args.userId }
    );

    if (!email) {
      return null;
    }

    // Queue the send so a failure cannot roll back the sign-in.
    try {
      await ctx.scheduler.runAfter(0, internal.emails.sendWelcomeEmail, {
        email,
        name: user.name ?? email.split('@')[0] ?? email,
        userId: args.userId,
      });
    } catch (error) {
      console.error(
        'Failed to schedule welcome email:',
        formatErrorMessage(error)
      );
    }

    return null;
  },
  returns: v.null(),
});
