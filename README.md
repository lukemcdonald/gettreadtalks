# TREAD Talks

Faith-based talks platform at [gettreadtalks.com](https://www.gettreadtalks.com). Next.js app with a Convex backend.

[Site documentation](https://www.cubic.dev/wikis/lukemcdonald/gettreadtalks?page=ui-components)

## Stack

- **App:** [Next.js](https://nextjs.org/docs), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/docs)
- **UI:** [Coss UI](https://coss.com/ui) ([Base UI](https://base-ui.com/))
- **Backend:** [Convex](https://docs.convex.dev/)
- **Transcripts:** [transcripts.lukemcdonald.com](https://transcripts.lukemcdonald.com)
- **Auth:** [Convex Auth](https://labs.convex.dev/auth) (email and password)
- **Forms:** [React Hook Form](https://react-hook-form.com/) + [Zod](https://zod.dev/)
- **Email:** [Resend](https://resend.com/docs) + [React Email](https://react.email/)
- **Analytics:** [Vercel Analytics](https://vercel.com/docs/analytics) + [Segment](https://segment.com/docs/connections/sources/catalog/libraries/website/javascript/)
- **Errors:** [Sentry](https://docs.sentry.io/)
- **Lint/format:** [Oxlint](https://oxc.rs/docs/guide/usage/linter) + [Oxfmt](https://oxc.rs/docs/guide/usage/formatter) ([Ultracite](https://www.ultracite.ai/docs/provider/oxlint))
- **Deploy:** [Vercel](https://vercel.com/docs)

## Setup

You need Node.js (version in `.nvmrc`) and pnpm (version in `package.json`).

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the values. Convex functions don't read that file, so also run `npx convex env set NAME value` for the ones marked "Convex env".

3. Start Next.js and Convex, then open `https://localhost:3000`:

   ```bash
   pnpm dev
   ```

## Deploy

Vercel deploys the site and the Convex functions together. [`scripts/vercel-build.sh`](scripts/vercel-build.sh) explains how, and which keys it needs.
