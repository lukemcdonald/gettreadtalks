---
name: TREAD Talks
description: Quiet zinc editorial on COSS UI. Brand red primary, Inter only, framed video. Prefer stock components over custom styling.
---

# TREAD Talks

Tokens and values live in `src/assets/theme.css` (`@theme`, `:root`, `.dark`). This file is the look, the shared components, and the rules. Read the CSS when you need a number.

## Keeping this file current

- Add or update this file when a pattern is shared or settled, when a shared component is added, moved, or renamed, or when a rule is corrected in review.
- Don't add token values, one-off page styling, or anything the code already makes obvious.
- Remove a rule once its component is gone. Keep it short: point to files instead of copying classes.

## Overview

A sermon archive's reading room on [COSS UI](https://coss.com/ui) `base-nova`: plain zinc paper, white index cards, red ink used only for the brand and the next action, and the preacher's video framed and lifted as the one object with depth. Stock COSS first, so nothing competes with the talk.

- **Depth:** Paper and cards are flat. Only a video or hero frame is lifted.
- **Color:** There is one red, in the same place in light and dark. Everything else is zinc.
- **Type:** One voice, Inter. Hierarchy comes from size and weight, never from a second face.
- **Imagery:** The preachers are the imagery: their photo or their video. No illustration. Initials when there's no photo.
- **Motion:** Hover feedback only, mostly color fades. Nothing enters on scroll.

## Colors

Use theme utilities (`bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, `bg-primary`, `text-destructive`). Do not paste hex or `oklch` into components.

- **primary** — brand red. Actions, play control, emphasis. Pair with `primary-foreground`.
- **background / foreground** — page ink and paper.
- **card / popover** — raised surfaces and overlays.
- **muted / muted-foreground** — secondary copy, captions, speaker role, table subtitles.
- **secondary / accent** — quiet fills and hover.
- **border / input / ring** — hairlines, fields, focus.
- **dividers** — decorative rules use `border-input` / `bg-input` / `divide-input` so they match field outlines. Solid, never dashed. `SectionHeading` is the shared heading rule.
- **destructive / info / success / warning** — status and alerts, each with a matching `*-foreground`.

Dark mode is class-based (`next-themes`, `.dark` on `html`). Token names stay; values swap. Toggle with `ModeSwitcher` in `src/components/site-header/mode-switcher.tsx`.

## Typography

One family: `Inter` via `next/font/google` as `--font-sans`. `--font-heading` is the same face. No second display font.

Titles use `HeroTitle` in `src/components/hero/hero-title.tsx` or `PageHeader` in `src/components/page-header.tsx`. Body inherits `text-foreground`. Meta, role, and captions use `text-muted-foreground`. The detail-page eyebrow is `ArchiveBackLink` — uppercase, wide tracking, not a breadcrumb trail.

## Layout

`Section` (`src/components/ui/section.tsx`) and `Container` (`src/components/ui/container.tsx`) wrap pages. Browse uses `SidebarLayout` (`src/components/layouts/sidebar-layout.tsx`): twelve columns, sidebar three, content nine. Account and manage use `AreaLayout` (`src/components/layouts/area-layout.tsx`): the site header's `container` width, with the area's left nav from `xl` and its tab nav above the content below `xl`. List pages fill the content area. Forms cap themselves with `PageContainer` (`src/components/page-container.tsx`), and editors add their sidebar on the right (see Editor page). Browse filter Suspense fallbacks must match `BrowseFilters`: compact search plus icon on mobile, stacked fields on desktop (`SidebarFiltersSkeleton`). Loading skeletons match the page's stable layout (grid/columns, hero shape, the main content area) so the page does not jump when it loads. Omit only optional blocks whose absence would shift content or show something that might not exist (About, summaries, optional cards). Always-renders applies to sections, not to dropping the layout skeleton.

The document has one site `header`, one `main` (`#main`, skip target), and one `footer`. Public content pages (talk, speaker, topic, collection, clip, about, beliefs, /ai) are an `article`. Listings and groupings are a `section`.

Every public page has one `h1` (`PageHeader` or `HeroTitle`). Real section titles are `h2` (`SectionHeading`, `FeaturedGrid`, search groups). Card titles (`MediaCardTitle`) and featured captions are one level below their container: `h3` under a section `h2`, `h2` on flat listings. Nested groups under an `h2` may use `h3`. Do not skip levels. Metadata labels (`MetadataGroup`) and footer column titles are not headings.

Overlays: `Dialog` for centered blocking UI (confirm, alert, desktop search). Bottom drawers use `BottomDrawer` / `BottomDrawerPopup` / `BottomDrawerPanel` (`src/components/ui/bottom-drawer.tsx`): default content-sized height from half-viewport minimum to tall maximum, then the panel scrolls. Pass `height="half"` or `height="tall"` for a fixed sheet, and `scrollable={false}` when children own overflow. Search uses `height="tall"`. Admin content is edited on full pages, never in an overlay (see Editor page). The one form drawer left is Add speaker, opened from a talk's speaker field: `FormSheet` (`src/components/ui/form-sheet.tsx`) is a `Drawer` — right on large screens, bottom on small — using `BottomDrawerPopup` so only the bottom state gets the height. Blocking confirms use `ConfirmDialog` (`src/components/ui/confirm-dialog.tsx`). Do not import `Sheet` in feature or page code.

The header is `src/components/site-header/site-header.tsx`. Desktop shows branding, nav, search, theme, and account. Mobile is search plus menu only; account and theme live in `src/components/site-header/navigation/mobile-nav.tsx`. Header, footer, and other always-visible nav links use the shared `Link` hover prefetch (`prefetch="intent"` by default): they prefetch on hover, focus, or touch, not on load. Listing cards, featured cards, and search results share that path.

## Elevation & Depth

Page ground is `background`. Raised surfaces are `card`. Do not invent a third elevation language.

Every video sits in `VideoFrame` (`src/components/media-embed/video-frame.tsx`):

```
relative aspect-video w-full overflow-hidden rounded-2xl shadow-2xl
```

Cards and card-variant tables use the stock COSS shadow. Featured listings wrap the frame in `FeaturedVideoCard` (`src/components/featured-video-card.tsx`): a `bg-card` caption raised over the video’s lower edge, edge to edge. Do not restyle the frame per route.

## Shapes

Surfaces (cards, video, dialogs) are `rounded-2xl`. Buttons are `rounded-lg`. Pills, status dots, and avatars are `rounded-full`. Read `--radius*` from `src/assets/theme.css` when you need the math.

## Components

Import COSS from `@/components/ui` (`src/components/ui`). Never edit `src/components/ui/primitives/`. `pnpm update:ui` pulls `@coss/ui`.

- **Video** — `VideoFrame` / `MediaEmbed` in `src/components/media-embed/`. Featured listings use `FeaturedVideoCard`.
- **Talk card subtitle** — speaker name always, scripture after a decorative middot (`TalkCardSubtitle` in `src/features/talks/components/talk-card-subtitle.tsx`). Talk cards add the format label after those when the talk has a format. Scripture truncates; the speaker name and format label do not. Used on talk cards, search talk results, and favorite talks. Search and favorite rows keep speaker and scripture. On a speaker-page featured video, scripture only. Clip cards show the speaker only.
- **Clip detail** — a clip is laid out like a short talk: same hero (`ArchiveBackLink`, `HeroTitle` size sm, `VideoFrame`), then the talk detail grid. About (the description, `ProseParagraphs`) is a `FeaturedGrid` section in the main column with no helper line. The sidebar holds Actions (Share, then the admin-only Edit) and Scripture from the parent talk. Edit does not sit beside the title. With no description the sidebar renders as a full-width row. From the Talk and Speaker follow full width with the two-column card grid, card titles as `h3`.
- **Speaker detail** — the sidebar holds Actions, then About and Ministry (when the hero has no featured video), then Topics. Actions uses the talk detail pattern: labeled `ActionButton` rows of Share; Favorite (signed in); Edit (admins only). Edit does not sit beside the name.
- **Collection and topic detail** — the admin-only Edit lives in an Actions group at the top of the sidebar (`AdminActionsGroup`), not beside the title. The group renders only for admins.
- **Manage tables** — `Table variant="card"` via `src/components/manage-table/`. Title plus a muted second line. Outline status badge with a dot on desktop; status dot only on mobile. Row click opens the item's editor page (`/manage/<entity>/<id>`), and each list remembers its query per browser tab so the editor back link returns to the same search, filters and page. Trailing menu on entity lists: View, Archive, Delete. Hover details on desktop. No Updated column. Entity lists use a URL `search` param (`SearchInput`) and cursor pagination (`Pagination`). `ManageFilters` is the shared filter row: selects share one row on small screens and search is full width; desktop keeps fixed-width selects. Talks and clips filter by content status. Speakers and collections filter by derived published/draft state. Topics have no status. Transcripts is a queue of talks missing a transcript and stays limited to published. Studies lists talks that have a study, defaults to drafts (`study=draft`), and filters Draft/Published; row click opens the talk editor on the Study tab (`?tab=study`). The header has a confirmed Publish all study drafts action that shows the live eligible count; it publishes a frozen eligible snapshot, not later additions. Studies and Transcripts have no trailing talk archive/delete menu; per-talk review and publish stay in the editor. Missing `status` means Published; All Statuses is `status=all` in the URL. `ManagePageHeader` is the title row: short entity name, no subtitle, and one `ManageNewButton` (visible label "New", accessible name "New talk").
- **Area nav** — one nested list for the desktop sidebar and the mobile tab row. Child destinations sit in a nested list under their parent, without icons (indented on desktop, following the parent on mobile). The parent stays a link. Only the current page is highlighted; a parent is not highlighted when a child is current. Nest only true children; other destinations stay flat. The tab row scrolls, fades the overflowing edge, and scrolls the current item into view.
- **Editor page** — every content type is created at `/manage/<entity>/new` and edited at `/manage/<entity>/<id>`, one URL per item that looks the same on refresh. Editor pages keep the Manage area layout (tabs and left nav) like list pages; only list pages, in the `(area)` route group, record the list query. `EditorShell` (`src/components/editor-shell/`) has a header with a back link to the list the admin left, the title and an optional saved indicator (`EditorSaveIndicator`: Saved / Unsaved changes / Saving...), the main column, and one sticky sidebar holding status and actions. Below `lg` the actions become a compact sticky bar under the header, unless the editor passes `mobileBar`: then the sidebar is hidden below `lg` and that one-line bar sits sticky under the header instead. Save and Publish live in the sidebar and mean the same on every tab; a `mobileBar` may repeat the main button so it acts without opening the sidebar. Save keeps the admin on the page. Leaving with unsaved changes (any link, refresh or tab close) asks to confirm; the browser Back button is not guarded. `EntityEditorForm` frames single-form editors (speakers, topics, clips, collections) and shows the saved indicator in the header: speakers and collections show their derived published/draft badge read-only, topics have no status, and clips add Publish (saves with status published; hidden once published). A `?status=archived` link pre-fills Status and shows an info notice that the change is unsaved until Save, on talks and clips.
- **Talk editor** — create asks for Media URL first, then Title and Speaker, notes that YouTube media will be transcribed and drafted in the background, and lands on the editor. A Generate button under Media URL reads the video while the whole form, including Create, is disabled, then opens a fill dialog (`ConfirmDialog` with a checkbox body) listing Title and Speaker beside their current values. Empty fields start ticked and filled ones unticked; Fill selected writes only ticked fields as unsaved edits, and Cancel writes nothing. Speaker is tickable only when the found name matches exactly one existing speaker; otherwise it shows "Found: name" as a hint. Media without captions first asks to confirm the cost with the transcript's Generate label and Not now; once confirmed, Generate does not wait for the audio, and a muted note under Media URL says the transcript is still being made and will be attached on Create. The result is held for its media URL, so Generate reopens it instead of fetching again, and Create hands it to the new talk only while the URL still matches. The server starts the transcript fetch, the summary and study drafts, and detail suggestions. Suggest details, a small secondary button at the bottom of the sidebar's Progress, asks the model for title, scripture, format and topics from the stored transcript. It is disabled with a one-line reason when there is no transcript, and its working, failed and "No new suggestions." states sit in a polite live region. Each suggestion is a `FieldSuggestion` line under Title, Scripture, Format or Topics (muted "Suggested: ..." with Use and Dismiss; one line per topic, existing topics only). Use fills the field as an unsaved edit, Dismiss removes that suggestion, and a suggestion the field already holds is hidden. Suggestions never change a saved field on their own. Content | Study | Transcript tabs in the main column; `?tab=study|transcript` selects a tab. The talk editor has no status badge; the sidebar is one box (`TalkEditorSidebar`), top to bottom: the saved indicator, the Status select (Backlog, Approved, Published, Archived), one main button, everything that needs the admin, Progress, and Suggest details. The main button's label follows the select against the saved status (`getTalkMainAction`): Publish when Published is chosen on an unpublished talk, Unpublish when another status is chosen on a published one, and Save otherwise, so edits are never labeled Publish. Save and Unpublish write every changed part in order (details and summary, then study, then transcript text) with the chosen status, stop at the first failure, and name the failed part with a Show control that opens its tab; Unpublish has no confirm. A slug or speaker change on a published talk confirms the URL change first. Publish saves anything unsaved under the saved status, then publishes the talk and its study draft together, so only the publish step writes Published; it is disabled while details are invalid, and missing transcript, summary or study never block it. Under the main button, in order: "Fix the highlighted details to publish." while Publish is blocked, the failed part, any action error, failed or waiting stage reasons, and the one next step (Confirm cost, Retry, Review which opens the tab, or Publish study on a published talk with a reviewed study draft). Progress (`TalkPipelineChecklist`) is one row each for Transcript, Summary and Study: a status dot, the label and a short word (Ready, Fetching, Waiting, Generating, Draft, Saved, Published, Failed, Off, Unavailable, None). Long reasons never sit in a row. A summary or study run that found its AI service not configured reads Off with a neutral dot, is never a next step, and shows its reason through an info button on the row (`aria-expanded`, tap and keyboard); media the transcript service rejects (`UNSUPPORTED_URL`) is Unavailable, not Failed, with its reason the same way. Below `lg`, the talk editor passes a `mobileBar` (`TalkEditorMobileBar`): one line with the save state, three progress dots and an amber waiting cue in a button that opens the same box in a bottom drawer, and the main button beside it, which acts directly. The cue (also in the trigger's accessible name) shows whenever the box shows anything under the main button. Review and Show close the drawer when they switch tabs. Content is the talk form (Slug, Publish date when published, future dates rejected) and Summary, whose Generate shows only while the field is empty, Off included, so a run can be retried once the service is configured; regenerating means clearing the summary first. Arriving drafts fill empty fields and do not replace unsaved edits; a manually edited or published study is not overwritten by generation. Study and Transcript edits are held by the editor, so switching tabs keeps them. Study: a Draft/Published status select once the study is published (how it returns to Draft), Generate study, an Edit/Done toggle, read mode rendering `TalkStudyContent`, edit mode with the Markdown textarea and a soft missing-heading warning. Transcript: a private-use note, fetch status with Get / Re-fetch, or one Generate button naming the estimate when the media has no captions, with a muted note about transcribing locally; over budget keeps failure wording and no Generate.
- **Date fields** — `DateField` in `src/components/ui/fields/date-field.tsx` wraps stock `Input type="date"`. Do not add a calendar popover.
- **Detail back link** — `ArchiveBackLink` in `src/components/archive-back-link.tsx` above the title. Keep JSON-LD breadcrumbs (`src/lib/json-ld.ts`). Do not render COSS `Breadcrumb`.
- **Speaker role** — its own muted line under the name (`src/app/speakers/[speakerSlug]/_components/speaker-hero-details.tsx`, `src/features/speakers/components/speaker-card.tsx`). Never inline with the name.
- **Search** — desktop `CommandDialog` in `src/features/search/components/header-search/desktop-search-dialog.tsx`. Mobile bottom `Drawer` in `src/features/search/components/header-search/mobile-search-drawer.tsx`. Result copy is `SearchResultItem`: semibold title, `MediaCardSubtitle` for speaker and similar details.
- **Transcript** — admin Transcript tab (`EditTalkTranscriptPanel`, `TalkTranscriptEditor`) uses a plain textarea in the editor's main column. Long text scrolls inside the textarea. The editor's sidebar Save writes it. Load text only when the tab is selected.
- **Section heading** — `SectionHeading` in `src/components/section-heading.tsx`. Solid `bg-input` rule between heading and meta.
- **Metadata labels** — `MetadataGroup` in `src/components/metadata-group.tsx`. Uppercase muted labels for Actions, Scripture, Topics, and Format. Format is omitted when the talk has none or when About shows it. Not headings.
- **Talk detail** — hero, then a main column plus a 280px sticky sidebar, then related content full width. Long-form content goes in the main column as `FeaturedGrid` sections (`columns={{ default: 1 }}`): About (the summary, `ProseParagraphs`: every paragraph `text-base` foreground at `leading-7`, no lead paragraph) and Study, separated by a `Separator` (`bg-input`) when both render. Neither section has a helper line. When About renders and the talk has a format, About's label column shows it as a muted `dl` ("Format: Sermon"). Prose is capped at `max-w-prose`. Each section hides when empty. The sidebar holds Actions, Scripture, Topics, and Format (only when there is no About), in that order. Scripture links to the passage on esv.org (`buildEsvPassageUrl` in `src/lib/scripture.ts`) in a new tab. Actions is one group of rows: Share; then Favorite and Finished (signed in); then Edit and Feature (admins only, each gated on its own). Edit does not sit beside the title. Action buttons are labeled solid `secondary` buttons at the default size (`ActionButton`: icon plus a fixed label, `aria-pressed` and a filled icon when a toggle is on; `AdminEditButton` matches with a pencil icon), not icon-only buttons. `MetadataSidebarActions` takes rows as children. In the column each row spans the sidebar, the buttons that render share it equally, and a row with none collapses. In the row layout every action flows inline in the same order. Both come from `MetadataSidebar` with a `column` or `row` layout. When a talk has no About and no Study, it uses `row`: the groups wrap centered across the page. Collection, Highlights, More Talks, and Related Talks follow full width, keep their left label column, and show cards one per row on small screens and two across from `md` (`{ default: 1, lg: 2, md: 2, sm: 1, xl: 2 }`).
- **Talk study** — Markdown on `talkFeatures` (`kind: 'study'`), rendered by `TalkStudyContent` in `src/features/talks/components/talk-study-content.tsx`, inside the Study `FeaturedGrid` section on the talk page. Template `#`/`##` headings map to `h3` (`text-lg` semibold, with an id from `slugify`); `###` and deeper map to `h4`. The Study label column lists jump links to each `##` heading (`getStudyJumpLinks`). `FeaturedGrid` jump links are foreground text with a `decoration-input` underline at rest that darkens on hover, never primary red. Body text is `text-base` foreground at `leading-7`. Parts are separated by `mt-12`, items by `mt-5`, and body follows its heading at `mt-1` (`mt-4` right after a part heading). Item headings under Key passages link to that passage on esv.org in a new tab, with the external-link icon; other item headings stay plain, and references inside body text stay plain. Raw HTML is skipped, markdown links render as plain text, and blockquotes unwrap so they do not show a left bar. The Study tab read mode uses the same component.
- **Transactional email** — `convex/emails/`. Shared chrome in `components/layout.tsx`; colors and type in `components/styles.ts` as hex (email clients do not honor CSS variables or oklch). Wordmark is the hosted PNG at `{site.url}/logo.png`, TREAD in the same red as the primary button. The button is left-aligned with the body. Reset and verify put a muted "Button not working? Paste this link:" line after the button (`word-break: break-all` on the URL only). Welcome has no fallback URL. Keep copy short: one action, expiry, ignore-if-not-you, support. Do not wrap templates in React Email `Tailwind` — Tailwind v4 emits oklch.

## Do's and Don'ts

**Do**

- Use theme utilities and semantic tokens from `src/assets/theme.css`.
- Reuse the shared component instead of copying its classes.
- Keep COSS UI close to stock (`variant="outline"` / `ghost` / `default`).
- Respect dark mode and `prefers-reduced-motion`.
- Wrap video in `VideoFrame`. Use `FeaturedVideoCard` for featured listings.
- Use `ManageTable` / `ManageRow` for manage lists and `ArchiveBackLink` above detail titles.

**Don't**

- Don't paste hex, `oklch`, or arbitrary property values into components. Email templates are the exception: they use hex in `convex/emails/components/styles.ts`.
- Don't wrap email templates in React Email `Tailwind`.
- Don't add a one-off utility when a shared component exists.
- Don't restyle `VideoFrame` per route or inset the featured caption.
- Don't add visible breadcrumbs, an Updated column, or a mobile status badge on manage rows.
- Don't put theme or account controls in the mobile header chrome.
- Don't import `Sheet` in feature or page code, or edit files under `src/components/ui/primitives/`.
- Don't show env var names, stack traces, or raw `error.message` in the UI.
