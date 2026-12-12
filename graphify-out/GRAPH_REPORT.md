# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 375 files · ~190,167 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2349 nodes · 8583 edges · 109 communities (89 shown, 20 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 63 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `33d6ae3a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lucide-react
- restrictions-tab.tsx
- services/evidence.ts
- services/posts.ts
- schema.ts
- lucide-react
- pages-preview.tsx
- dependencies
- services/search.ts
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- cn
- ER: Communities & Moderation
- actions/moderation.ts
- ER: Auth & User Profiles
- app-shell.tsx
- NPM Scripts
- post-card.tsx
- services/communities.ts
- profile-settings.tsx
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- evidence-search.tsx
- panel.tsx
- search.test.ts
- auth
- react
- safe-fetch.ts
- media.test.ts
- link-preview-fetcher.ts
- styleguide-client.tsx
- search/query.ts
- fail
- AGENTS.md
- processor.ts
- validations/search.ts
- sanitizeRichText
- upload-client.ts
- ok
- PostCard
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
- validations/media.ts
- media-draft-editor.tsx
- actions/blocks.ts
- services/comments.ts
- post-editor.tsx
- @zxcvbn-ts/language-common
- profile-settings.tsx
- categories.ts
- app/layout.tsx
- cn
- next-auth
- actions/auth.ts
- services/reports.ts
- services/media.ts
- media-worker.ts
- rate-limit.ts
- services/settings.ts
- @prisma/adapter-pg
- [slug]/page.tsx
- @prisma/client@^7.6.0
- preferences-settings.tsx
- prisma.ts
- services/settings.ts
- platform-reports.tsx
- services/media.ts
- next-auth
- (main)/layout.tsx
- EmptyState
- react-dom@^19.3.1
- repository
- rate-limit.test.ts
- password-strength.ts
- ioredis
- format.ts
- Button
- overrides
- post-card.ts
- @tiptap/pm@3.34.0
- prisma/seed.ts
- clsx
- linkifyjs
- nodemailer
- rate-limiter-flexible
- tw-animate-css@^1.4.0
- shadcn@^4.1.1
- @tiptap/starter-kit
- @zxcvbn-ts/core

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 147 edges
3. `react` - 117 edges
4. `lucide-react` - 88 edges
5. `auth` - 84 edges
6. `ok()` - 82 edges
7. `fail()` - 79 edges
8. `next` - 74 edges
9. `guard()` - 67 edges
10. `Chip()` - 65 edges

## Surprising Connections (you probably didn't know these)
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Flow` --references--> `mediaQuota()`  [INFERRED]
  docs/media/README.md → src/lib/media/config.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (109 total, 20 thin omitted)

### Community 0 - "lucide-react"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 1 - "restrictions-tab.tsx"
Cohesion: 0.15
Nodes (31): Comment, CommentsTab(), CommentsTabProps, UserAvatar(), Filter, isRemoved(), Post, PostsTab() (+23 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.08
Nodes (49): Access levels, Evidence and retention, Flow, Removed media and evidence (#103), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result (+41 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.07
Nodes (30): sharp, metadata, Params, PostRedirectPage(), ensureLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, queueFetch() (+22 more)

### Community 4 - "schema.ts"
Cohesion: 0.06
Nodes (52): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), fromPlainText() (+44 more)

### Community 5 - "lucide-react"
Cohesion: 0.11
Nodes (45): lucide-react, checkUsernameAvailability(), chooseUsernameAction(), requestPasswordResetAction(), resetPasswordAction(), ForgotPasswordPage(), metadata, SetPasswordPage() (+37 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.06
Nodes (57): buildMockPosts(), metadata, StyleguidePage(), COMMUNITIES, PostPreview(), ago(), c(), SKELETONS (+49 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (33): dependencies, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, file-type@^22.3.0, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1 (+25 more)

### Community 8 - "services/search.ts"
Cohesion: 0.12
Nodes (26): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+18 more)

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

### Community 15 - "cn"
Cohesion: 0.12
Nodes (30): UserMenu(), MembershipActions(), CommunityPicker(), AccessLog(), more(), NoResults(), Pagination(), ResultList() (+22 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "actions/moderation.ts"
Cohesion: 0.10
Nodes (45): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+37 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "app-shell.tsx"
Cohesion: 0.12
Nodes (29): AppShell(), AppShellProps, Badge(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem, SidebarContent() (+21 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "post-card.tsx"
Cohesion: 0.10
Nodes (30): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, HiddenPhotos(), State, PhotoViewerPost (+22 more)

### Community 22 - "services/communities.ts"
Cohesion: 0.07
Nodes (40): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+32 more)

### Community 23 - "profile-settings.tsx"
Cohesion: 0.14
Nodes (17): SettingsLayout(), MOCK, ACCEPT, DisplayNameCard(), ProfileSettings(), ProfileSettingsData, SaveStep, STEP_LABEL (+9 more)

### Community 27 - "evidence-search.tsx"
Cohesion: 0.12
Nodes (24): blockFileAction(), searchEvidenceAction(), BlockedFiles(), block(), run(), ACCESS_LABEL, EvidenceItem(), act() (+16 more)

### Community 28 - "panel.tsx"
Cohesion: 0.08
Nodes (28): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME, Comment (+20 more)

### Community 29 - "search.test.ts"
Cohesion: 0.18
Nodes (16): dynamic, generateMetadata(), SearchPage(), SearchParams, offsetFor(), pageCountFor(), search(), SearchResults (+8 more)

### Community 30 - "auth"
Cohesion: 0.11
Nodes (33): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+25 more)

### Community 31 - "react"
Cohesion: 0.12
Nodes (22): react, CreateCommunityForm(), nameProblem(), addHours(), CreateEventFormProps, DURATIONS, pad(), toDateValue() (+14 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "media.test.ts"
Cohesion: 0.14
Nodes (35): vitest, getModerationPanel(), reportComment(), reportPost(), setup(), setup(), setup(), invite() (+27 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (19): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+11 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.13
Nodes (28): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+20 more)

### Community 36 - "search/query.ts"
Cohesion: 0.28
Nodes (10): HighlightedText(), escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery() (+2 more)

### Community 37 - "fail"
Cohesion: 0.18
Nodes (34): removalAccess(), requestMediaRelocation(), restrictMedia(), toggleSaveComment(), assignModerator(), deleteCommunity(), deleteRule(), findPendingReport() (+26 more)

### Community 39 - "processor.ts"
Cohesion: 0.10
Nodes (31): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, publicMediaUrl(), displayUrl(), displayVariant() (+23 more)

### Community 41 - "validations/search.ts"
Cohesion: 0.22
Nodes (7): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 42 - "sanitizeRichText"
Cohesion: 0.12
Nodes (19): MONTH, TIME, WEEKDAY, VoteValue, close(), DURATION, emit(), EMPTY (+11 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.15
Nodes (21): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), ImagesCard(), pick(), save(), usePickedImage() (+13 more)

### Community 44 - "ok"
Cohesion: 0.11
Nodes (35): applyProfileImagesAction(), getLinkPreviewAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, findLinkPreview(), LinkPreviewState, toLinkPreviewState() (+27 more)

### Community 45 - "PostCard"
Cohesion: 0.13
Nodes (17): EventsPanel(), handleRsvp(), FeedPost, FeedSort, HomePageClient(), JoinedCommunity, PostComposer(), SORT_OPTIONS (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (46): dynamic, GlobalModerationPage(), metadata, BlockButton(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo (+38 more)

### Community 48 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 49 - "media.test.ts"
Cohesion: 0.15
Nodes (13): makeImageUpload(), deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, goneAvatar(), Kind, renditionKeys() (+5 more)

### Community 50 - "comment-thread.tsx"
Cohesion: 0.10
Nodes (31): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), getReportOptionsAction() (+23 more)

### Community 51 - "loadSettings"
Cohesion: 0.14
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 52 - "session-version.test.ts"
Cohesion: 0.18
Nodes (13): bcryptjs, checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign(), ip() (+5 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (41): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+33 more)

### Community 54 - "suggest/route.ts"
Cohesion: 0.23
Nodes (11): GET(), PRIVATE, STATUS, ServiceErrorCode, communityHits(), inOrder(), postHighlights(), postHits() (+3 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.09
Nodes (22): author, bugs, url, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, class-variance-authority@^0.7.1, @tiptap/extensions@3.34.0, description (+14 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.14
Nodes (21): ModPreview(), u(), combine(), CreateEventForm(), handleSubmit(), CommunityTheme(), Avatar(), AvatarProps (+13 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "notifications-client.tsx"
Cohesion: 0.09
Nodes (30): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), NotificationsPreview(), ago() (+22 more)

### Community 62 - "validations/media.ts"
Cohesion: 0.11
Nodes (17): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, ApplyProfileImagesSchema, CreateUploadInput, CreateUploadSchema, isPurposeEnabled() (+9 more)

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.14
Nodes (22): radix-ui, @tiptap/react, LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+14 more)

### Community 64 - "actions/blocks.ts"
Cohesion: 0.32
Nodes (8): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), useBlock(), run(), blockUser(), unblockUser()

### Community 65 - "services/comments.ts"
Cohesion: 0.22
Nodes (13): isBlockedBetween(), createComment(), deleteComment(), editComment(), findOwnComment(), locationSelect, toLocation(), voteComment() (+5 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.06
Nodes (49): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+41 more)

### Community 68 - "profile-settings.tsx"
Cohesion: 0.18
Nodes (17): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), unstable_update (+9 more)

### Community 69 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 70 - "app/layout.tsx"
Cohesion: 0.19
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 71 - "cn"
Cohesion: 0.14
Nodes (23): useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), Section(), SettingsPreview(), PALETTE, Posts (+15 more)

### Community 72 - "next-auth"
Cohesion: 0.19
Nodes (11): next-auth@5.0.0-beta.32, next-auth, LoginPage(), metadata, dynamic, MyProfilePage(), authConfig, buildNavItems() (+3 more)

### Community 73 - "actions/auth.ts"
Cohesion: 0.14
Nodes (26): completeOnboardingAction(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), setPasswordAction(), handleSubmit() (+18 more)

### Community 74 - "services/reports.ts"
Cohesion: 0.11
Nodes (24): RestrictedAccess, WEAKER, communitySelect, createReport(), getPlatformReports(), getReportOptions(), isCommunityStaff(), itemWhere() (+16 more)

### Community 75 - "services/media.ts"
Cohesion: 0.17
Nodes (19): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+11 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.15
Nodes (23): Cleanup, Jobs, bullmq, variantKeys(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+15 more)

### Community 77 - "rate-limit.ts"
Cohesion: 0.16
Nodes (12): emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, redisClient, registerRateLimit (+4 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.19
Nodes (14): zod, emailChangeIdentifier(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, ChangePasswordSchema (+6 more)

### Community 80 - "[slug]/page.tsx"
Cohesion: 0.31
Nodes (9): dynamic, findPost, generateMetadata(), Params, PostPage(), BlockedNotice(), getPostComments(), getCommunitySummary() (+1 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "prisma.ts"
Cohesion: 0.19
Nodes (12): getMediaHealth(), HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, noBlockWith() (+4 more)

### Community 84 - "services/settings.ts"
Cohesion: 0.13
Nodes (17): metadata, StatusCard(), VerifyPage(), BCRYPT_ROUNDS, verifyEmailToken(), generateVerificationToken(), ChooseUsernameSchema, ForgotPasswordSchema (+9 more)

### Community 85 - "platform-reports.tsx"
Cohesion: 0.27
Nodes (8): reviewPlatformReportAction(), communityChip(), PlatformReports(), decide(), Status, STATUS_LABEL, ActionMessage, PlatformReport

### Community 86 - "services/media.ts"
Cohesion: 0.08
Nodes (27): pool, prisma, dynamic, GET(), sameToken(), env(), envNumber(), evidenceRetentionDays() (+19 more)

### Community 87 - "next-auth"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 88 - "(main)/layout.tsx"
Cohesion: 0.27
Nodes (8): MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), asTheme(), getThemePreference()

### Community 89 - "EmptyState"
Cohesion: 0.21
Nodes (11): Error(), Error(), RulesEditor(), handleAdd(), handleDelete(), move(), ErrorView(), NoPermission() (+3 more)

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 92 - "rate-limit.test.ts"
Cohesion: 0.29
Nodes (7): deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), loginRateLimit, lastToken(), lastEmailToken()

### Community 93 - "password-strength.ts"
Cohesion: 0.39
Nodes (6): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn

### Community 95 - "format.ts"
Cohesion: 0.29
Nodes (5): AGE_BUCKETS, groupByAge(), MONTH_YEAR, SHORT_DATE, NOW

### Community 96 - "Button"
Cohesion: 0.08
Nodes (29): next, ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), ResetPasswordPage() (+21 more)

### Community 97 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 98 - "post-card.ts"
Cohesion: 0.12
Nodes (26): dynamic, findUser, generateMetadata(), Params, UserProfilePage(), findPostCards(), NO_USER, postCardInclude() (+18 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 598 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `restrictions-tab.tsx`, `services/evidence.ts`, `lucide-react`, `pages-preview.tsx`, `dependencies`, `cn`, `actions/moderation.ts`, `app-shell.tsx`, `post-card.tsx`, `profile-settings.tsx`, `evidence-search.tsx`, `panel.tsx`, `styleguide-client.tsx`, `search/query.ts`, `sanitizeRichText`, `upload-client.ts`, `PostCard`, `community-page-client.tsx`, `comment-thread.tsx`, `package.json`, `community-theme.ts`, `notifications-client.tsx`, `media-draft-editor.tsx`, `actions/blocks.ts`, `post-editor.tsx`, `app/layout.tsx`, `cn`, `[slug]/page.tsx`, `platform-reports.tsx`, `(main)/layout.tsx`, `EmptyState`, `Button`, `post-card.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08240794856808883 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `lucide-react`, `restrictions-tab.tsx`, `services/evidence.ts`, `services/posts.ts`, `lucide-react`, `pages-preview.tsx`, `dependencies`, `cn`, `actions/moderation.ts`, `app-shell.tsx`, `post-card.tsx`, `services/communities.ts`, `profile-settings.tsx`, `evidence-search.tsx`, `search.test.ts`, `auth`, `react`, `styleguide-client.tsx`, `ok`, `PostCard`, `community-page-client.tsx`, `comment-thread.tsx`, `loadSettings`, `fixtures.ts`, `suggest/route.ts`, `package.json`, `notifications-client.tsx`, `actions/blocks.ts`, `profile-settings.tsx`, `app/layout.tsx`, `next-auth`, `actions/auth.ts`, `services/reports.ts`, `[slug]/page.tsx`, `services/settings.ts`, `(main)/layout.tsx`, `EmptyState`, `post-card.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07317073170731707 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `lucide-react`, `restrictions-tab.tsx`, `services/evidence.ts`, `lucide-react`, `pages-preview.tsx`, `cn`, `actions/moderation.ts`, `app-shell.tsx`, `post-card.tsx`, `profile-settings.tsx`, `evidence-search.tsx`, `panel.tsx`, `auth`, `react`, `styleguide-client.tsx`, `sanitizeRichText`, `upload-client.ts`, `PostCard`, `community-page-client.tsx`, `comment-thread.tsx`, `community-theme.ts`, `notifications-client.tsx`, `media-draft-editor.tsx`, `post-editor.tsx`, `cn`, `[slug]/page.tsx`, `services/settings.ts`, `platform-reports.tsx`, `EmptyState`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06292966684294024 - nodes in this community are weakly interconnected._