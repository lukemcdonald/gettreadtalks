# Agent Instructions

TREAD Talks: a faith-based talks platform (Next.js App Router + Convex) with public talks, clips, speakers, and topics, and an admin area for content, transcripts, and summaries. Greenfield project, no users, no back-compat concerns.

## Commands

- Package manager: **pnpm**
- Before marking a task complete: `pnpm style` and `pnpm typecheck`
- After meaningful TS/JS changes: `pnpm run audit:code`
- Before opening a PR: `pnpm check`, `pnpm typecheck`, `pnpm test`, and `pnpm exec fallow audit --base origin/main`

## Never

- Push to `main`
- Run `pnpm dev`, `pnpm release`, or `convex deploy` unless instructed. Production Convex deploys from the Vercel production build
- Use emojis anywhere (code, commits, descriptions, PR titles)

Test local URLs over `https`. Commit messages and PR titles use Conventional Commits (the PR title is the squash-merge commit).

## Read when relevant

- [Architecture](docs/agents/architecture.md): directories, feature layout, where components go, UI primitives, overlays
- [Code style](docs/agents/code-style.md): naming verbs, ordering, comments, React rules
- [Rendering, data, and caching](docs/agents/data-and-caching.md): Suspense, cache directives, invalidation, error display
- [Forms](docs/agents/forms.md): server actions, React Hook Form, `FieldError`
- [Testing](docs/agents/testing.md): which layer, what not to test, analytics tests
- `convex/AGENTS.md`: Convex file layout and naming (loads under `convex/`)
- `DESIGN.md`: visual language and UI component rules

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
