# Agent Instructions

TREAD Talks: a faith-based talks platform (Next.js App Router + Convex). The site is live: keep production data and deployed Convex functions backward compatible (see `convex/AGENTS.md`). Inside the codebase, rename and remove freely, with no compatibility aliases.

## Commands

- Package manager: **pnpm**
- Before marking a task complete: `pnpm style` and `pnpm typecheck`
- After meaningful TS/JS changes: `pnpm run audit:code` (changed-file audit plus the full fallow pass, gated by the health baseline in `.fallow-baselines/`). Run `pnpm audit:baseline` only after removing existing complexity, never to hide new findings
- Before opening a PR: `pnpm check`, `pnpm typecheck`, `pnpm test`, and `pnpm exec fallow audit --base origin/main`

## Never

- Push to `main`
- Run `pnpm dev`, `pnpm release`, or `convex deploy` unless instructed. Production Convex deploys from the Vercel production build
- Use emojis anywhere (code, commits, descriptions, PR titles)

Test local URLs over `https`. Commits and PR titles use Conventional Commits (the PR title is the squash-merge commit).

## Code

- Name spread leftover props `delegated`.
- Alphabetize object keys, destructured props, and component prop lists unless grouping reads better (imports are sorted by `pnpm style`).
- Function name verbs: `get*` sync and side-effect free; `load*`/`fetch*` async reads (`fetch*` = network); `resolve*` returns a location; `to*` reshapes one thing; `build*` assembles from parts; `format*` is for people to read; `create*` constructs objects/handlers; `normalize*`/`parse*` clean input. Quick test: a person reads it = `format*`; assembled from parts = `build*`; one thing reshaped = `to*`. Framework and Convex registered names stay as is. No aliases for old names.
- Spell out abbreviations except `id`/`url`.
- Reuse or extend an existing function before adding a similar one. When two must coexist, name them by what they return plus a qualifier (`Published`, `ForAdmin`, `By<Key>`).
- JSDoc only when it adds context beyond the name (1-2 lines).
- Presentational components go in `src/features/{domain}/components` even with one caller; `src/app/{route}/_components` is for page composition and anything reading `params`/`searchParams`. Don't split a simple component into a folder.
- Vendor clients live in `src/services/`, never `src/lib/`.

## UI

- Never edit `src/components/ui/primitives/` (COSS vendor files). Wrap them in `src/components/ui/` and import from `@/components/ui`.
- Unused primitives are excluded with `@source not` in `src/assets/styles.css`. Delete a primitive's line when you start using it, or its styles silently won't generate.
- Overlays: Dialog for blocking confirm/alert; Drawer for everything else (it stacks). Never import Sheet in feature or page code.
- Pass `match` on every `FieldError` used with React Hook Form, or RHF messages never render. Outside a field, wrap `FieldError` in `<Field className="contents">`.
- Never show env var names, stack traces, raw `error.message`, or config in UI. Report with `reportUnexpectedError` and show a plain message.
- Stock COSS first. Use theme utilities and tokens from `src/assets/theme.css`; never paste hex, `oklch` or arbitrary values. Email is the exception: hex in `convex/emails/components/styles.ts`, and no React Email `Tailwind` (it emits oklch).
- PDFs and OG images can't read tokens either: hex constants at the top of their file (`study-guide-document.tsx`, `src/lib/og/share-image.tsx`).
- Reuse the shared component instead of copying its classes: `VideoFrame` (never restyled per route), `FeaturedVideoCard`, `SectionHeading`, `MetadataGroup`, `ManageTable`, `ArchiveBackLink`.
- Only video and hero frames are lifted; everything else is flat `background` or `card`. One font, Inter; hierarchy comes from size and weight.
- `AiSurface` is the one dark panel in both themes: it nests the `dark` class so tokens resolve dark. Never paste dark colors.
- One `h1` per page, section titles `h2`, card titles one level below their container. Never skip levels; metadata labels are not headings.
- Admin content is edited on full pages (`EditorShell`), never in an overlay; Add speaker's `FormSheet` is the one exception. Edit sits in the sidebar's Actions, never beside the title.
- No visible breadcrumbs (keep the JSON-LD ones), no Updated column, and only a status dot on mobile manage rows.
- Speaker role is its own muted line, never inline with the name.
- Date fields are stock `Input type="date"` via `DateField`; no calendar popover.
- Theme and account controls live in the mobile menu, not the mobile header.
- Loading skeletons match the page's stable layout so nothing jumps on load.
- When a PR settles a UI rule the code can't show, add it here as one line.

## Next.js rendering and caching

- New pages and layouts stay synchronous: read `params`, `searchParams`, cookies, headers, and auth in small async children, each behind its own `<Suspense>` (e.g. `src/app/speakers/[speakerSlug]/page.tsx`). Some older pages await directly; don't copy them. No per-route `loading.tsx` on listings. Auth via `AdminGate` / `UserGate`, never awaited in a layout.
- Public reads: `'use cache'` + `cacheLife()` + `cacheTag()` in `src/features/*/queries`; auth-dependent reads use `'use cache: private'`. Public listing and detail pages export `ensureStatic = 'shell'`.
- Server actions that write call `updateTag()` (server-only; never from client `useMutation` hooks). `revalidateTag()` only for background/webhook invalidation; `refresh()` only when `updateTag()` can't cover it.

Writing tests: read [docs/agents/testing.md](docs/agents/testing.md) first. `pnpm check` also runs the landmines lint rules, which catch problems with mocks, conditional assertions, and retries.

Checking a page from a cloud session: push, then open the PR's Vercel preview, which has its own Convex backend with sample data. Don't build a stand-in backend. Previews need a sign-in, so get a temporary share link from the Vercel connector (`get_access_to_vercel_url`).

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read `convex/_generated/ai/guidelines.md` first** for important guidelines on how to correctly use Convex APIs and patterns. The file contains rules that override what you may have learned about Convex from training data.

The project's chosen Convex skills are in `.agents/skills/`.

<!-- convex-ai-end -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
