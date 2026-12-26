---
title: Fix Admin Edits, Stale Pages, Transcripts, Paging and get_clip - Plan
type: fix
date: 2026-12-26
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Fix Admin Edits, Stale Pages, Transcripts, Paging and get_clip - Plan

## Goal Capsule

- **Objective:** Admin edits save what the form shows and appear across the site right away, a talk never gets another video's transcript, Previous goes back one page, and AI chat can open every clip it lists.
- **Authority:** Luke's request in the project thread (bugs A to E of the simplification audit), then this plan, then repo conventions (`AGENTS.md`, `convex/AGENTS.md`, `docs/agents/testing.md`).
- **Execution profile:** One pull request from `main`. The audit's cleanups ship separately afterwards.
- **Stop conditions:** Stop if a fix needs a data migration or a change to the transcripts service.

## Product Contract

### Summary

Fix five bugs found while auditing the code. They are independent, small and mostly in the admin area.

### Problem Frame

- **A.** The edit actions turn blank fields into `undefined`. Convex drops undefined arguments, so the old value stays while the form says it saved.
- **B.** Each admin action hand-lists the cache tags it refreshes, and most lists miss pages that show the edited item. Those pages can show old names or links for hours.
- **C.** Changing a talk's media URL clears failed and canceled transcript fetches but not a running one. The running fetch saves the old video's transcript, or, if canceled, its job is resumed for the new video.
- **D.** The paging buttons remember one earlier page, so the second Previous jumps to page 1.
- **E.** `get_clip` refuses a published clip with no parent talk, although `list_clips` and the site show it.

### Requirements

- R1. Clearing an optional field on a speaker (description, ministry, role, website), collection (description, URL), clip (description, speaker, talk) or talk (collection, collection order) removes the saved value.
- R2. A mutation call that leaves a field out still keeps its saved value, and clearing a speaker's slug still keeps the old one. A blank collection slug is still rebuilt from the title, as today.
- R3. Creating, editing, deleting, publishing or featuring a talk, clip, speaker, topic or collection refreshes every public content list and the admin form options.
- R4. After a talk's media URL changes, a transcript fetched for the old URL is never saved to it, and an old transcript job is never resumed for it.
- R5. Changing the media URL during a transcript fetch stops that generation run, the same way Stop does. The admin can start a new one for the new URL.
- R6. Previous always returns to the page before the current one, at any depth, and lands on page 1 without paging parameters.
- R7. `get_clip` returns a published clip without a parent talk, with `talk: null`. It still refuses a clip whose parent talk is unpublished.

### Scope Boundaries

- A transcript already saved for the old video stays until it is fetched again, as today. So do drafts already being written from it.
- Two admins editing the same speaker, collection or clip: the last save wins, now for blank fields as well as filled ones.
- Considered and not built: starting a new run automatically when the URL changes. It could spend credits nobody asked for. Reconsider if admins often forget to start it.
- Considered and not built: capping the remembered pages. Each page adds one cursor to the address, and lists here are tens of pages at most. Reconsider if a list grows past that.

#### Deferred to Follow-Up Work

- Moving the hand-written delete and feature actions onto `runAdminFormAction` (audit item 5), and the other audit cleanups.
- The Fetch transcript button starting a new job when a canceled one could be resumed.

## Planning Contract

### Key Technical Decisions

- KTD1. **`null` clears a field.** Talks already use this for speaker and format. The four update mutations accept `null` for the clearable fields, and one shared helper in `convex/lib/utils.ts` turns `null` into the `undefined` that `ctx.db.patch` removes. The argument change only widens what is accepted, so the page being replaced during a deploy keeps working.
- KTD2. **One content refresh for every admin content write.** `runAdminFormAction` loses its `tags` parameter and always refreshes all content tags plus `form-options`. The hand-written content actions call the same exported function. Admin writes are rare, so refreshing more than strictly needed costs little, and no action can pick a wrong list again. The study action keeps its single tag, because no other page shows a study.
- KTD3. **Drop the old fetch instead of recording its URL.** Deleting every unfinished or failed fetch row on a URL change makes a late answer find no row to complete, and leaves no job to resume. This needs no schema change. `saveTalkTranscriptFetchJob` must accept that the row may be gone. The part of `cancelTalkGeneration` that stops a run becomes a shared helper.
- KTD4. **Keep earlier cursors as repeated `prevCursor` parameters.** Next appends the current cursor and Previous takes the last one. Analytics already ignores that parameter, and links stay shareable. With no current cursor there is no history, so leftovers after a filter change are dropped, as today.

## Implementation Units

### U1. Clear optional fields on edit

- **Goal:** Blank fields are removed when an admin saves.
- **Requirements:** R1, R2
- **Files:** `convex/lib/utils.ts`, `convex/model/speakers/mutations.ts`, `convex/model/collections/mutations.ts`, `convex/model/clips/mutations.ts`, `convex/model/talks/mutations.ts`, `src/features/talks/actions/update-talk.ts`, `src/features/speakers/actions/update-speaker.ts`, `src/features/collections/actions/update-collection.ts`, `src/features/clips/actions/update-clip.ts`; tests in `convex/model/speakers/mutations.test.ts`, `convex/model/collections/mutations.test.ts`, `convex/model/clips/mutations.test.ts`, `convex/model/talks/mutations.test.ts`
- **Approach:** Follow KTD1. Each action sends `null` for its blank clearable fields and keeps dropping other blanks, including the slug. The tests prove the server half. The action half is a direct mapping checked by types.
- **Execution note:** Write the failing tests first.
- **Test scenarios:**
  - A speaker with description, ministry, role and website loses all four when each is `null`, and keeps its name and slug.
  - A collection loses its description and URL when each is `null`.
  - A clip loses its description, speaker and talk when each is `null`.
  - A talk loses its collection and collection order when each is `null`.
  - An update that leaves those fields out keeps them.
- **Verification:** The new tests fail on `main` and pass here.

### U2. Refresh all content after an admin write

- **Goal:** No page keeps an old name or link after an edit.
- **Requirements:** R3
- **Files:** `src/lib/forms/run-admin-form-action.ts`, and every action in `src/features/{clips,collections,speakers,talks,topics}/actions/` except `update-talk-study.ts`
- **Approach:** Follow KTD2.
- **Test expectation:** none. Server actions need a real Next.js request and a Convex sign-in, and the repo does not fake modules. Removing the parameter means a wrong list cannot be written.
- **Verification:** A search finds no content action with its own tag list, other than the study action.

### U3. Drop transcript work for the old video

- **Goal:** A new media URL starts clean.
- **Requirements:** R4, R5
- **Files:** `convex/model/talks/mutations.ts`, `convex/model/talks/transcriptFetch.ts`, `convex/model/talks/autoDraft.test.ts`
- **Approach:** Follow KTD3. Stop the run only when a fetch is pending. Successful fetch rows stay.
- **Execution note:** Write the failing tests first.
- **Test scenarios:**
  - A job is processing, the URL changes, and the job then finishes: no transcript and no drafts are saved.
  - A job is processing, the URL changes, and generation starts again: the request carries the new URL and no job ID.
  - The URL changes while the first request is still in flight and it answers "processing": nothing throws and nothing is saved.
  - The existing cancel-then-resume test for an unchanged URL still passes.
- **Verification:** The new tests fail on `main` and pass here.

### U4. Remember every earlier page

- **Goal:** Previous goes back one page at a time.
- **Requirements:** R6
- **Files:** `src/components/pagination.tsx`, `src/components/pagination.test.tsx`, `src/hooks/use-active-filter-count.ts`, `src/hooks/use-active-filter-count.test.tsx`
- **Approach:** Follow KTD4. The mobile filter badge must not count remembered pages.
- **Test scenarios:**
  - From page 4, Previous goes to page 3 with page 2 still remembered.
  - From page 3, Previous goes to page 2, and from page 2 to the plain address.
  - Next from page 3 remembers pages 2 and 3, and keeps other filters.
  - Next from page 1 with leftover history starts a new history.
  - The filter count ignores remembered pages.
- **Verification:** The new tests fail on `main` and pass here.

### U5. Return clips that have no parent talk

- **Goal:** `get_clip` answers for every clip `list_clips` returns.
- **Requirements:** R7
- **Files:** `src/features/mcp/tools.ts`, `src/features/mcp/tools.test.ts`
- **Approach:** Refuse only a missing clip or a parent talk that exists and is unpublished.
- **Test scenarios:**
  - A clip with no parent talk is returned with `talk: null` and its own link.
  - The existing missing-clip and unpublished-parent tests still pass.
- **Verification:** The new test fails on `main` and passes here.

## Verification Contract

| Gate            | Command                                     |
| --------------- | ------------------------------------------- |
| Lint and format | `pnpm style`, then `pnpm check`             |
| Types           | `pnpm typecheck`                            |
| Tests           | `pnpm test`                                 |
| Code audit      | `pnpm exec fallow audit --base origin/main` |

## Definition of Done

- Every requirement holds and every gate above passes.
- Any check that cannot run in the build environment is named in the pull request.
- No abandoned code or unused exports remain in the diff.
