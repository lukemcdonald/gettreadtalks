# Architecture

Code is organized by domain/feature, not technical layer.

## Directories

- `convex/` - schema and backend functions; `convex/model/` holds per-domain helpers (rules in `convex/AGENTS.md`)
- `src/app/` - Next.js App Router pages
- `src/components/` - shared UI
- `src/features/` - business domains (talks, users, clips, speakers, topics, collections)
- `src/lib/` - shared internal helpers (forms, entities); may call `services/`
- `src/services/` - integration boundaries (auth, email, errors, analytics). Vendor clients live here, never in `lib/`
- `src/constants/`, `src/utils/` - shared constants and generic utilities

Folders under `src/` are kebab-case.

## Feature structure

```sh
src/features/{domain}/
├─ actions/    # Server actions (writes)
├─ components/ # Feature components
├─ hooks/      # Client hooks (mutations/forms only)
├─ queries/    # Server queries (reads)
├─ schemas/    # Zod validations
├─ types.ts    # All types
└─ utils.ts    # Shared utils
```

## Where components go

- `src/features/{domain}/components/` - presentational, URL-agnostic components, even with a single caller
- `src/app/{route}/_components/` - page composition and Suspense wrappers that read `params` or `searchParams`
- `src/components/` - used across features

One responsibility per file. A simple component stays `component-name.tsx`. When it grows pieces (subcomponents, hooks, utils, types), colocate them:

```
component-name/
├─ index.ts              # public exports
├─ component-name.tsx    # main component
├─ piece.tsx
└─ utils.ts
```

Do not split a simple component just to match this shape.

## UI primitives

`src/components/ui/primitives/` are COSS vendor files: never edit them. Wrap them in `src/components/ui/` and import from `@/components/ui`, never `@/components/ui/primitives/*`, in feature or page code.

Unused primitives are excluded from Tailwind with `@source not` in `src/assets/styles.css`. Delete a primitive's line there when you start using it, or its styles won't generate.

## Overlays

- Dialog - centered blocking UI (confirm, alert)
- Drawer - the single app-level overlay (nav, mobile filters, nested FormSheet). Right on desktop, bottom on small screens; stacking is supported
- Sheet - COSS primitive only; do not import in feature or page code
