# Graph Report - fix-141  (2026-12-12)

## Corpus Check
- 355 files · ~183,258 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 2286 nodes · 8341 edges · 99 communities (83 shown, 16 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d712aea2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- Chip
- services/evidence.ts
- services/posts.ts
- schema.ts
- account-settings.tsx
- page-skeletons.tsx
- dependencies
- services/search.ts
- devDependencies
- components.json
- env
- compilerOptions
- users
- with
- post-editor.tsx
- communities
- actions/moderation.ts
- users
- categories.ts
- scripts
- sample-content.ts
- CreateEventFormProps
- link-preview-fetcher.ts
- postcss.config.mjs
- graphify skill (/graphify trigger)
- { GET, POST }
- Field
- post-page-client.tsx
- services/blocks.ts
- services/moderation.ts
- actions/posts.ts
- link-previews.test.ts
- media.test.ts
- link-preview.test.ts
- suggest.ts
- post-card.tsx
- react
- AGENTS.md
- keys.ts
- actions/evidence.ts
- app/layout.tsx
- profile-settings.tsx
- link-preview-store.ts
- sanitizeRichText
- e2e-tests
- lib/comments.ts
- auth
- ok
- EvidencePreview
- loadSettings
- services/settings.ts
- fixtures.ts
- overrides
- integration-tests
- package.json
- jobs
- community-theme.ts
- postgres
- ci.yaml
- @aws-sdk/s3-request-presigner
- src/auth.ts
- media-draft-editor.tsx
- toActionState
- rich-text-content.tsx
- PostEditor
- post.ts
- actions/settings.ts
- @prisma/adapter-pg
- @tiptap/extension-superscript
- cn
- search-page-client.tsx
- actions/auth.ts
- react-dom@^19.3.1
- storage.ts
- media-worker.ts
- community-page-client.tsx
- (main)/layout.tsx
- validations/search.ts
- NotificationsClient
- report-sheet.tsx
- eslint.config.mjs
- editor-preview.tsx
- validations.test.ts
- login-form.tsx
- services/media.ts
- Media uploads (#31, #100)
- shadcn@^4.1.1
- search/query.ts
- suggest/route.ts
- @tiptap/extensions
- account.ts
- ioredis
- markdown-content.tsx
- Button
- prisma
- nodemailer
- @tiptap/pm@3.34.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 141 edges
3. `react` - 112 edges
4. `ok()` - 82 edges
5. `auth` - 80 edges
6. `lucide-react` - 79 edges
7. `fail()` - 78 edges
8. `next` - 69 edges
9. `guard()` - 67 edges
10. `Chip()` - 63 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Flow` --references--> `createUpload()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Access levels` --references--> `getRemovedPostMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (99 total, 16 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.11
Nodes (23): Access levels, RestrictedAccess, restrictMedia(), WEAKER, communitySelect, createReport(), getReportOptions(), itemWhere() (+15 more)

### Community 1 - "Chip"
Cohesion: 0.06
Nodes (80): reviewPlatformReportAction(), dynamic, GlobalModerationPage(), Comment, CommentsTab(), CommentsTabProps, BlockedFiles(), ACCESS_LABEL (+72 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.13
Nodes (17): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, accountIds(), Db, EvidenceLogEntry, LogEntry (+9 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.08
Nodes (43): Flow, CommunityPage(), dynamic, Params, SearchParams, attachPostImages(), checkPostImages(), MediaAttachError (+35 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (23): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isRichTextEmpty(), isSafeHref(), MARK_TYPES (+15 more)

### Community 5 - "account-settings.tsx"
Cohesion: 0.17
Nodes (21): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+13 more)

### Community 6 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0 (+27 more)

### Community 8 - "services/search.ts"
Cohesion: 0.11
Nodes (31): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+23 more)

### Community 9 - "devDependencies"
Cohesion: 0.08
Nodes (25): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+17 more)

### Community 10 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "post-editor.tsx"
Cohesion: 0.11
Nodes (28): createPostAction(), BodyRead, Field, PostEditorHandle, PostEditorProps, Status, usePostComposer(), reset() (+20 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "actions/moderation.ts"
Cohesion: 0.09
Nodes (57): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+49 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 20 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "sample-content.ts"
Cohesion: 0.12
Nodes (23): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, h(), i (+15 more)

### Community 23 - "link-preview-fetcher.ts"
Cohesion: 0.18
Nodes (19): isBlockedHash(), sha256Of(), scanBuffer(), linkPreviewKey(), MediaVariants, renditionKey(), fetchLinkPreview(), LinkPreviewDeps (+11 more)

### Community 27 - "Field"
Cohesion: 0.32
Nodes (10): checkUsernameAvailability(), metadata, RegisterPage(), OnboardingForm(), RegisterForm(), Availability, UsernameField(), useUsernameAvailability() (+2 more)

### Community 28 - "post-page-client.tsx"
Cohesion: 0.12
Nodes (25): ModPreview(), u(), CommentComposer(), CreateCommunityForm(), nameProblem(), addHours(), combine(), CreateEventForm() (+17 more)

### Community 29 - "services/blocks.ts"
Cohesion: 0.12
Nodes (23): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+15 more)

### Community 30 - "services/moderation.ts"
Cohesion: 0.10
Nodes (20): CommunityModerationPage(), dynamic, Params, removalAccess(), getModerationContext(), getModeratorScope(), ModerationContext, findPendingReport() (+12 more)

### Community 31 - "actions/posts.ts"
Cohesion: 0.14
Nodes (15): createEventAction(), EventActionResult, CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), Params (+7 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "media.test.ts"
Cohesion: 0.08
Nodes (65): vitest, adapter, globalForPrisma, pool, prisma, isBlockedBetween(), noBlockWith(), createComment() (+57 more)

### Community 34 - "link-preview.test.ts"
Cohesion: 0.20
Nodes (12): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+4 more)

### Community 35 - "suggest.ts"
Cohesion: 0.15
Nodes (23): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+15 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.06
Nodes (64): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+56 more)

### Community 37 - "react"
Cohesion: 0.08
Nodes (35): react, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, EMPTY (+27 more)

### Community 39 - "keys.ts"
Cohesion: 0.16
Nodes (14): sharp@^0.35.6, sharp, publicMediaUrl(), displayUrl(), displayVariant(), MediaVariant, parseVariants(), PUBLIC_DIR (+6 more)

### Community 41 - "actions/evidence.ts"
Cohesion: 0.14
Nodes (20): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+12 more)

### Community 42 - "app/layout.tsx"
Cohesion: 0.15
Nodes (13): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+5 more)

### Community 43 - "profile-settings.tsx"
Cohesion: 0.08
Nodes (41): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+33 more)

### Community 44 - "link-preview-store.ts"
Cohesion: 0.19
Nodes (13): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, queueFetch(), Row, toLinkPreviewState() (+5 more)

### Community 45 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "lib/comments.ts"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 48 - "auth"
Cohesion: 0.14
Nodes (19): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), metadata (+11 more)

### Community 49 - "ok"
Cohesion: 0.10
Nodes (60): CommunityActionResult, dynamic, EvidencePage(), metadata, requestMediaRelocation(), blockUser(), unblockUser(), toggleSaveComment() (+52 more)

### Community 50 - "EvidencePreview"
Cohesion: 0.67
Nodes (3): EvidencePreview(), ago(), record()

### Community 51 - "loadSettings"
Cohesion: 0.19
Nodes (12): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+4 more)

### Community 52 - "services/settings.ts"
Cohesion: 0.07
Nodes (49): bcryptjs, deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage() (+41 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (39): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+31 more)

### Community 54 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.08
Nodes (25): author, bugs, url, next-themes@^0.4.6, @tiptap/react@3.34.0, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, description (+17 more)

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

### Community 62 - "src/auth.ts"
Cohesion: 0.14
Nodes (15): next-auth@5.0.0-beta.32, next-auth, ConfirmEmailPage(), metadata, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch() (+7 more)

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.21
Nodes (15): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+7 more)

### Community 64 - "toActionState"
Cohesion: 0.13
Nodes (18): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), createCommunityAction(), joinCommunityAction(), leaveCommunityAction() (+10 more)

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.24
Nodes (11): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+3 more)

### Community 66 - "PostEditor"
Cohesion: 0.18
Nodes (12): PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), TableTools(), action(), Toolbar() (+4 more)

### Community 67 - "post.ts"
Cohesion: 0.18
Nodes (17): rich(), readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextInline (+9 more)

### Community 68 - "actions/settings.ts"
Cohesion: 0.29
Nodes (11): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), viewerId(), unstable_update, EmailCard() (+3 more)

### Community 71 - "cn"
Cohesion: 0.08
Nodes (38): radix-ui@^1.4.3, radix-ui, useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago() (+30 more)

### Community 72 - "search-page-client.tsx"
Cohesion: 0.13
Nodes (21): AccessLog(), ACTION_LABEL, count(), describe(), LogFilter, text(), EvidenceScreen(), EvidenceSearchResult (+13 more)

### Community 73 - "actions/auth.ts"
Cohesion: 0.16
Nodes (18): completeOnboardingAction(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction(), signIn (+10 more)

### Community 75 - "storage.ts"
Cohesion: 0.10
Nodes (32): { config, s3 }, origins, env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION (+24 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.11
Nodes (23): bullmq, dynamic, GET(), sameToken(), isScannerEnabled(), ScanResult, isMediaConfigured(), getMediaHealth() (+15 more)

### Community 77 - "community-page-client.tsx"
Cohesion: 0.09
Nodes (28): sendInviteAction(), rsvpEventAction(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps (+20 more)

### Community 78 - "(main)/layout.tsx"
Cohesion: 0.29
Nodes (8): updateThemeAction(), MainLayout(), dynamic, HomePage(), ThemePreferenceSync(), getUserCommunities(), asTheme(), getThemePreference()

### Community 79 - "validations/search.ts"
Cohesion: 0.15
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+5 more)

### Community 80 - "NotificationsClient"
Cohesion: 0.19
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago(), n() (+7 more)

### Community 81 - "report-sheet.tsx"
Cohesion: 0.08
Nodes (44): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+36 more)

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "editor-preview.tsx"
Cohesion: 0.12
Nodes (23): Link previews (#104), BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, doc(), MOCK_PHOTO_DRAFTS (+15 more)

### Community 84 - "validations.test.ts"
Cohesion: 0.16
Nodes (14): zod, LoginSchema, passwordSchema(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema (+6 more)

### Community 85 - "login-form.tsx"
Cohesion: 0.27
Nodes (8): LoginPage(), metadata, LoginForm(), GithubIcon(), OAuthButtons(), useFinishSignIn(), loginHref(), safeCallbackUrl()

### Community 86 - "services/media.ts"
Cohesion: 0.07
Nodes (28): pool, prisma, formatBytes(), detectMime(), ProcessedImage, ProcessedRendition, canSee(), checkUploadQuota() (+20 more)

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.12
Nodes (19): Cleanup, Evidence and retention, Health and alerts (#102), Jobs, Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally (+11 more)

### Community 89 - "search/query.ts"
Cohesion: 0.35
Nodes (9): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext() (+1 more)

### Community 90 - "suggest/route.ts"
Cohesion: 0.23
Nodes (11): GET(), PRIVATE, STATUS, ServiceErrorCode, communityHits(), inOrder(), postHighlights(), postHits() (+3 more)

### Community 93 - "account.ts"
Cohesion: 0.14
Nodes (22): metadata, StatusCard(), VerifyPage(), sendVerificationEmail(), estimatePasswordStrength(), passwordStrengthError(), SITE_WORDS, userInputWords() (+14 more)

### Community 95 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "Button"
Cohesion: 0.08
Nodes (42): lucide-react, next, ForgotPasswordPage(), metadata, metadata, ResetPasswordPage(), metadata, VerifyEmailPage() (+34 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 596 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `media.test.ts` to `services/evidence.ts`, `schema.ts`, `devDependencies`, `post-editor.tsx`, `categories.ts`, `services/moderation.ts`, `link-previews.test.ts`, `link-preview.test.ts`, `suggest.ts`, `post-card.tsx`, `keys.ts`, `lib/comments.ts`, `ok`, `services/settings.ts`, `fixtures.ts`, `package.json`, `community-theme.ts`, `community-page-client.tsx`, `validations.test.ts`, `login-form.tsx`, `search/query.ts`, `account.ts`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11375661375661375 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `services/reports.ts`, `Chip`, `services/posts.ts`, `account-settings.tsx`, `dependencies`, `actions/moderation.ts`, `sample-content.ts`, `Field`, `post-page-client.tsx`, `services/blocks.ts`, `services/moderation.ts`, `actions/posts.ts`, `suggest.ts`, `post-card.tsx`, `react`, `app/layout.tsx`, `profile-settings.tsx`, `auth`, `ok`, `loadSettings`, `fixtures.ts`, `package.json`, `src/auth.ts`, `toActionState`, `actions/settings.ts`, `search-page-client.tsx`, `actions/auth.ts`, `community-page-client.tsx`, `validations/search.ts`, `NotificationsClient`, `report-sheet.tsx`, `login-form.tsx`, `suggest/route.ts`, `account.ts`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.06422018348623854 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Chip`, `account-settings.tsx`, `page-skeletons.tsx`, `dependencies`, `post-editor.tsx`, `actions/moderation.ts`, `Field`, `post-page-client.tsx`, `services/blocks.ts`, `post-card.tsx`, `app/layout.tsx`, `profile-settings.tsx`, `package.json`, `community-theme.ts`, `src/auth.ts`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `PostEditor`, `cn`, `search-page-client.tsx`, `community-page-client.tsx`, `(main)/layout.tsx`, `report-sheet.tsx`, `editor-preview.tsx`, `login-form.tsx`, `Button`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13438735177865613 - nodes in this community are weakly interconnected._