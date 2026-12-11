# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 328 files · ~170,849 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2138 nodes · 7612 edges · 94 communities (79 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `f9620296`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- restrictions-tab.tsx
- create-event-form.tsx
- services/posts.ts
- schema.ts
- account-settings.tsx
- styleguide-client.tsx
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
- prisma.ts
- ER: Auth & User Profiles
- report-summary.tsx
- NPM Scripts
- editor-preview.tsx
- app/layout.tsx
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- panel.tsx
- user-profile-client.tsx
- blocks.test.ts
- ok
- services/notifications.ts
- safe-fetch.ts
- media.test.ts
- src/auth.ts
- styleguide-client.tsx
- post-card.tsx
- react
- AGENTS.md
- services/events.ts
- toast.tsx
- overrides
- post-editor.tsx
- services/media.ts
- AuthShell
- e2e-tests
- post-card.ts
- lib/comments.ts
- auth
- RestrictionsTab
- loadSettings
- password-reset.ts
- fixtures.ts
- next
- env
- package.json
- jobs
- Button
- postgres
- ci.yaml
- services/moderation.ts
- config.ts
- services/settings.ts
- post.ts
- ReportsTab
- PostEditor
- overrides
- actions/settings.ts
- link-preview-fetcher.ts
- media-draft-editor.tsx
- hidden-photos.tsx
- cn
- CreateEventFormProps
- governance-tab.tsx
- services/media.ts
- media-worker.ts
- nodemailer
- react-dom@^19.3.1
- sanitizeRichText
- notifications-client.tsx
- report-sheet.tsx
- preferences-settings.tsx
- @tiptap/extension-table
- @tiptap/pm@3.34.0
- @zxcvbn-ts/core
- next-auth.d.ts
- Media uploads (#31, #100)
- link-preview-store.ts
- prisma
- repository
- clsx
- ioredis
- @prisma/client@^7.6.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 167 edges
2. `Button()` - 124 edges
3. `react` - 103 edges
4. `ok()` - 78 edges
5. `fail()` - 75 edges
6. `auth` - 72 edges
7. `lucide-react` - 72 edges
8. `guard()` - 63 edges
9. `next` - 63 edges
10. `Chip()` - 59 edges

## Surprising Connections (you probably didn't know these)
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
- `Flow` --references--> `updatePost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (94 total, 15 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.10
Nodes (24): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, getReportOptions(), itemWhere() (+16 more)

### Community 1 - "restrictions-tab.tsx"
Cohesion: 0.20
Nodes (23): Comment, CommentsTab(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved(), Post (+15 more)

### Community 2 - "create-event-form.tsx"
Cohesion: 0.20
Nodes (13): ModPreview(), u(), addHours(), combine(), CreateEventForm(), DURATIONS, pad(), toDateValue() (+5 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.12
Nodes (31): Access levels, requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, attachPostImages(), checkPostImages(), MediaAttachError (+23 more)

### Community 4 - "schema.ts"
Cohesion: 0.07
Nodes (34): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, applyMark(), Block(), Blocks(), Inline() (+26 more)

### Community 5 - "account-settings.tsx"
Cohesion: 0.14
Nodes (34): checkUsernameAvailability(), completeOnboardingAction(), resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), OnboardingForm(), handleSubmit() (+26 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.22
Nodes (19): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), CommentSkeleton() (+11 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (36): dependencies, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32 (+28 more)

### Community 8 - "services/search.ts"
Cohesion: 0.06
Nodes (63): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext() (+55 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (24): devDependencies, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2, @types/pg@^8.20.0 (+16 more)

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
Cohesion: 0.15
Nodes (21): handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData(), editToFormData() (+13 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "prisma.ts"
Cohesion: 0.09
Nodes (37): bcryptjs, getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), VerifyEmailPage() (+29 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-summary.tsx"
Cohesion: 0.14
Nodes (16): Person, PostRef, reportKind(), ReportSummary(), ReportSummaryData, Quote(), CategoryDefinition, categoryDefinition() (+8 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.09
Nodes (35): BASE_POST, Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a(), b (+27 more)

### Community 22 - "app/layout.tsx"
Cohesion: 0.19
Nodes (10): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+2 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.08
Nodes (27): CommunityPage(), dynamic, Params, SearchParams, CommunitySettingsPage(), dynamic, Params, CommunitiesPage() (+19 more)

### Community 27 - "panel.tsx"
Cohesion: 0.11
Nodes (18): deleteRuleAction(), RulesEditor(), handleAdd(), handleDelete(), move(), ModLogTab(), Comment, ModerationPanel() (+10 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.07
Nodes (63): COMMUNITIES, SKELETONS, AuthPrompt(), BrandPanel(), SHOWCASE, Logo(), LogoMark(), CommentThread() (+55 more)

### Community 29 - "blocks.test.ts"
Cohesion: 0.12
Nodes (25): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+17 more)

### Community 30 - "ok"
Cohesion: 0.16
Nodes (39): Flow, blockUser(), unblockUser(), createComment(), toggleSaveComment(), addRule(), createCommunity(), joinCommunity() (+31 more)

### Community 31 - "services/notifications.ts"
Cohesion: 0.20
Nodes (14): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), markAllRead(), markRead(), update() (+6 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "media.test.ts"
Cohesion: 0.10
Nodes (47): vitest, adapter, globalForPrisma, pool, prisma, postCardInclude(), reportComment(), setup() (+39 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.16
Nodes (15): next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, checkSessionToken(), issueSessionProof() (+7 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.16
Nodes (23): useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n(), PostPreview(), ago() (+15 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.10
Nodes (32): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread() (+24 more)

### Community 37 - "react"
Cohesion: 0.07
Nodes (42): lucide-react, radix-ui, react, metadata, SettingsLayout(), MOCK, EditableRule, RulesSettingsClientProps (+34 more)

### Community 39 - "services/events.ts"
Cohesion: 0.14
Nodes (18): sharp@^0.35.6, sharp, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey() (+10 more)

### Community 41 - "toast.tsx"
Cohesion: 0.17
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 42 - "overrides"
Cohesion: 0.12
Nodes (36): CommunityModerationPage(), dynamic, Params, removalAccess(), getModerationContext(), getModeratorScope(), ModerationContext, assignModerator() (+28 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.09
Nodes (31): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+23 more)

### Community 44 - "services/media.ts"
Cohesion: 0.11
Nodes (30): { config, s3 }, origins, env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION (+22 more)

### Community 45 - "AuthShell"
Cohesion: 0.16
Nodes (13): requestPasswordResetAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, OnboardingPage(), metadata (+5 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "post-card.ts"
Cohesion: 0.19
Nodes (16): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR (+8 more)

### Community 48 - "lib/comments.ts"
Cohesion: 0.20
Nodes (7): buildCommentTree(), order(), COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 49 - "auth"
Cohesion: 0.07
Nodes (53): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction() (+45 more)

### Community 50 - "RestrictionsTab"
Cohesion: 0.53
Nodes (6): banUserAction(), muteUserAction(), revokeRestrictionAction(), RestrictionsTab(), handleAdd(), handleRevoke()

### Community 51 - "loadSettings"
Cohesion: 0.14
Nodes (17): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+9 more)

### Community 52 - "password-reset.ts"
Cohesion: 0.13
Nodes (23): metadata, ResetPasswordPage(), deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), emailRateLimit, BCRYPT_ROUNDS, checkPasswordResetToken() (+15 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (38): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+30 more)

### Community 54 - "next"
Cohesion: 0.20
Nodes (10): next, LoginPage(), metadata, LoginForm(), handleSubmit(), GithubIcon(), OAuthButtons(), useFinishSignIn() (+2 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (26): author, bugs, url, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, file-type@^22.3.0, @prisma/adapter-pg@^7.6.0, rate-limiter-flexible@^10.0.1 (+18 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "Button"
Cohesion: 0.08
Nodes (39): class-variance-authority, metadata, StatusCard(), VerifyPage(), dynamic, GlobalModerationPage(), EditorPreview(), BlockButton() (+31 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/moderation.ts"
Cohesion: 0.15
Nodes (29): assignModeratorAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), ModerationResult, NOT_SIGNED_IN, pinPostAction(), refresh() (+21 more)

### Community 62 - "config.ts"
Cohesion: 0.14
Nodes (9): pool, prisma, dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), HEALTH_LIMITS (+1 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.11
Nodes (26): zod, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn, AccountSettings (+18 more)

### Community 64 - "post.ts"
Cohesion: 0.16
Nodes (16): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextDoc, PostMediaInput, BodyFields (+8 more)

### Community 65 - "ReportsTab"
Cohesion: 0.38
Nodes (6): dismissReportAction(), resolveReportWithActionAction(), ReportsTab(), confirmResolve(), dismiss(), Label()

### Community 66 - "PostEditor"
Cohesion: 0.12
Nodes (21): LinkPopover(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+13 more)

### Community 67 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 68 - "actions/settings.ts"
Cohesion: 0.15
Nodes (20): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), MainLayout() (+12 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (19): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+11 more)

### Community 70 - "media-draft-editor.tsx"
Cohesion: 0.27
Nodes (12): draftMedia(), apply(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft() (+4 more)

### Community 71 - "hidden-photos.tsx"
Cohesion: 0.50
Nodes (4): getRemovedPostMediaAction(), HiddenPhotos(), State, HiddenMediaItem

### Community 72 - "cn"
Cohesion: 0.16
Nodes (20): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+12 more)

### Community 74 - "governance-tab.tsx"
Cohesion: 0.18
Nodes (12): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+4 more)

### Community 75 - "services/media.ts"
Cohesion: 0.09
Nodes (29): ImagesCard(), pick(), save(), usePickedImage(), SHA256_PATTERN, formatBytes(), mediaQuota(), BucketKind (+21 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.13
Nodes (25): Cleanup, Jobs, Removed media and evidence (#103), bullmq, variantKeys(), failLinkPreview(), enqueueLinkPreview(), enqueueProcessMedia() (+17 more)

### Community 79 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 80 - "notifications-client.tsx"
Cohesion: 0.08
Nodes (35): components, MarkdownContent(), previewComponents, EMPTY, Filter, FILTERS, InviteActions(), Kind (+27 more)

### Community 81 - "report-sheet.tsx"
Cohesion: 0.15
Nodes (22): CommunitiesPageClient(), CommunityItem, SORTERS, View, CreateCommunityForm(), nameProblem(), toCommunityName(), Choice (+14 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 86 - "next-auth.d.ts"
Cohesion: 0.29
Nodes (6): Evidence and retention, next-auth, next-auth/jwt, JWT, Session, User

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+1 more)

### Community 88 - "link-preview-store.ts"
Cohesion: 0.20
Nodes (12): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, queueFetch(), Row, toLinkPreviewState(), getLinkPreviewState() (+4 more)

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 571 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `services/reports.ts`, `restrictions-tab.tsx`, `account-settings.tsx`, `dependencies`, `prisma.ts`, `report-summary.tsx`, `editor-preview.tsx`, `app/layout.tsx`, `services/communities.ts`, `user-profile-client.tsx`, `blocks.test.ts`, `services/notifications.ts`, `post-card.tsx`, `react`, `overrides`, `post-editor.tsx`, `AuthShell`, `auth`, `loadSettings`, `password-reset.ts`, `fixtures.ts`, `package.json`, `Button`, `services/moderation.ts`, `actions/settings.ts`, `cn`, `governance-tab.tsx`, `notifications-client.tsx`, `report-sheet.tsx`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0960591133004926 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `restrictions-tab.tsx`, `create-event-form.tsx`, `schema.ts`, `account-settings.tsx`, `styleguide-client.tsx`, `dependencies`, `post-draft.ts`, `editor-preview.tsx`, `app/layout.tsx`, `panel.tsx`, `user-profile-client.tsx`, `blocks.test.ts`, `styleguide-client.tsx`, `post-card.tsx`, `toast.tsx`, `post-editor.tsx`, `AuthShell`, `next`, `package.json`, `Button`, `PostEditor`, `actions/settings.ts`, `media-draft-editor.tsx`, `hidden-photos.tsx`, `cn`, `governance-tab.tsx`, `notifications-client.tsx`, `report-sheet.tsx`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12010796221322537 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `post-card.tsx` to `restrictions-tab.tsx`, `create-event-form.tsx`, `schema.ts`, `account-settings.tsx`, `styleguide-client.tsx`, `report-summary.tsx`, `app/layout.tsx`, `panel.tsx`, `user-profile-client.tsx`, `styleguide-client.tsx`, `react`, `toast.tsx`, `AuthShell`, `Button`, `services/moderation.ts`, `ReportsTab`, `PostEditor`, `media-draft-editor.tsx`, `cn`, `governance-tab.tsx`, `notifications-client.tsx`, `report-sheet.tsx`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0728744939271255 - nodes in this community are weakly interconnected._