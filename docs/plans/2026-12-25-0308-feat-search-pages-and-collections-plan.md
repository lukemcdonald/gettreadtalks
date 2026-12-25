---
title: Find Pages and Collections in Cmd+K - Plan
type: feat
date: 2026-12-25
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Find Pages and Collections in Cmd+K - Plan

## Goal Capsule

- **Objective:** A visitor who types a collection name or a site page name into Cmd+K can open it from the results.
- **Means:** Collections join the existing `searchSite` query (KTD1). Pages are matched in the browser from a fixed list (KTD2).
- **Authority:** Linear VOLTA-674, then this plan, then repo conventions (`AGENTS.md`, `convex/_generated/ai/guidelines.md`, `docs/agents/testing.md`).
- **Execution profile:** One pull request from `main`.
- **Stop conditions:** Stop if collections cannot be searched without a schema change.

## Product Contract

### Summary

Cmd+K and `/search` return published collections. Cmd+K also returns site pages in a "Pages" group below the content results.

### Problem Frame

Search covers talks, speakers, topics and clips. Typing "beliefs" or a collection's title does not find that page or collection. The Browse list shown before typing disappears once results load, and it never listed About, Beliefs or Use with AI.

### Requirements

**Collections**

- R1. Cmd+K and `/search` show collections whose title matches the query, linked to the collection page.
- R2. A collection with no published talk never appears.

**Pages**

- R3. Cmd+K shows matching pages in a "Pages" group after every content group, and before "View all results".
- R4. Talks, Speakers, Topics, Collections, Clips, About, Beliefs and Use with AI are searchable by everyone.
- R5. Favorites, Finished and Settings are searchable only when signed in.
- R6. A page matches when every word in the query starts a word in its label or keywords, ignoring case.

**Existing behavior**

- R7. Cmd+K shows "No results" only when neither content nor pages match.
- R8. Search analytics count collection and page matches, and report `collection` or `page` as the selected result type.
- R9. Page matches never cause "View all results" to appear, because `/search` does not list pages.

### Scope Boundaries

- Login, password, admin and connect pages are not searchable.
- `/search` does not list pages.
- The Browse list shown before typing stays as it is.
- The MCP and WebMCP tools are unchanged.
- Considered and not built: a cap on page matches. The list has 11 entries, so a cap would only hide a match. Reconsider if the list grows past about 20.

## Planning Contract

### Key Technical Decisions

- KTD1. **Search collections the way topics are searched.** Add `searchPublishedCollections` beside `searchCollections`. It follows `searchPublishedTopics`: fetch three times the limit, drop collections without published talks, then slice. The `search_title` index already exists, so the schema does not change. The multiplier constant moves to `convex/model/search/helpers.ts` so both helpers share it.
- KTD2. **Match pages in the browser.** The pages are fixed in code, so a database query would add a round trip and a second place to maintain them.
- KTD3. **A page is a `SearchHit` with type `page`.** Grouping, selection tracking and the empty state then work without a parallel path. `page` goes last in `SEARCH_RESULT_TYPES`, which sets the group order.
- KTD4. **Match pages against the debounced query.** Page and content results then settle together, so the existing previous-results state and result count stay correct.
- KTD5. **Build the page list from `NAVIGATION_LINKS`.** Add keywords and the extra pages in the search feature, so a renamed nav link updates both.
- KTD6. **Shorten the field text.** Naming every type no longer fits a phone, so the Cmd+K and `/search` inputs read "Search talks, speakers, topics, and more". Descriptions on `/search` name collections in full.

## Implementation Units

### U1. Return published collections from site search

- **Goal:** `searchSite` returns matching collections.
- **Requirements:** R1, R2
- **Dependencies:** none
- **Files:** `convex/model/collections/helpers.ts`, `convex/model/search/helpers.ts`, `convex/model/search/queries.ts`, `convex/model/topics/helpers.ts`, `convex/model/search/queries.test.ts`
- **Approach:** Add `searchPublishedCollections` per KTD1. Return `_id`, `slug` and `title`, and add the field to the validator and to `emptySiteSearch`.
- **Patterns to follow:** `searchPublishedTopics` and the topic mapping in `searchSite`.
- **Test scenarios:**
  - Two collections match the query, one with a published talk and one with only a draft talk. Only the first is returned.
  - With `limit: 1`, two matching collections without published talks do not crowd out a published one.
- **Verification:** The Convex search tests pass.

### U2. Show collections in Cmd+K and on `/search`

- **Goal:** Collections render as a group after Topics and before Clips, in nav order.
- **Requirements:** R1, R8
- **Dependencies:** U1
- **Files:** `src/features/search/types.ts`, `src/features/search/utils.ts`, `src/features/search/queries/search-site.ts`, `src/services/analytics/events.ts`, `src/app/search/page.tsx`, `src/app/search/_components/search-page-results.tsx`, `src/features/search/components/header-search/search-command.tsx`, `src/features/search/components/header-search/search-command.test.tsx`, `e2e/pages/search-page.ts`, `src/features/search/utils.test.ts`
- **Approach:**
  1. Add the `collection` type, label and mapping, using `buildCollectionPath`.
  2. Add the `collections` cache tag to the cached search query, so collection edits refresh `/search`.
  3. Update the field text and descriptions per KTD6, including the accessible name the tests look up.
- **Test scenarios:**
  - A result with one collection maps to a `/collections/{slug}` hit, and its group sits between Topics and Clips.
- **Verification:** Search unit and component tests pass, and `/search` shows a Collections group for a matching title.

### U3. Show matching pages in Cmd+K

- **Goal:** Typing a page name or keyword lists that page.
- **Requirements:** R3, R4, R5, R6, R7, R8, R9
- **Dependencies:** U2
- **Files:** `src/features/search/pages.ts`, `src/features/search/pages.test.ts`, `src/features/search/types.ts`, `src/features/search/utils.ts`, `src/features/search/utils.test.ts`, `src/features/search/hooks/use-header-search-results.ts`, `src/services/analytics/events.ts`
- **Approach:**
  1. Define the page list per KTD5 with a signed-in marker on the three account pages. Starting keywords: "series" for Collections; "mcp", "claude", "chatgpt" and "cursor" for Use with AI; "saved" for Favorites; "history" and "listened" for Finished; "account", "profile", "email" and "password" for Settings.
  2. Append page hits to the content hits in `useHeaderSearchResults`.
  3. Leave `page` hits out of the "View all results" check.
- **Test scenarios:**
  - "beliefs", "BELIEFS" and "bel" each match Beliefs.
  - "mcp" matches Use with AI.
  - "use ai" matches Use with AI, and "beliefs grace" matches nothing.
  - An empty query matches nothing.
  - "favorites" matches nothing when signed out and Favorites when signed in.
  - Four or more page hits alone do not add "View all results".
  - With content and page hits, the Pages group comes last among results.
  - Selecting a page reports `page` with its position after the content hits.
- **Verification:** In the running app, "beliefs" lists the Beliefs page and selecting it opens `/beliefs`.

## Verification Contract

| Gate | Command |
| --- | --- |
| Lint and format | `pnpm style`, then `pnpm check` |
| Types | `pnpm typecheck` |
| Tests | `pnpm test` |
| Code audit | `pnpm exec fallow audit --base origin/main` |
| Browser | Open Cmd+K at desktop and phone widths, and check "beliefs", a collection title and a query with no match |

## Definition of Done

- Every requirement holds and every gate above passes.
- Any gate that cannot run in the build environment is named in the pull request.
- No abandoned code or unused exports remain in the diff.
