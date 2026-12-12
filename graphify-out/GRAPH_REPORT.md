# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 372 files · ~188,788 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2338 nodes · 8521 edges · 103 communities (86 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 57 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `1ada3da5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lucide-react
- search-page-client.tsx
- services/evidence.ts
- services/posts.ts
- schema.ts
- account-settings.tsx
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
- services/moderation.ts
- ER: Auth & User Profiles
- report-sheet.tsx
- NPM Scripts
- editor-preview.tsx
- [name]/moderation/page.tsx
- profile-settings.tsx
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- react
- create-event-form.tsx
- search.test.ts
- auth
- utils.ts
- safe-fetch.ts
- media.test.ts
- link-preview-fetcher.ts
- styleguide-client.tsx
- search/query.ts
- governance-tab.tsx
- AGENTS.md
- processor.ts
- validations/search.ts
- sanitizeRichText
- post-editor.tsx
- [name]/settings/page.tsx
- post.ts
- e2e-tests
- community-page-client.tsx
- Media uploads (#31, #100)
- media.test.ts
- comment-thread.tsx
- loadSettings
- session-version.test.ts
- fixtures.ts
- suggest/route.ts
- env
- package.json
- jobs
- community-theme.ts
- postgres
- ci.yaml
- notifications-client.tsx
- src/auth.ts
- media-draft-editor.tsx
- result.ts
- rich-text-content.tsx
- post-editor.tsx
- @zxcvbn-ts/language-common
- profile-settings.tsx
- post-card.ts
- class-variance-authority
- cn
- login-form.tsx
- actions/auth.ts
- ok
- services/media.ts
- media-worker.ts
- postPath
- services/settings.ts
- @prisma/adapter-pg
- auth
- @prisma/client@^7.6.0
- preferences-settings.tsx
- prisma.ts
- services/settings.ts
- AuthShell
- services/media.ts
- next-auth
- (main)/layout.tsx
- Button
- react-dom@^19.3.1
- repository
- @tiptap/extensions
- account.ts
- ioredis
- markdown-content.tsx
- next
- [...missing]/page.tsx
- post-card.ts
- @tiptap/pm@3.34.0
- prisma/seed.ts
- @zxcvbn-ts/language-en
- tw-animate-css@^1.4.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 147 edges
3. `react` - 116 edges
4. `lucide-react` - 88 edges
5. `ok()` - 82 edges
6. `auth` - 82 edges
7. `fail()` - 79 edges
8. `next` - 73 edges
9. `guard()` - 67 edges
10. `Chip()` - 63 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (103 total, 17 thin omitted)

### Community 0 - "lucide-react"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 1 - "search-page-client.tsx"
Cohesion: 0.08
Nodes (64): reviewPlatformReportAction(), dynamic, GlobalModerationPage(), metadata, EditableRule, RulesEditor(), Comment, CommentsTab() (+56 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.06
Nodes (63): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+55 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.10
Nodes (41): Flow, CommentActionResult, saveCommentAction(), requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, attachPostImages() (+33 more)

### Community 4 - "schema.ts"
Cohesion: 0.10
Nodes (35): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, children(), isObj(), isRichTextEmpty() (+27 more)

### Community 5 - "account-settings.tsx"
Cohesion: 0.20
Nodes (18): resetPasswordAction(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE, ResetPasswordForm(), handleSubmit(), AccountSettings() (+10 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.10
Nodes (33): COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c(), SKELETONS (+25 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (34): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, clsx@^2.1.1, file-type@^22.3.0 (+26 more)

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
Cohesion: 0.17
Nodes (18): createPostAction(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+10 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "services/moderation.ts"
Cohesion: 0.08
Nodes (67): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+59 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-sheet.tsx"
Cohesion: 0.06
Nodes (52): getReportOptionsAction(), CommunitiesPage(), dynamic, metadata, AppShell(), AppShellProps, Badge(), buildNavItems() (+44 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (48): Link previews (#104), BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+40 more)

### Community 22 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 23 - "profile-settings.tsx"
Cohesion: 0.13
Nodes (22): applyProfileImagesAction(), updateProfileAction(), dynamic, metadata, ProfileSettingsPage(), MOCK, ACCEPT, DisplayNameCard() (+14 more)

### Community 27 - "react"
Cohesion: 0.16
Nodes (23): react, checkUsernameAvailability(), completeOnboardingAction(), OnboardingForm(), handleSubmit(), UsernameAvailability, usernameBlocked(), UsernameField() (+15 more)

### Community 28 - "create-event-form.tsx"
Cohesion: 0.20
Nodes (13): createEventAction(), reportAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS (+5 more)

### Community 29 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, parseSearchParams(), communityNames(), ip() (+5 more)

### Community 30 - "auth"
Cohesion: 0.06
Nodes (56): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+48 more)

### Community 31 - "utils.ts"
Cohesion: 0.14
Nodes (18): SettingsLayout(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, RoutedSettingsShell() (+10 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "media.test.ts"
Cohesion: 0.16
Nodes (32): vitest, reportComment(), setup(), setup(), setup(), invite(), setup(), input() (+24 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (21): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+13 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.14
Nodes (27): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+19 more)

### Community 36 - "search/query.ts"
Cohesion: 0.32
Nodes (9): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext() (+1 more)

### Community 37 - "governance-tab.tsx"
Cohesion: 0.19
Nodes (10): InviteUserForm(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput(), Switch() (+2 more)

### Community 39 - "processor.ts"
Cohesion: 0.09
Nodes (30): sharp@^0.35.6, sharp, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, mediaIdOfKey() (+22 more)

### Community 41 - "validations/search.ts"
Cohesion: 0.15
Nodes (11): go(), submit(), searchHref(), queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema (+3 more)

### Community 42 - "sanitizeRichText"
Cohesion: 0.09
Nodes (23): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+15 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.12
Nodes (23): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+15 more)

### Community 44 - "[name]/settings/page.tsx"
Cohesion: 0.18
Nodes (14): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, queueFetch(), Row, toLinkPreviewState() (+6 more)

### Community 45 - "post.ts"
Cohesion: 0.15
Nodes (17): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextDoc, PostMediaInput (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (72): rsvpEventAction(), UserMenu(), CommentThread(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient() (+64 more)

### Community 48 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Health and alerts (#102), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 49 - "media.test.ts"
Cohesion: 0.15
Nodes (13): makeImageUpload(), deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, goneAvatar(), Kind, renditionKeys() (+5 more)

### Community 50 - "comment-thread.tsx"
Cohesion: 0.13
Nodes (21): createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), voteCommentAction(), CommentComposer(), submit(), CommentBody() (+13 more)

### Community 51 - "loadSettings"
Cohesion: 0.19
Nodes (12): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+4 more)

### Community 52 - "session-version.test.ts"
Cohesion: 0.31
Nodes (9): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign(), later(), makePasswordUser() (+1 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (40): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+32 more)

### Community 54 - "suggest/route.ts"
Cohesion: 0.29
Nodes (6): GET(), PRIVATE, STATUS, ServiceErrorCode, SearchSuggestions, SuggestParamsSchema

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.08
Nodes (25): author, bugs, url, pg@^8.20.0, rate-limiter-flexible@^10.0.1, tailwind-merge@^3.5.0, @tiptap/core@3.34.0, description (+17 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.23
Nodes (13): AvatarProps, SIZES, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor() (+5 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "notifications-client.tsx"
Cohesion: 0.11
Nodes (23): CommentItem(), MarkdownContent(), EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS (+15 more)

### Community 62 - "src/auth.ts"
Cohesion: 0.26
Nodes (8): next-auth@5.0.0-beta.32, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.20
Nodes (16): draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+8 more)

### Community 64 - "result.ts"
Cohesion: 0.18
Nodes (13): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), BlockedUser, blockUser(), unblockUser(), isUniqueViolation() (+5 more)

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.22
Nodes (12): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+4 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.12
Nodes (21): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+13 more)

### Community 68 - "profile-settings.tsx"
Cohesion: 0.21
Nodes (16): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, viewerId(), unstable_update, EmailCard(), cancel() (+8 more)

### Community 69 - "post-card.ts"
Cohesion: 0.22
Nodes (15): publicMediaUrl(), displayUrl(), displayVariant(), MediaVariant, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, srcSet() (+7 more)

### Community 71 - "cn"
Cohesion: 0.10
Nodes (34): radix-ui, useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), SettingsPreview(), PALETTE, Posts (+26 more)

### Community 72 - "login-form.tsx"
Cohesion: 0.19
Nodes (13): loginAction(), loginWithGithub(), LoginPage(), metadata, signIn, LoginForm(), handleSubmit(), GithubIcon() (+5 more)

### Community 73 - "actions/auth.ts"
Cohesion: 0.20
Nodes (13): chooseUsernameAction(), logoutAction(), resendVerificationEmailAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), ChooseUsernamePage(), handleSubmit() (+5 more)

### Community 74 - "ok"
Cohesion: 0.09
Nodes (44): checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), loginRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, redisClient (+36 more)

### Community 75 - "services/media.ts"
Cohesion: 0.12
Nodes (27): { config, s3 }, origins, getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, REQUIRED (+19 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.16
Nodes (21): Jobs, bullmq, variantKeys(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+13 more)

### Community 77 - "postPath"
Cohesion: 0.47
Nodes (5): metadata, Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 78 - "services/settings.ts"
Cohesion: 0.13
Nodes (21): bcryptjs, deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), asTheme(), emailChangeIdentifier(), getAccountSettings(), parseEmailChangeIdentifier() (+13 more)

### Community 80 - "auth"
Cohesion: 0.19
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), markRead() (+7 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "prisma.ts"
Cohesion: 0.12
Nodes (12): pool, prisma, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth (+4 more)

### Community 84 - "services/settings.ts"
Cohesion: 0.13
Nodes (18): zod, ChooseUsernameSchema, ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES (+10 more)

### Community 85 - "AuthShell"
Cohesion: 0.13
Nodes (17): registerAction(), requestPasswordResetAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, OnboardingPage() (+9 more)

### Community 86 - "services/media.ts"
Cohesion: 0.11
Nodes (27): Access levels, getRemovedPostMediaAction(), HiddenPhotos(), State, env(), envNumber(), formatBytes(), isMediaConfigured() (+19 more)

### Community 87 - "next-auth"
Cohesion: 0.22
Nodes (8): Cleanup, Evidence and retention, Removed media and evidence (#103), next-auth, next-auth/jwt, JWT, Session, User

### Community 88 - "(main)/layout.tsx"
Cohesion: 0.26
Nodes (10): updateThemeAction(), MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications() (+2 more)

### Community 89 - "Button"
Cohesion: 0.15
Nodes (19): lucide-react, Error(), metadata, metadata, VerifyEmailPage(), Error(), ResendVerification(), BlockButton() (+11 more)

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 93 - "account.ts"
Cohesion: 0.15
Nodes (20): metadata, StatusCard(), VerifyPage(), sendVerificationEmail(), estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS (+12 more)

### Community 95 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "next"
Cohesion: 0.09
Nodes (26): next, AuthPrompt(), BrandPanel(), SHOWCASE, Logo(), LogoMark(), CommunityItem, SORTERS (+18 more)

### Community 98 - "post-card.ts"
Cohesion: 0.13
Nodes (24): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+16 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 599 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `search-page-client.tsx`, `services/evidence.ts`, `account-settings.tsx`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `report-sheet.tsx`, `editor-preview.tsx`, `profile-settings.tsx`, `create-event-form.tsx`, `utils.ts`, `styleguide-client.tsx`, `search/query.ts`, `governance-tab.tsx`, `sanitizeRichText`, `post-editor.tsx`, `community-page-client.tsx`, `comment-thread.tsx`, `package.json`, `community-theme.ts`, `notifications-client.tsx`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `cn`, `login-form.tsx`, `actions/auth.ts`, `AuthShell`, `services/media.ts`, `(main)/layout.tsx`, `Button`, `next`, `post-card.ts`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `search-page-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07787246547164267 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `lucide-react`, `search-page-client.tsx`, `services/evidence.ts`, `account-settings.tsx`, `pages-preview.tsx`, `services/moderation.ts`, `report-sheet.tsx`, `editor-preview.tsx`, `profile-settings.tsx`, `react`, `create-event-form.tsx`, `styleguide-client.tsx`, `governance-tab.tsx`, `community-page-client.tsx`, `comment-thread.tsx`, `notifications-client.tsx`, `media-draft-editor.tsx`, `post-editor.tsx`, `profile-settings.tsx`, `cn`, `login-form.tsx`, `actions/auth.ts`, `AuthShell`, `account.ts`, `next`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.059940059940059943 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `lucide-react`, `search-page-client.tsx`, `services/evidence.ts`, `services/posts.ts`, `account-settings.tsx`, `dependencies`, `services/moderation.ts`, `report-sheet.tsx`, `editor-preview.tsx`, `[name]/moderation/page.tsx`, `profile-settings.tsx`, `react`, `search.test.ts`, `auth`, `utils.ts`, `styleguide-client.tsx`, `governance-tab.tsx`, `sanitizeRichText`, `post-editor.tsx`, `community-page-client.tsx`, `comment-thread.tsx`, `loadSettings`, `fixtures.ts`, `suggest/route.ts`, `package.json`, `notifications-client.tsx`, `result.ts`, `profile-settings.tsx`, `cn`, `login-form.tsx`, `actions/auth.ts`, `postPath`, `auth`, `AuthShell`, `(main)/layout.tsx`, `Button`, `account.ts`, `[...missing]/page.tsx`, `post-card.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10195035460992907 - nodes in this community are weakly interconnected._