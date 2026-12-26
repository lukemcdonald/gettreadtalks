---
title: Remove Uncalled Generation Functions, Duplicates and Restating Comments - Plan
type: refactor
date: 2026-12-26
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Remove Uncalled Generation Functions, Duplicates and Restating Comments - Plan

## Goal Capsule

- **Objective:** Less code to read, with the same behavior for visitors, admins and AI chats.
- **Authority:** Luke's request in the project thread (items 1 to 7 of the simplification audit, in one pull request), then this plan, then `AGENTS.md`, `convex/AGENTS.md` and `docs/agents/testing.md`.
- **Execution profile:** One pull request from `main`, one commit per unit.
- **Stop conditions:** Stop if a removal has a caller, or if a duplicate turns out to behave differently on purpose.

## Product Contract

### Requirements

- R1. The public functions `generateTalkSummary`, `generateStudy`, `suggestTalkDetails` and `updateTalkSummary` are gone, with the code only they used. Automatic drafting, Generate and Cancel work as before.
- R2. Each behavior the removed functions' tests covered, and that still ships, keeps a test.
- R3. Duplicate helpers, hooks, actions and tests named in audit items 3 to 7 have one copy.
- R4. Comments that only repeat the code are gone. Comments holding a rule, a reason, a vendor quirk or a tool directive stay.
- R5. No visible change, except that saving a study refreshes all content caches, as every other admin save does since PR 487.

### Scope Boundaries

- No schema change, data migration or rename of a function the site calls.
- Audit items 8 to 16 and bugs F and G are not included.

## Planning Contract

### Key Technical Decisions

- KTD1. Removing the four public functions is safe for the live site. PR 453 removed their last callers, and the deployed frontend is newer than that. Someone running them by hand from the Convex dashboard would lose them.
- KTD2. `loadTalkDraftSource` loses its `asAdmin` argument, because only system callers remain. A run in progress at the moment of deploy could stop early. Generate starts it again, after Cancel if the transcript still shows as fetching.
- KTD3. Tests for detail suggestions drive `draftTalkFromTranscript`, the path that ships, with the summary and study already filled so only the details step calls the AI service.
- KTD4. The summary and study steps return one shared failure shape. Their separate codes and validators only served the removed actions.

### Implementation Units

- **U1. Remove the uncalled functions** (R1, R2): `convex/talks.ts`, `convex/talkFeatures.ts`, `convex/model/talks/{summaryGenerate,detailsSuggest,transcriptFetch,mutations,autoDraft}.ts`, `convex/model/talkFeatures/study/generate.ts`. Tests: move live cases, delete the rest. Covers audit item 7.
- **U2. Reuse Convex helpers** (R3): talk topics in `convex/preview.ts`, speaker enrichment for clips, talk lookup by slug, the public-clip check, user talk lookups, small swaps.
- **U3. Share the admin action flow** (R3): the delete, featured and study actions use `runAdminFormAction`; `useDestroyTalk` and `useDestroyClip` go.
- **U4. Merge redundant tests** (R3): audit item 3. Every assertion moves to the test that stays.
- **U5. Delete restating comments** (R4): `src` and `convex`, outside vendor files, generated files and tests' setup notes.

### Verification

- `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm run audit:code` and `pnpm exec fallow audit --base origin/main` pass.
- U5 changes only comments: the compiled output of each file it touches is identical before and after.

## Definition of Done

- No reference to a removed function remains outside `docs/plans`.
- The pull request names the deploy effects in KTD1 and KTD2.
