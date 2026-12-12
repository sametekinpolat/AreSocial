# Graph Report - fix-148-ux-polish-c6fd13  (2026-12-12)

## Corpus Check
- 374 files · ~189,005 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 2347 nodes · 8570 edges · 103 communities (92 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 63 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `702e570a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- comment-thread.tsx
- Chip
- evidence-search.tsx
- services/posts.ts
- schema.ts
- react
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
- services/moderation.ts
- users
- categories.ts
- scripts
- editor-preview.tsx
- services/evidence.ts
- next
- postcss.config.mjs
- graphify skill (/graphify trigger)
- { GET, POST }
- Button
- validations/search.ts
- media.test.ts
- services/communities.ts
- utils.ts
- safe-fetch.ts
- factories.ts
- link-preview-fetcher.ts
- quick-search.tsx
- post-card.tsx
- search-page-client.tsx
- AGENTS.md
- validations/media.ts
- toActionState
- toast.tsx
- actions/media.ts
- link-preview-store.ts
- sanitizeRichText
- e2e-tests
- community-page-client.tsx
- auth
- ok
- notifications-client.tsx
- loadSettings
- prisma.ts
- fixtures.ts
- overrides
- integration-tests
- package.json
- jobs
- Avatar
- postgres
- ci.yaml
- markdown-content.tsx
- src/auth.ts
- media-draft-editor.tsx
- result.ts
- rich-text-content.tsx
- post-editor.tsx
- password-strength.ts
- processor.ts
- link-previews.test.ts
- rate-limit.test.ts
- cn
- actions/auth.ts
- Media uploads (#31, #100)
- services/reports.ts
- storage.ts
- media-worker.ts
- search/query.ts
- validations.test.ts
- search
- services/notifications.ts
- app-shell.tsx
- eslint.config.mjs
- health.ts
- validations/auth.ts
- AuthShell
- services/media.ts
- next-auth.d.ts
- (main)/layout.tsx
- QuickSearch
- evidence/query.ts
- repository
- rate-limit.ts
- account.ts
- ioredis
- verify/page.tsx
- @prisma/client@^7.6.0
- [...missing]/page.tsx
- blocks.test.ts
- @tiptap/core
- prisma/seed.ts
- @tiptap/extensions
- @zxcvbn-ts/language-common

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 147 edges
3. `react` - 117 edges
4. `lucide-react` - 88 edges
5. `auth` - 84 edges
6. `ok()` - 82 edges
7. `fail()` - 78 edges
8. `next` - 74 edges
9. `guard()` - 67 edges
10. `Chip()` - 65 edges

## Surprising Connections (you probably didn't know these)
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Flow` --references--> `mediaQuota()`  [INFERRED]
  docs/media/README.md → src/lib/media/config.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (103 total, 11 thin omitted)

### Community 0 - "comment-thread.tsx"
Cohesion: 0.12
Nodes (24): reportAction(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+16 more)

### Community 1 - "Chip"
Cohesion: 0.08
Nodes (60): Comment, CommentsTab(), CommentsTabProps, ModLogTab(), NoPermission(), UserAvatar(), Comment, ModerationPanel() (+52 more)

### Community 2 - "evidence-search.tsx"
Cohesion: 0.08
Nodes (43): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+35 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.11
Nodes (31): Flow, CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), metadata, Params (+23 more)

### Community 4 - "schema.ts"
Cohesion: 0.07
Nodes (34): readBody(), postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, linkify(), visit(), blocksText() (+26 more)

### Community 5 - "react"
Cohesion: 0.12
Nodes (45): next-auth, react, checkUsernameAvailability(), chooseUsernameAction(), resetPasswordAction(), SetPasswordPage(), ChooseUsernamePage(), handleSubmit() (+37 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.10
Nodes (33): COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c(), SKELETONS (+25 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (37): dependencies, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^1.7.0 (+29 more)

### Community 8 - "services/search.ts"
Cohesion: 0.10
Nodes (34): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+26 more)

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

### Community 15 - "post-draft.ts"
Cohesion: 0.12
Nodes (30): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+22 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "services/moderation.ts"
Cohesion: 0.06
Nodes (85): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+77 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 20 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (48): Link previews (#104), BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+40 more)

### Community 22 - "services/evidence.ts"
Cohesion: 0.13
Nodes (27): Evidence and retention, dynamic, EvidencePage(), metadata, requestMediaRelocation(), evidenceRetentionDays(), accountIds(), blockMediaHash() (+19 more)

### Community 23 - "next"
Cohesion: 0.10
Nodes (25): next, applyProfileImagesAction(), SettingsLayout(), MOCK, SettingsPreview(), PreferencesSettings(), ACCEPT, DisplayNameCard() (+17 more)

### Community 27 - "Button"
Cohesion: 0.08
Nodes (37): lucide-react, Error(), metadata, metadata, VerifyEmailPage(), PostNotFound(), CommunityNotFound(), Error() (+29 more)

### Community 28 - "validations/search.ts"
Cohesion: 0.14
Nodes (12): GET(), PRIVATE, STATUS, ServiceErrorCode, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams (+4 more)

### Community 29 - "media.test.ts"
Cohesion: 0.16
Nodes (12): makeGlobalModerator(), admin(), enqueue, enqueueRelocate, fakeQueue, Kind, renditionKeys(), Row (+4 more)

### Community 30 - "services/communities.ts"
Cohesion: 0.09
Nodes (32): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+24 more)

### Community 31 - "utils.ts"
Cohesion: 0.18
Nodes (13): class-variance-authority, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, Segment (+5 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "factories.ts"
Cohesion: 0.11
Nodes (40): getPost(), reportComment(), reportPost(), setup(), setup(), setup(), invite(), setup() (+32 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (20): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+12 more)

### Community 35 - "quick-search.tsx"
Cohesion: 0.15
Nodes (21): Fetched, GROUPS, LoadingRows(), QuickSearchProps, Suggestions, useSuggestions(), HighlightSegment, canSuggest() (+13 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.10
Nodes (27): UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort, JoinedCommunity, PostComposer(), SORT_OPTIONS (+19 more)

### Community 37 - "search-page-client.tsx"
Cohesion: 0.23
Nodes (11): NoResults(), Pagination(), ResultList(), SearchPageClient(), go(), submit(), SORT_ICONS, SORT_LABELS (+3 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.09
Nodes (24): sharp@^0.35.6, sharp, mediaIdOfKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+16 more)

### Community 41 - "toActionState"
Cohesion: 0.12
Nodes (27): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+19 more)

### Community 42 - "toast.tsx"
Cohesion: 0.09
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 43 - "actions/media.ts"
Cohesion: 0.11
Nodes (25): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+17 more)

### Community 44 - "link-preview-store.ts"
Cohesion: 0.19
Nodes (13): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, queueFetch(), Row, toLinkPreviewState() (+5 more)

### Community 45 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "community-page-client.tsx"
Cohesion: 0.09
Nodes (47): AuthPrompt(), BrandPanel(), SHOWCASE, AboutColumn(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps (+39 more)

### Community 48 - "auth"
Cohesion: 0.19
Nodes (21): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), auth (+13 more)

### Community 49 - "ok"
Cohesion: 0.14
Nodes (43): checkRateLimit(), emailRateLimit, BCRYPT_ROUNDS, blockUser(), createComment(), addRule(), createCommunity(), joinCommunity() (+35 more)

### Community 50 - "notifications-client.tsx"
Cohesion: 0.10
Nodes (25): markReadAction(), EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, matches() (+17 more)

### Community 51 - "loadSettings"
Cohesion: 0.14
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 52 - "prisma.ts"
Cohesion: 0.14
Nodes (18): bcryptjs, vitest, adapter, globalForPrisma, pool, prisma, checkSessionToken(), issueSessionProof() (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (40): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+32 more)

### Community 54 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (26): author, bugs, url, @auth/prisma-adapter@^2.11.1, file-type@^22.3.0, linkifyjs@4.4.0, next-themes@^0.4.6, @tiptap/extension-superscript@3.34.0 (+18 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "Avatar"
Cohesion: 0.19
Nodes (16): CommunityComposer(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+8 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 62 - "src/auth.ts"
Cohesion: 0.18
Nodes (12): LoginPage(), metadata, dynamic, MyProfilePage(), authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch() (+4 more)

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.18
Nodes (17): draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+9 more)

### Community 64 - "result.ts"
Cohesion: 0.10
Nodes (21): zod, blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createEventAction(), EventActionResult, rsvpEventAction() (+13 more)

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.30
Nodes (9): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+1 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.11
Nodes (23): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+15 more)

### Community 67 - "password-strength.ts"
Cohesion: 0.25
Nodes (9): setPasswordAction(), handleSubmit(), estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn (+1 more)

### Community 68 - "processor.ts"
Cohesion: 0.33
Nodes (9): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia(), processMedia() (+1 more)

### Community 69 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 70 - "rate-limit.test.ts"
Cohesion: 0.25
Nodes (8): deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), loginRateLimit, reportUser(), lastToken(), lastEmailToken()

### Community 71 - "cn"
Cohesion: 0.10
Nodes (34): radix-ui@^1.4.3, radix-ui, useDemoVideoUrl(), FeedbackPreview(), ProfilePreview(), PALETTE, Posts, StyleguideClient() (+26 more)

### Community 72 - "actions/auth.ts"
Cohesion: 0.18
Nodes (16): completeOnboardingAction(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction(), signIn (+8 more)

### Community 73 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): Access levels, Cleanup, Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally, Scaling notes, Security model (+1 more)

### Community 74 - "services/reports.ts"
Cohesion: 0.12
Nodes (21): getReportOptionsAction(), reviewPlatformReportAction(), decide(), communitySelect, getReportOptions(), itemWhere(), moderatedCommunity(), NOUN (+13 more)

### Community 75 - "storage.ts"
Cohesion: 0.19
Nodes (17): { config, s3 }, origins, bucketName(), clients(), deleteObjects(), globalForMedia, headUpload(), isNotFoundStatus() (+9 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.15
Nodes (23): Jobs, bullmq, variantKeys(), failLinkPreview(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+15 more)

### Community 77 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 78 - "validations.test.ts"
Cohesion: 0.22
Nodes (10): AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, ChangePasswordSchema, EmailChangeSchema, PreferencesSchema, ProfileSettingsSchema (+2 more)

### Community 79 - "search"
Cohesion: 0.31
Nodes (8): dynamic, generateMetadata(), SearchPage(), SearchParams, offsetFor(), pageCountFor(), search(), parseSearchParams()

### Community 80 - "services/notifications.ts"
Cohesion: 0.27
Nodes (12): getNotificationsAction(), markAllReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), countUnreadNotifications(), listNotifications() (+4 more)

### Community 81 - "app-shell.tsx"
Cohesion: 0.10
Nodes (35): CommunitiesPreview(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+27 more)

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "health.ts"
Cohesion: 0.21
Nodes (7): Health and alerts (#102), dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth

### Community 84 - "validations/auth.ts"
Cohesion: 0.19
Nodes (10): ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES, SetPasswordSchema, usernameSchema (+2 more)

### Community 85 - "AuthShell"
Cohesion: 0.17
Nodes (11): ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage() (+3 more)

### Community 86 - "services/media.ts"
Cohesion: 0.08
Nodes (42): RestrictedAccess, WEAKER, env(), envNumber(), formatBytes(), getMediaConfig(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS (+34 more)

### Community 87 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 88 - "(main)/layout.tsx"
Cohesion: 0.22
Nodes (11): MainLayout(), dynamic, HomePage(), metadata, HomePageClient(), UpcomingEvents(), ThemePreferenceSync(), getUserCommunities() (+3 more)

### Community 89 - "QuickSearch"
Cohesion: 0.50
Nodes (8): QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId(), renderOption()

### Community 90 - "evidence/query.ts"
Cohesion: 0.33
Nodes (5): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, SHA256_PATTERN

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 92 - "rate-limit.ts"
Cohesion: 0.18
Nodes (11): ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, redisClient, registerRateLimit, reportRateLimit (+3 more)

### Community 93 - "account.ts"
Cohesion: 0.36
Nodes (9): chooseUsername(), completeOnboarding(), registerUser(), resendVerificationEmail(), sameUsername(), sendFreshVerificationEmail(), generateVerificationToken(), ip() (+1 more)

### Community 95 - "verify/page.tsx"
Cohesion: 0.60
Nodes (4): metadata, StatusCard(), VerifyPage(), verifyEmailToken()

### Community 98 - "blocks.test.ts"
Cohesion: 0.13
Nodes (24): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+16 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.15
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 600 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `comment-thread.tsx`, `Chip`, `evidence-search.tsx`, `services/posts.ts`, `react`, `dependencies`, `services/moderation.ts`, `editor-preview.tsx`, `services/evidence.ts`, `Button`, `validations/search.ts`, `services/communities.ts`, `quick-search.tsx`, `post-card.tsx`, `search-page-client.tsx`, `toActionState`, `toast.tsx`, `actions/media.ts`, `community-page-client.tsx`, `auth`, `notifications-client.tsx`, `loadSettings`, `fixtures.ts`, `package.json`, `src/auth.ts`, `result.ts`, `actions/auth.ts`, `services/reports.ts`, `search`, `services/notifications.ts`, `app-shell.tsx`, `AuthShell`, `(main)/layout.tsx`, `verify/page.tsx`, `[...missing]/page.tsx`, `blocks.test.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `comment-thread.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11586452762923351 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `comment-thread.tsx`, `Chip`, `evidence-search.tsx`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `services/moderation.ts`, `editor-preview.tsx`, `next`, `Button`, `utils.ts`, `quick-search.tsx`, `post-card.tsx`, `search-page-client.tsx`, `toast.tsx`, `actions/media.ts`, `community-page-client.tsx`, `notifications-client.tsx`, `package.json`, `Avatar`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `cn`, `app-shell.tsx`, `AuthShell`, `(main)/layout.tsx`, `blocks.test.ts`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.08468468468468468 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `comment-thread.tsx`, `Chip`, `evidence-search.tsx`, `react`, `pages-preview.tsx`, `services/moderation.ts`, `editor-preview.tsx`, `next`, `quick-search.tsx`, `post-card.tsx`, `search-page-client.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `Avatar`, `media-draft-editor.tsx`, `post-editor.tsx`, `cn`, `app-shell.tsx`, `AuthShell`, `(main)/layout.tsx`, `verify/page.tsx`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `evidence-search.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07744107744107744 - nodes in this community are weakly interconnected._