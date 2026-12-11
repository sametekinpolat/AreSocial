# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 355 files · ~182,335 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2280 nodes · 8327 edges · 92 communities (81 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `21a09e38`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- Chip
- actions/evidence.ts
- ok
- schema.ts
- Input
- pages-preview.tsx
- dependencies
- services/search.ts
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- post-draft.ts
- ER: Communities & Moderation
- services/evidence.ts
- ER: Auth & User Profiles
- report-summary.tsx
- NPM Scripts
- editor-preview.tsx
- cn
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- actions/communities.ts
- community-page-client.tsx
- blocks.test.ts
- [name]/moderation/page.tsx
- [id]/page.tsx
- safe-fetch.ts
- media.test.ts
- post-card.ts
- styleguide-client.tsx
- post-card.tsx
- react
- AGENTS.md
- validations/media.ts
- actions/auth.ts
- app/layout.tsx
- post-editor.tsx
- media-setup.ts
- [slug]/page.tsx
- e2e-tests
- access-log.tsx
- auth
- [name]/page.tsx
- next-auth.d.ts
- loadSettings
- prisma.ts
- fixtures.ts
- overrides
- env
- package.json
- jobs
- community-theme.ts
- postgres
- ci.yaml
- services/blocks.ts
- src/auth.ts
- link-previews.ts
- actions/blocks.ts
- rich-text-content.tsx
- PostEditor
- post.ts
- actions/settings.ts
- CreateEventFormProps
- @tiptap/starter-kit
- ThreadContext
- sanitizeRichText
- sendInvite
- services/media.ts
- media-worker.ts
- ComposerHandle
- services/settings.ts
- validations/search.ts
- PostPreview
- preferences-settings.tsx
- validations/auth.ts
- login/page.tsx
- prisma/seed.ts
- Media uploads (#31, #100)
- query.ts
- search.test.ts
- ioredis
- @prisma/client@^7.6.0
- Button
- repository

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 141 edges
3. `react` - 112 edges
4. `ok()` - 82 edges
5. `auth` - 80 edges
6. `lucide-react` - 79 edges
7. `fail()` - 78 edges
8. `next` - 70 edges
9. `guard()` - 67 edges
10. `Chip()` - 63 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Access levels` --references--> `getRemovedPostMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (92 total, 11 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.10
Nodes (28): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), RestrictedAccess, restrictMedia(), WEAKER (+20 more)

### Community 1 - "Chip"
Cohesion: 0.06
Nodes (87): dynamic, GlobalModerationPage(), BlockButton(), InviteUserFormProps, EditableRule, RulesEditor(), Comment, CommentsTab() (+79 more)

### Community 2 - "actions/evidence.ts"
Cohesion: 0.12
Nodes (24): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+16 more)

### Community 3 - "ok"
Cohesion: 0.07
Nodes (71): createEventAction(), EventActionResult, dynamic, EvidencePage(), metadata, handleSubmit(), requestMediaRelocation(), attachPostImages() (+63 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (21): SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isRichTextEmpty(), MARK_TYPES, MarkType, Obj (+13 more)

### Community 5 - "Input"
Cohesion: 0.17
Nodes (29): ForgotPasswordPage(), metadata, SetPasswordPage(), ForgotPasswordForm(), LoginForm(), GithubIcon(), OAuthButtons(), OnboardingForm() (+21 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.07
Nodes (46): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), COMMUNITIES, NotificationsPreview(), ago() (+38 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0, lucide-react@^1.7.0, next@^16.5.1 (+30 more)

### Community 8 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (25): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+17 more)

### Community 10 - "shadcn Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "post-draft.ts"
Cohesion: 0.14
Nodes (21): createPostAction(), PhotoDraftGrid(), UploadOverlay(), Status, usePostComposer(), reset(), submit(), moveById() (+13 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "services/evidence.ts"
Cohesion: 0.12
Nodes (19): zod, BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, BucketKind, accountIds(), Db (+11 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-summary.tsx"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (42): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), PostPreview() (+34 more)

### Community 22 - "cn"
Cohesion: 0.07
Nodes (54): radix-ui, useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), SettingsPreview(), PALETTE (+46 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.18
Nodes (12): CommunitySettingsPage(), dynamic, Params, canEditRules(), getCommunityIdByName(), getCommunityRules(), getRulesSettings(), realCommunity (+4 more)

### Community 27 - "actions/communities.ts"
Cohesion: 0.16
Nodes (20): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+12 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (37): rsvpEventAction(), MOCK, AboutColumn(), CommunityEvent, CommunityInfo, CommunityPageClientProps, CommunityPost, EventsPanel() (+29 more)

### Community 29 - "blocks.test.ts"
Cohesion: 0.22
Nodes (12): checkUsernameAvailability(), dynamic, Params, UserProfilePage(), findPostCards(), hasBlocked(), isBlockedBy(), getJoinedAmong() (+4 more)

### Community 30 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 31 - "[id]/page.tsx"
Cohesion: 0.67
Nodes (3): Params, PostRedirectPage(), getPostLocation()

### Community 32 - "safe-fetch.ts"
Cohesion: 0.06
Nodes (32): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+24 more)

### Community 33 - "media.test.ts"
Cohesion: 0.13
Nodes (39): vitest, adapter, globalForPrisma, pool, prisma, isBlockedBetween(), noBlockWith(), createComment() (+31 more)

### Community 34 - "post-card.ts"
Cohesion: 0.15
Nodes (17): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), srcSet(), ensureLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect (+9 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.11
Nodes (31): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+23 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.05
Nodes (75): CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), UserMenu(), CommentBody(), CommentItem() (+67 more)

### Community 37 - "react"
Cohesion: 0.07
Nodes (42): react, SettingsLayout(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+34 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.07
Nodes (45): sharp, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), mediaIdOfKey() (+37 more)

### Community 41 - "actions/auth.ts"
Cohesion: 0.17
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 42 - "app/layout.tsx"
Cohesion: 0.23
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 43 - "post-editor.tsx"
Cohesion: 0.14
Nodes (21): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), save() (+13 more)

### Community 44 - "media-setup.ts"
Cohesion: 0.29
Nodes (4): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins

### Community 45 - "[slug]/page.tsx"
Cohesion: 0.31
Nodes (10): dynamic, findPost, generateMetadata(), Params, PostPage(), BlockedNotice(), getPostComments(), getCommunitySummary() (+2 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "access-log.tsx"
Cohesion: 0.24
Nodes (8): AccessLog(), more(), ACTION_LABEL, count(), describe(), LogFilter, text(), EvidenceLogEntry

### Community 48 - "auth"
Cohesion: 0.16
Nodes (18): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), CommunitiesPage() (+10 more)

### Community 49 - "[name]/page.tsx"
Cohesion: 0.33
Nodes (8): CommunityPage(), dynamic, Params, SearchParams, getCommunityOverview(), getUpcomingEvents(), getCommunityPosts(), parseCommunityPostSort()

### Community 50 - "next-auth.d.ts"
Cohesion: 0.29
Nodes (6): Evidence and retention, next-auth, next-auth/jwt, JWT, Session, User

### Community 51 - "loadSettings"
Cohesion: 0.16
Nodes (14): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+6 more)

### Community 52 - "prisma.ts"
Cohesion: 0.07
Nodes (59): bcryptjs, completeOnboardingAction(), loginAction(), loginWithGithub(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction(), resetPasswordAction() (+51 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (38): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+30 more)

### Community 54 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (28): author, bugs, url, @aws-sdk/s3-request-presigner@^3.1188.0, clsx@^2.1.1, @prisma/client@^7.6.0, @tiptap/extension-table@3.34.0, @tiptap/pm@3.34.0 (+20 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/blocks.ts"
Cohesion: 0.08
Nodes (69): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+61 more)

### Community 62 - "src/auth.ts"
Cohesion: 0.13
Nodes (20): next-auth@5.0.0-beta.32, next-auth, logoutAction(), authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+12 more)

### Community 63 - "link-previews.ts"
Cohesion: 0.16
Nodes (16): getLinkPreviewAction(), requestLinkPreviewAction(), draftMedia(), LinkPopover(), apply(), LinkPreviewLookup, POLL_DELAYS, useLinkPreview() (+8 more)

### Community 64 - "actions/blocks.ts"
Cohesion: 0.36
Nodes (6): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), useBlock(), run()

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 66 - "PostEditor"
Cohesion: 0.13
Nodes (23): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+15 more)

### Community 67 - "post.ts"
Cohesion: 0.15
Nodes (17): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, RichTextDoc, RichTextInline (+9 more)

### Community 68 - "actions/settings.ts"
Cohesion: 0.25
Nodes (14): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), unstable_update (+6 more)

### Community 73 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 74 - "sendInvite"
Cohesion: 0.33
Nodes (7): sendInviteAction(), InviteUserForm(), handleSubmit(), isMember(), sendInvite(), setup(), invite()

### Community 75 - "services/media.ts"
Cohesion: 0.06
Nodes (70): Access levels, Cleanup, Flow, Jobs, Removed media and evidence (#103), env(), envNumber(), evidenceRetentionDays() (+62 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.13
Nodes (19): bullmq, dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), HEALTH_LIMITS, MediaHealth (+11 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.15
Nodes (22): ConfirmEmailPage(), metadata, MainLayout(), SessionRefresh(), ThemePreferenceSync(), sendEmailChangeEmail(), asTheme(), confirmEmailChange() (+14 more)

### Community 79 - "validations/search.ts"
Cohesion: 0.13
Nodes (13): GET(), PRIVATE, STATUS, ServiceErrorCode, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams (+5 more)

### Community 81 - "PostPreview"
Cohesion: 0.17
Nodes (23): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+15 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 84 - "validations/auth.ts"
Cohesion: 0.14
Nodes (17): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn (+9 more)

### Community 85 - "login/page.tsx"
Cohesion: 0.52
Nodes (4): LoginPage(), metadata, loginHref(), safeCallbackUrl()

### Community 86 - "prisma/seed.ts"
Cohesion: 0.15
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+1 more)

### Community 89 - "query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 92 - "search.test.ts"
Cohesion: 0.18
Nodes (14): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, parseSearchParams(), community(), communityNames() (+6 more)

### Community 95 - "@prisma/client@^7.6.0"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "Button"
Cohesion: 0.07
Nodes (50): class-variance-authority, lucide-react, next, metadata, OnboardingPage(), metadata, RegisterPage(), metadata (+42 more)

### Community 97 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 594 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `Chip`, `actions/evidence.ts`, `Input`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `editor-preview.tsx`, `cn`, `actions/communities.ts`, `community-page-client.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `actions/auth.ts`, `app/layout.tsx`, `post-editor.tsx`, `[slug]/page.tsx`, `access-log.tsx`, `package.json`, `community-theme.ts`, `services/blocks.ts`, `link-previews.ts`, `rich-text-content.tsx`, `PostEditor`, `services/settings.ts`, `PostPreview`, `validations/auth.ts`, `Button`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10080645161290322 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `services/reports.ts`, `Chip`, `ok`, `Input`, `pages-preview.tsx`, `dependencies`, `editor-preview.tsx`, `services/communities.ts`, `actions/communities.ts`, `community-page-client.tsx`, `blocks.test.ts`, `[name]/moderation/page.tsx`, `[id]/page.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `react`, `app/layout.tsx`, `post-editor.tsx`, `[slug]/page.tsx`, `auth`, `[name]/page.tsx`, `loadSettings`, `prisma.ts`, `fixtures.ts`, `package.json`, `services/blocks.ts`, `actions/blocks.ts`, `actions/settings.ts`, `(main)/settings/page.tsx`, `services/settings.ts`, `validations/search.ts`, `PostPreview`, `login/page.tsx`, `search.test.ts`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.055322128851540614 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `PostEditor`, `styleguide-client.tsx`, `post-card.tsx`, `Input`, `pages-preview.tsx`, `react`, `sendInvite`, `[slug]/page.tsx`, `services/settings.ts`, `access-log.tsx`, `PostPreview`, `editor-preview.tsx`, `cn`, `community-page-client.tsx`, `services/blocks.ts`, `link-previews.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `actions/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12433862433862433 - nodes in this community are weakly interconnected._