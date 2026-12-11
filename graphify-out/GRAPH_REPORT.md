# Graph Report - charming-moser-bd2424  (2026-12-12)

## Corpus Check
- 335 files · ~173,982 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 2179 nodes · 7776 edges · 106 communities (84 shown, 22 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e33e2f4d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- Chip
- styleguide-client.tsx
- services/posts.ts
- schema.ts
- Button
- pages-preview.tsx
- dependencies
- services/search.ts
- devDependencies
- components.json
- env
- compilerOptions
- users
- with
- post-draft.ts
- communities
- account.ts
- users
- report-sheet.tsx
- scripts
- editor-preview.tsx
- create-event-form.tsx
- auth
- postcss.config.mjs
- graphify skill (/graphify trigger)
- { GET, POST }
- auth
- community-page-client.tsx
- blocks.test.ts
- ok
- services/notifications.ts
- link-previews.test.ts
- factories.ts
- src/auth.ts
- suggest.ts
- cn
- react
- AGENTS.md
- keys.ts
- toast.tsx
- [name]/moderation/page.tsx
- validations/media.ts
- storage.ts
- post-media.tsx
- e2e-tests
- rate-limit.ts
- lib/comments.ts
- suggest/route.ts
- processor.ts
- loadSettings
- password-reset.ts
- fixtures.ts
- actions/auth.ts
- integration-tests
- package.json
- jobs
- luminance
- postgres
- ci.yaml
- services/moderation.ts
- session-version.test.ts
- link-previews.test.ts
- actions/blocks.ts
- rich-text-content.tsx
- PostEditor
- overrides
- actions/settings.ts
- link-preview-fetcher.ts
- media-draft-editor.tsx
- actions/reports.ts
- QuickSearch
- CreateEventFormProps
- button.tsx
- services/media.ts
- media-worker.ts
- postPath
- services/settings.ts
- verify/page.tsx
- ThreadContext
- quick-search.tsx
- eslint.config.mjs
- (main)/layout.tsx
- validations/auth.ts
- auth-redirect.ts
- next-auth.d.ts
- Media uploads (#31, #100)
- class-variance-authority
- query.ts
- prisma
- @prisma/adapter-pg
- search.test.ts
- @prisma/client@^7.6.0
- ioredis
- markdown-content.tsx
- confirm-email/page.tsx
- communities/page.tsx
- @tiptap/extension-table
- pg
- shadcn@^4.1.1
- @tiptap/pm@3.34.0
- @tiptap/react
- @zxcvbn-ts/language-common
- NavItem
- ComposerHandle

## God Nodes (most connected - your core abstractions)
1. `cn()` - 168 edges
2. `Button()` - 126 edges
3. `react` - 105 edges
4. `ok()` - 78 edges
5. `fail()` - 75 edges
6. `auth` - 74 edges
7. `lucide-react` - 73 edges
8. `next` - 67 edges
9. `guard()` - 63 edges
10. `Chip()` - 59 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Security model` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
- `Flow` --references--> `updatePost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (106 total, 22 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.13
Nodes (20): communitySelect, createReport(), getPlatformReports(), getReportOptions(), itemWhere(), moderatedCommunity(), NOUN, OPEN (+12 more)

### Community 1 - "Chip"
Cohesion: 0.07
Nodes (75): dynamic, GlobalModerationPage(), BlockedNotice(), EditableRule, RulesEditor(), Comment, CommentsTab(), CommentsTabProps (+67 more)

### Community 2 - "styleguide-client.tsx"
Cohesion: 0.14
Nodes (23): useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), Section(), MOCK, SettingsPreview(), PALETTE (+15 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.08
Nodes (45): Access levels, CreatePostState, PostActionResult, requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, isMediaConfigured() (+37 more)

### Community 4 - "schema.ts"
Cohesion: 0.10
Nodes (35): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, children(), isObj(), isRichTextEmpty() (+27 more)

### Community 5 - "Button"
Cohesion: 0.09
Nodes (59): lucide-react, next, next-auth, ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata (+51 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.22
Nodes (19): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), CommentSkeleton() (+11 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, clsx@^2.1.1, lucide-react@^1.7.0, next@^16.5.1 (+27 more)

### Community 8 - "services/search.ts"
Cohesion: 0.09
Nodes (41): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+33 more)

### Community 9 - "devDependencies"
Cohesion: 0.08
Nodes (26): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+18 more)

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

### Community 15 - "post-draft.ts"
Cohesion: 0.15
Nodes (24): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+16 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "account.ts"
Cohesion: 0.27
Nodes (12): bcryptjs, sendVerificationEmail(), checkRateLimit(), completeOnboarding(), findLoginAccount(), registerUser(), resendVerificationEmail(), sendFreshVerificationEmail() (+4 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-sheet.tsx"
Cohesion: 0.19
Nodes (11): zod, CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS (+3 more)

### Community 20 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.09
Nodes (34): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+26 more)

### Community 22 - "create-event-form.tsx"
Cohesion: 0.15
Nodes (19): createEventAction(), rsvpEventAction(), ModPreview(), u(), EventsPanel(), handleRsvp(), addHours(), combine() (+11 more)

### Community 23 - "auth"
Cohesion: 0.08
Nodes (36): CommunityActionResult, EventActionResult, CommunityPage(), dynamic, Params, SearchParams, findPostCards(), NO_USER (+28 more)

### Community 27 - "auth"
Cohesion: 0.12
Nodes (29): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), addRuleAction() (+21 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (42): AuthPrompt(), BrandPanel(), SHOWCASE, Logo(), LogoMark(), CommunityEvent, CommunityInfo, CommunityPageClientProps (+34 more)

### Community 29 - "blocks.test.ts"
Cohesion: 0.13
Nodes (21): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+13 more)

### Community 30 - "ok"
Cohesion: 0.13
Nodes (51): Evidence and retention, Flow, SIGNED_OUT, removalAccess(), blockUser(), toggleSaveComment(), leaveCommunity(), applyProfileImages() (+43 more)

### Community 31 - "services/notifications.ts"
Cohesion: 0.19
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago(), n() (+7 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "factories.ts"
Cohesion: 0.08
Nodes (55): vitest, HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, noBlockWith() (+47 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.21
Nodes (9): CommunitySettingsPage(), dynamic, Params, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+1 more)

### Community 35 - "suggest.ts"
Cohesion: 0.15
Nodes (20): Fetched, GROUPS, QuickSearchProps, Suggestions, useSuggestions(), HighlightedText(), HighlightSegment, canSuggest() (+12 more)

### Community 36 - "cn"
Cohesion: 0.06
Nodes (66): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, useThread() (+58 more)

### Community 37 - "react"
Cohesion: 0.06
Nodes (46): radix-ui, react, SettingsLayout(), COMMUNITIES, SKELETONS, CommunitiesPageClient(), AboutColumn(), CommunityRule (+38 more)

### Community 39 - "keys.ts"
Cohesion: 0.12
Nodes (23): sharp, publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, MediaVariants, parseVariants() (+15 more)

### Community 41 - "toast.tsx"
Cohesion: 0.15
Nodes (13): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+5 more)

### Community 42 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 43 - "validations/media.ts"
Cohesion: 0.08
Nodes (41): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+33 more)

### Community 44 - "storage.ts"
Cohesion: 0.17
Nodes (20): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+12 more)

### Community 45 - "post-media.tsx"
Cohesion: 0.14
Nodes (17): getRemovedPostMediaAction(), HiddenPhotos(), State, PhotoViewerPost, CarouselArrow(), EXTERNAL, hostOf(), LinkEmbed() (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "rate-limit.ts"
Cohesion: 0.16
Nodes (12): emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, redisClient, registerRateLimit (+4 more)

### Community 48 - "lib/comments.ts"
Cohesion: 0.20
Nodes (7): buildCommentTree(), order(), COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 49 - "suggest/route.ts"
Cohesion: 0.28
Nodes (7): GET(), PRIVATE, STATUS, getRequestIp(), ServiceErrorCode, SearchSuggestions, SuggestParamsSchema

### Community 50 - "processor.ts"
Cohesion: 0.29
Nodes (10): isBlockedHash(), SHA256_PATTERN, sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia() (+2 more)

### Community 51 - "loadSettings"
Cohesion: 0.16
Nodes (14): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+6 more)

### Community 52 - "password-reset.ts"
Cohesion: 0.17
Nodes (17): deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), BCRYPT_ROUNDS, checkPasswordResetToken(), findAccountByEmail(), findResetTarget(), hashToken() (+9 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (36): nextConfig, projectRoot, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env, Header (+28 more)

### Community 54 - "actions/auth.ts"
Cohesion: 0.12
Nodes (23): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction() (+15 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.08
Nodes (25): author, bugs, url, file-type@^22.3.0, rate-limiter-flexible@^10.0.1, @tiptap/core@3.34.0, @zxcvbn-ts/language-en@^4.1.2, description (+17 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/moderation.ts"
Cohesion: 0.11
Nodes (40): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+32 more)

### Community 62 - "session-version.test.ts"
Cohesion: 0.31
Nodes (9): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign(), later(), makePasswordUser() (+1 more)

### Community 63 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 64 - "actions/blocks.ts"
Cohesion: 0.38
Nodes (6): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), useBlock(), run()

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (18): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+10 more)

### Community 66 - "PostEditor"
Cohesion: 0.17
Nodes (16): applyProfileImagesAction(), PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), TableTools(), action() (+8 more)

### Community 67 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 68 - "actions/settings.ts"
Cohesion: 0.20
Nodes (10): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), updateProfileAction(), viewerId(), unstable_update, cancel(), handleSubmit() (+2 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.13
Nodes (20): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+12 more)

### Community 70 - "media-draft-editor.tsx"
Cohesion: 0.13
Nodes (25): LinkPopover(), apply(), Field, PostEditorProps, CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+17 more)

### Community 71 - "actions/reports.ts"
Cohesion: 0.22
Nodes (8): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), PlatformDecision, ReportOptions, ReportTarget

### Community 72 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 74 - "button.tsx"
Cohesion: 0.14
Nodes (13): BlockButton(), InviteUserForm(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+5 more)

### Community 75 - "services/media.ts"
Cohesion: 0.08
Nodes (30): env(), envNumber(), evidenceRetentionDays(), formatBytes(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, mediaQuota() (+22 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.13
Nodes (25): Cleanup, Jobs, Removed media and evidence (#103), bullmq@^6.7.13, bullmq, variantKeys(), enqueueLinkPreview(), enqueueProcessMedia() (+17 more)

### Community 77 - "postPath"
Cohesion: 0.47
Nodes (5): votePostAction(), Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 78 - "services/settings.ts"
Cohesion: 0.14
Nodes (18): asTheme(), emailChangeIdentifier(), getAccountSettings(), parseEmailChangeIdentifier(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema (+10 more)

### Community 79 - "verify/page.tsx"
Cohesion: 0.60
Nodes (4): metadata, StatusCard(), VerifyPage(), verifyEmailToken()

### Community 81 - "quick-search.tsx"
Cohesion: 0.11
Nodes (35): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), SidebarContent() (+27 more)

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "(main)/layout.tsx"
Cohesion: 0.33
Nodes (7): updateThemeAction(), MainLayout(), dynamic, HomePage(), ThemePreferenceSync(), getUserCommunities(), getThemePreference()

### Community 84 - "validations/auth.ts"
Cohesion: 0.15
Nodes (17): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+9 more)

### Community 86 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.10
Nodes (14): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+6 more)

### Community 89 - "query.ts"
Cohesion: 0.22
Nodes (12): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), queryField (+4 more)

### Community 92 - "search.test.ts"
Cohesion: 0.31
Nodes (9): SearchResults, parseSearchParams(), communityNames(), ip(), post(), postTitles(), run(), usernames() (+1 more)

### Community 95 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "confirm-email/page.tsx"
Cohesion: 0.60
Nodes (3): ConfirmEmailPage(), metadata, SessionRefresh()

### Community 97 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 577 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `Chip`, `styleguide-client.tsx`, `Button`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `editor-preview.tsx`, `create-event-form.tsx`, `community-page-client.tsx`, `blocks.test.ts`, `suggest.ts`, `cn`, `toast.tsx`, `validations/media.ts`, `post-media.tsx`, `package.json`, `actions/blocks.ts`, `rich-text-content.tsx`, `media-draft-editor.tsx`, `button.tsx`, `quick-search.tsx`, `(main)/layout.tsx`, `validations/auth.ts`, `confirm-email/page.tsx`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13438735177865613 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `factories.ts` to `Chip`, `devDependencies`, `post-draft.ts`, `account.ts`, `report-sheet.tsx`, `auth`, `community-page-client.tsx`, `ok`, `suggest.ts`, `keys.ts`, `[name]/moderation/page.tsx`, `lib/comments.ts`, `password-reset.ts`, `fixtures.ts`, `package.json`, `session-version.test.ts`, `link-previews.test.ts`, `rich-text-content.tsx`, `button.tsx`, `services/settings.ts`, `validations/auth.ts`, `auth-redirect.ts`, `query.ts`, `search.test.ts`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.06564275194613928 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `Chip`, `services/posts.ts`, `dependencies`, `editor-preview.tsx`, `auth`, `auth`, `community-page-client.tsx`, `blocks.test.ts`, `ok`, `services/notifications.ts`, `src/auth.ts`, `suggest.ts`, `cn`, `react`, `toast.tsx`, `[name]/moderation/page.tsx`, `validations/media.ts`, `suggest/route.ts`, `loadSettings`, `fixtures.ts`, `actions/auth.ts`, `package.json`, `services/moderation.ts`, `actions/blocks.ts`, `actions/reports.ts`, `button.tsx`, `postPath`, `verify/page.tsx`, `quick-search.tsx`, `confirm-email/page.tsx`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `styleguide-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14039408866995073 - nodes in this community are weakly interconnected._