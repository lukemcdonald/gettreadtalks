---
title: Follow Up On Draft Talks From An AI Chat - Plan
type: feat
date: 2026-12-24
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Follow Up On Draft Talks From An AI Chat - Plan

## Goal Capsule

- **Objective:** After creating a talk from an AI chat, an admin can ask whether it is ready, see the suggested details, and save the ones they approve without leaving the chat.
- **Means:** Two new admin tools on the existing connector, `get_draft_talk` and `update_draft_talk` (KTD1).
- **Authority:** Linear VOLTA-670, then this plan, then repo conventions (`AGENTS.md`, `convex/AGENTS.md`).
- **Execution profile:** One pull request from `main`.
- **Stop conditions:** Stop if a non-admin could read or change a draft, or if a check could start work or spend credits.

---

## Product Contract

### Summary

`create_talk` returns a talk ID. `get_draft_talk` reports progress, saved details and suggestions. `update_draft_talk` saves approved details to a draft.

### Problem Frame

`create_talk` returns a draft with blank details and an edit link. The site then drafts a transcript, summary, study and suggestions in the background, but the chat cannot see when that ends, whether it failed, or what it suggested. The admin has to open the site.

### Requirements

**Refer back**

- R1. `create_talk` returns a `talkId`. Both new tools accept that ID or the edit link, so a later chat can continue from either.

**Check progress**

- R2. `get_draft_talk` reports one overall state: `working`, `finished`, `failed`, `needs_admin` or `stopped` (nothing is running and some steps never ran, such as after a cancel).
- R3. It also reports each step (transcript, summary, study, details) with a plain reason when one failed. A failed step does not hide the results of the others.
- R4. Work that died without reporting is not called `working` forever.
- R5. Checking writes nothing, schedules nothing and spends no credits.

**Read**

- R6. Saved values are under `talk` and suggestions are under `suggestions`, which is null until they are ready.

**Save**

- R7. `update_draft_talk` saves any of title, speaker, scripture, format and topics. Fields left out are unchanged.
- R8. A field that already has a different value is refused unless the call names that field in `replace`. A refused call saves nothing and lists the current values.
- R9. An unknown speaker or topic saves nothing and returns the available choices.
- R10. A published talk is never changed, and neither tool can publish.

**Access**

- R11. Both tools need the `content:write` permission and check the admin role on every call, before reading anything about the talk.

### Acceptance Examples

- AE1. Covers R2, R3. The transcript needs a paid run: state is `needs_admin`, and the transcript step says the cost must be confirmed.
- AE2. Covers R3, R6. The study fails and the details succeed: state is `failed`, the study step gives its reason, and suggestions are returned.
- AE3. Covers R8. A draft titled "A" gets title "B" and a scripture without `replace`: neither is saved.
- AE4. Covers R1. The edit link with `?tab=study` on the end finds the same draft.

### Scope Boundaries

- Publishing or deleting, creating speakers or topics, editing the transcript, summary or study, clearing a field, confirming a cost, and notifying the admin.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Two tools rather than one status tool, one read tool and one write tool.** Progress and suggestions are always wanted together, and reading and writing need different annotations.
- KTD2. **Reuse the editor's stage rules.** `getTalkGenerationStatus` turns stored markers into stages for the site. Its rules move to `convex/model/talks/generationStatus.ts`. The site keeps its function, which adds cost and retry text in the viewer's time zone. The chat and editor then cannot disagree about a step.
- KTD3. **The overall state is derived, not stored.** Between a finished transcript and the first drafting step no marker is set, so a run counts as `working` for one more minute. A transcript the admin retries on its own never starts drafting, so it must not stay `working`. Work counts as running for 15 minutes after the transcript fetch was last checked, since a Convex action stops at 10 minutes (R4). The tool handler passes the time in, because Convex queries should not read the clock.
- KTD4. **`replace` lists fields instead of being one yes or no.** A model that sends several fields after "change the title" cannot overwrite the others by accident.
- KTD5. **Share the write, not the wrapper.** The body of `updateTalk` becomes a plain function that both callers use after their own admin check, as `insertTalkAndStartGeneration` does.
- KTD6. **A generated slug follows a replaced title** when the talk has never been published and its slug still matches the old title. Otherwise the draft would publish under the wrong address. A speaker who already has a talk at that slug is refused with that talk's edit link.
- KTD7. **Return the suggested speaker name.** The ticket says speakers are not suggested, but the site now does it. It is returned with the matching speaker's slug or null, and is saved only when the admin approves it.
- KTD8. **No new permission.** `content:write` already covers draft content, so nobody has to approve again.

### Assumptions

- "The available choices" for a speaker means close matches, as `create_talk` does today.
- An unpublished talk is a draft, so both tools accept it.

### Overlap

- VOLTA-668 part 2 is changing `createTalkDraftForMcp` and the `create_talk` handler. Changes there stay limited to the returned value. Whichever merges second resolves a small conflict.

---

## Implementation Units

### U1. Share the stage rules

- **Requirements:** R2, R3
- **Files:** `convex/model/talks/generationStatus.ts` (new), `src/features/talks/components/talk-generate-status.ts`, `src/features/talks/utils.ts`
- **Approach:** Move the rules without changing behavior (KTD2).
- **Test scenarios:** `src/features/talks/components/talk-generate-status.test.ts` passes unchanged.

### U2. Share the talk update

- **Requirements:** R7
- **Files:** `convex/model/talks/mutations.ts`
- **Approach:** Extract the body of `updateTalk` (KTD5).
- **Test scenarios:** `convex/model/talks/mutations.test.ts` passes unchanged.

### U3. Add the two tools

- **Requirements:** R1 to R11
- **Dependencies:** U1, U2
- **Files:** `convex/model/users/mcp/{drafts,helpers,mutations,queries,tools,validators}.ts`, `convex/mcp.ts`, `convex/mcp.test.ts`
- **Test scenarios:** each state from stored data, including the gap between steps, stalled work and a cancel; partial failure still returns suggestions; checking changes no rows and schedules nothing; ID and edit link; save into blank fields; refusal then `replace`; unknown speaker and topic; repeated title for a speaker; slug follows a replaced title; published talk; non-admin; missing permission.

### U4. List the tools

- **Files:** `src/features/mcp/tools.ts`, `src/features/mcp/tools.test.ts`, `e2e/mcp.spec.ts`, `src/app/ai/page.tsx`
- **Test scenarios:** the tool list includes both names before sign-in.

---

## Verification Contract

- `pnpm check`, `pnpm typecheck`, `pnpm test`, `pnpm exec fallow audit --base origin/main`
- After deploy, in a real AI chat: create or reuse the draft for `https://youtu.be/HJRECCqWQTE`, check it, save approved details, and confirm they show in the editor.

## Definition of Done

- Every requirement has a passing test, the checks above pass, and no abandoned code remains in the diff.
- The real chat check is listed in the pull request as an after-deploy step.
