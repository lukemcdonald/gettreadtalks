---
title: Footer Affiliate Links - Plan
type: feat
date: 2026-12-25
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Footer Affiliate Links - Plan

## Goal Capsule

- **Objective:** A visitor on any page can see one of Luke's affiliate picks, knows it is an affiliate link, and can open it.
- **Means:** A cover image in the footer that changes daily, read from the existing `affiliateLinks` table (KTD1, KTD2).
- **Authority:** This plan, then `AGENTS.md`, then Linear VOLTA-565.
- **Execution profile:** Two pull requests, because the footer cannot merge until its query is live in production (KTD3).
- **Stop conditions:** Stop before any production data load that Luke has not approved.
- **Who finishes:** The executor opens both pull requests. Luke merges them and runs or approves the production data load.

---

## Product Contract

### Summary

The footer gains an "Affiliate" column beside Resources. It shows one cover image and title, linked to the store, with a short disclosure that is always visible. The pick changes once a day.

### Problem Frame

The old Gatsby site showed a random affiliate product in its footer to help support the site. The current site kept the `affiliateLinks` table and the cover images, but nothing reads them, so visitors never see the links.

### Requirements

- R1. The footer shows one affiliate item (cover image and title) from the links Luke chooses, and the item changes daily.
- R2. The cover and title open the affiliate's own URL, unchanged, including its affiliate ID.
- R3. A disclosure that the site may earn a commission is visible beside the item without a click.
- R4. The link is marked `sponsored` for search engines.
- R5. When no links are available to show, the footer looks as it does today, with no empty column.

### Scope Boundaries

- No admin forms (VOLTA-272) and no affiliate archive page (VOLTA-42).
- No click tracking. Apple reports clicks and sales by affiliate ID. Reconsider if Luke wants counts in Segment.
- No automatic check for dead store links. There are at most eight, and Luke confirms them before the data load.

### Open Questions

- Which links to show (blocks the production data load only, not the code): the five with an affiliate ID, all eight, or a new list. The code shows whatever is marked `featured` (KTD1), so any answer changes data and not code.
- Is Apple affiliate ID `1001lNvS` still active, and do the two album links still earn? Only Luke can see the account.

### Sources

- Old behavior: `src/components/footer/footer.tsx` and `src/hooks/affiliate-links.ts` in `lukemcdonald/gettreadtalks.com-gatsby`.
- Airtable export from November 2025: `convex/migration/data/affiliate-links.json` at commit `f1e5e902^`. It has eight links, all Apple. The five marked `featured` are the five that carry the affiliate ID.
- Apple's commission page lists 7% on movies and books. For music it lists only Apple Music memberships: https://performance-partners.apple.com/commissions-payments

---

## Planning Contract

### Key Technical Decisions

- KTD1. **`featured` decides what the footer shows.** The table already has the field and a `by_featured` index, and the Airtable export already sets it on the five earning links. No schema change is needed.
- KTD2. **Reuse `rotateCachedContent` with the daily period.** The clip and speaker pages already use it, and it gives every visitor the same pick for the day. The old random pick would need a request-time render.
- KTD3. **Ship the query before the footer.** `scripts/vercel-build.sh` builds the production site against the Convex functions already deployed. The footer is in the root layout, so a missing query would fail every prerendered page.
- KTD4. **Load the data with `convex import`, not a mutation.** It is a one-time load of at most eight rows, and a migration function would be dead code after one run.
- KTD5. **The footer's rotated item sits behind its own `Suspense`.** `rotateCachedContent` expires at midnight UTC, so near that time its lifetime is too short to prerender.

### High-Level Technical Design

```mermaid
flowchart LR
  A[Airtable export] -->|convex import| B[(affiliateLinks)]
  B -->|featured rows| C[listFeaturedAffiliateLinks]
  C -->|cached for hours| D[loadFeaturedAffiliateLinks]
  D -->|daily pick| E[Footer affiliate column]
```

### Assumptions

- One item at a time and an always-visible disclosure are the proposed defaults. Luke has seen them and has not yet confirmed them.
- The production table may already hold rows from the November 2025 migration. Its image paths came from the title slug, so `the-case-for-christ.jpg` and `the-holiness-of-god.jpg` would point at files that do not exist. The files are `case-for-christ.jpg` and `holiness-of-god.jpg`.

### Risks

- The store links use Apple's older `geo.itunes.apple.com` addresses, and Apple's linking guide no longer mentions them. Luke opens each one before the data load.

---

## Implementation Units

### PR1: Affiliate link query

Waits on: nothing.

### U1. Query and preview data

- **Goal:** Make the featured affiliate links readable, and give previews something to show.
- **Requirements:** R1, R5 (KTD1)
- **Dependencies:** None
- **Files:** `convex/affiliateLinks.ts`, `convex/model/affiliateLinks/index.ts`, `convex/model/affiliateLinks/queries.ts`, `convex/model/affiliateLinks/queries.test.ts`, `convex/model/affiliateLinks/test.factory.ts`, `convex/preview.ts`, `convex/previewFixtures.ts`, `convex/preview.test.ts`, `convex/_generated/api.d.ts`
- **Approach:** Add one public query, `listFeaturedAffiliateLinks`, that takes no arguments and reads the `by_featured` index with a small limit. Seed two placeholder links in the preview seed with `example.com` URLs and existing cover images.
- **Patterns to follow:** `convex/topics.ts`, `convex/model/topics/`, and the `upsertTopic` seed in `convex/preview.ts`
- **Test scenarios:**
  - With one featured link, one with `featured: false`, and one with `featured` unset, the query returns only the featured one.
  - Running the preview seed twice leaves the same number of affiliate links as running it once.
- **Verification:** The preview deployment's `affiliateLinks` table holds the two placeholder links.

### PR2: Footer column

Waits on: PR1 deployed to production before this merges (KTD3). Until then it is stacked on PR1's branch, so its preview has the query.

This is a separate pull request because it cannot merge until PR1 is deployed.

### U2. Footer affiliate column

- **Goal:** Show the daily pick in the footer.
- **Requirements:** R1, R2, R3, R4, R5 (KTD2, KTD5)
- **Dependencies:** U1
- **Files:** `src/features/affiliate-links/queries/load-featured-affiliate-links.ts`, `src/components/site-footer/footer-affiliate.tsx`, `src/components/site-footer/footer-nav.tsx`
- **Approach:**
  1. The loader follows the public read pattern: `'use cache'`, `cacheLife('hours')` and a `cacheTag`.
  2. The list loads first. When it is empty, the column renders nothing. Otherwise the daily pick loads inside `Suspense`, with a placeholder the size of the finished column.
  3. The shared `src/components/error-boundary.tsx` wraps the column with an empty fallback. The footer is in the root layout, so without this a failed read would replace the whole page with an error.
  4. The cover sits in a fixed-size box, because movie and book covers are tall and album covers are square.
  5. The column title matches the other footer columns but is not a `nav`. The link opens in a new tab, and its `rel` keeps `noopener noreferrer`, because `getRel` replaces the default when `rel` is passed.
- **Patterns to follow:** `src/components/site-footer/copyright.tsx`, `src/features/clips/components/clips-list.tsx`
- **Test scenarios:** Test expectation: none -- markup over an already tested rotation helper, and `docs/agents/testing.md` rules out markup tests.
- **Verification:** On the preview at 390 and 1280 pixels, in light and dark, the column shows a cover, title and disclosure, and the link carries `rel="sponsored noopener noreferrer"`. The footer does not shift as the item loads.

---

## Operational Notes

Production data load, after PR1 deploys and before PR2 merges. It needs Luke's approval and production Convex access, which the executor does not have.

1. Look at the current production `affiliateLinks` rows.
2. Open each chosen store link and confirm it works.
3. Import the prepared file into that one table, replacing its rows. Nothing else reads the table.

The import file maps Airtable's `link` to `url`, lowercases `type`, sets `featured` from Luke's choice, and uses the real cover file names. It is delivered through the project files, not committed.

---

## Verification Contract

- `pnpm style`, `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm run audit:code`, `pnpm exec fallow audit --base origin/main`
- Browser check of the footer on the PR2 preview, as listed in U2.

## Definition of Done

- R1 to R5 hold on production, with the links Luke chose.
- Both pull requests are merged, and no migration code or abandoned attempts remain in the diff.
