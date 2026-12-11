# Convex Agent Instructions

Loaded when working under `convex/`. Project-wide rules (including Naming and the Convex guidelines file) stay in the root `AGENTS.md`.

## File Structure

- `convex/{domain}.ts` - Public API exports
- `convex/model/{domain}/` - Use only the standard top-level files the domain needs (`schema`, `validators`, `types`, `queries`, `mutations`, `helpers`, `index`, `test.factory`, and matching tests).
- Feature-specific code goes in a subfolder named for the feature, never for the action. Inside it, use a standard file name only when the file really is that kind of file; otherwise name the file for what it does. Never create a folder that holds a single standard-named file.
- `convex/model/auth/` - Authentication helpers
- `convex/lib/` - Shared utilities

## File Naming

Convex only allows alphanumeric characters, underscores, and periods in file/folder names. Kebab-case is not supported and will cause deployment errors.

- Multi-word files/folders: **camelCase** (e.g., `affiliateLinks.ts`, `betterAuth/`, `rotateContent.ts`)
- Single-word files: lowercase (e.g., `filters.ts`, `sort.ts`, `utils.ts`)

## Naming Conventions

Registered query/mutation names stay as framework API names (see Naming in the root `AGENTS.md`). Internal helpers follow Naming.

_Queries:_

- `get*` — Single document or null
- `list*` — Filtered/public array with enrichment
- `listAll*` — Unfiltered array for admin
- `listAll*` is admin-only; registered queries are named for what they return
- `search*` — Search results
- Internal visibility helpers live in `convex/model/{entity}/helpers.ts` as `listPublished*` / `searchPublished*` and are not registered
- `list*`/`get*`/`search*` return data; `*Query` is a file-private unexecuted query builder (e.g. `publishedTalksQuery`); `enrich*`/`filter*`/`normalize*` transform already-fetched data
- Shared exported constants live in `constants.ts`; single-file values stay local

_Mutations:_

- `create*`, `update*`, `publish*`, `unpublish*`, `destroy*` (hard delete)
- `add*To*`, `remove*From*` — Associations
- `favorite*`, `unfavorite*`, `finish*`, `unfinish*` — User actions

## Helper arguments

An internal helper that takes a Convex context and any other value takes that context and one args object, typed inline on the parameter and read from that object. Name the type only when it is exported or shared by more than one helper, and reuse an existing type instead of retyping its fields.

## Changing function arguments

Production builds the frontend against the previously deployed functions (see `scripts/vercel-build.sh`), so a new required argument or a renamed one breaks the production build. Add a new argument as optional first, send it from the frontend in a later deploy, then make it required. For a rename, add the new name as optional alongside the old one, switch the frontend in a later deploy, then remove the old name and make the new one required.
