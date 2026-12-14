# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 569 files · ~262,437 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3570 nodes · 12791 edges · 127 communities (107 shown, 20 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 116 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e892e438`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- dependencies
- [id].tsx
- ok
- app-shell.tsx
- post-editor.tsx
- actions/evidence.ts
- web/package.json
- integration/media.test.ts
- devDependencies
- schema.ts
- env
- react-native
- users
- with
- GovernanceTab
- communities
- Text
- users
- page-skeletons.tsx
- scripts
- ref_node_crypto
- services/search.ts
- services/evidence.ts
- db.ts
- graphify skill (/graphify trigger)
- ref_react
- post-draft.ts
- data-export.ts
- services/settings.ts
- services/media.ts
- editor-preview.tsx
- safe-fetch.ts
- Button
- devDependencies
- categories.ts
- suggest/route.ts
- api-v1.test.ts
- quick-search.tsx
- services/notifications.ts
- apiOk
- validations/media.ts
- services/posts.ts
- components.json
- link-preview.test.ts
- e2e-tests
- catalog
- session.tsx
- mobile/package.json
- dependencies
- error-view.tsx
- compilerOptions
- e2e/fixtures.ts
- post-card.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- password-strength.ts
- app/layout.tsx
- community-page-client.tsx
- validations/api.ts
- validations/auth.ts
- validations/search.ts
- styleguide-client.tsx
- scripts
- not-found-view.tsx
- media.tsx
- rate-limit.ts
- client/index.ts
- next-auth.d.ts
- with-api.ts
- services/mobile-auth.ts
- theme.ts
- sanitizeRichText
- cn
- client.test.ts
- [name]/page.tsx
- auth
- eslint.config.js
- exports
- upload-client.ts
- useTheme
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- [id]/page.tsx
- URL
- services/moderation.ts
- postcss.config.mjs
- { GET, POST }
- metro.config.js
- loadSettings
- mobile/src/components/post/post-card.tsx
- @expo-google-fonts/bricolage-grotesque
- search/query.ts
- getPostComments
- expo-linking@~58.0.17
- @shopify/flash-list
- rich-text-content.tsx
- scripts
- src/api.ts
- ioredis
- actions/settings.ts
- account.ts
- Session
- scripts
- mobile/tsconfig.json
- jest
- mobile/AGENTS.md
- actions/auth.ts
- post.ts
- env.d.ts
- zod@catalog:
- session-version.ts
- use-link-preview.ts
- micromark-extension-gfm
- expo-splash-screen
- expo-status-bar

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 100 edges
4. `fail()` - 96 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `Text()` - 81 edges
8. `guard()` - 75 edges
9. `next` - 74 edges
10. `Chip()` - 67 edges

## Surprising Connections (you probably didn't know these)
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (127 total, 20 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (90): dynamic, GlobalModerationPage(), metadata, components, previewComponents, Comment, CommentsTab(), CommentsTabProps (+82 more)

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (26): dependencies, expo-device@~58.0.5, expo-font@~58.0.12, expo-image@~58.0.19, expo-router@~58.1.0, expo-secure-store@~58.0.4, expo-system-ui@~58.0.7, expo-video@~58.0.14 (+18 more)

### Community 2 - "[id].tsx"
Cohesion: 0.07
Nodes (29): PostScreen(), SORTS, CommentBar(), send(), failed(), ComposerMode, CommentThreadContext, commentKeys (+21 more)

### Community 3 - "ok"
Cohesion: 0.08
Nodes (67): dynamic, EvidencePage(), metadata, checkPostImages(), getModerationContext(), NO_USER, chooseUsername(), setInitialPassword() (+59 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.09
Nodes (42): CommunitiesPage(), dynamic, metadata, AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink() (+34 more)

### Community 5 - "post-editor.tsx"
Cohesion: 0.09
Nodes (27): LinkPopover(), apply(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+19 more)

### Community 6 - "actions/evidence.ts"
Cohesion: 0.07
Nodes (39): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+31 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (71): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1 (+63 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.06
Nodes (72): adapter, globalForPrisma, pool, prisma, hasBlocked(), getJoinedAmong(), archiveEvidence(), getCommunityPosts() (+64 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (29): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+21 more)

### Community 10 - "schema.ts"
Cohesion: 0.09
Nodes (22): doc, wrap(), blocks(), inline(), markdownToDoc(), paragraph(), BODY_HEADING_LEVEL, MARK_TYPES (+14 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.07
Nodes (50): LEVELS, TEXT_TONE, MenuItem(), Block(), Blocks(), Inline(), InlineLink(), ITALIC (+42 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "GovernanceTab"
Cohesion: 0.11
Nodes (35): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), muteUserAction() (+27 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.10
Nodes (45): CommunitiesScreen(), About(), CommunityHeader(), CommunityScreen(), EventRow(), JoinCallout(), MembershipButton(), SHORT_MONTH (+37 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "ref_node_crypto"
Cohesion: 0.13
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.10
Nodes (32): searchRateLimit, communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+24 more)

### Community 23 - "services/evidence.ts"
Cohesion: 0.14
Nodes (16): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, accountIds(), Db, EvidenceLogEntry, LogEntry (+8 more)

### Community 24 - "db.ts"
Cohesion: 0.15
Nodes (16): vite@^8.4.2, { databaseUrl, redisUrl }, { databaseUrl }, idOf(), pool, query(), verificationTokenFor(), seedEvidence() (+8 more)

### Community 26 - "ref_react"
Cohesion: 0.06
Nodes (94): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), setPasswordAction(), createEventAction(), SetPasswordPage(), handleSubmit(), ChooseUsernamePage() (+86 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.17
Nodes (19): createPostAction(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+11 more)

### Community 28 - "data-export.ts"
Cohesion: 0.06
Nodes (42): dynamic, GET(), PRIVATE, APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension() (+34 more)

### Community 29 - "services/settings.ts"
Cohesion: 0.16
Nodes (22): updateThemeAction(), MainLayout(), ThemePreferenceSync(), sendEmailChangeEmail(), getUserCommunities(), listMobileSessions(), asTheme(), emailChangeIdentifier() (+14 more)

### Community 30 - "services/media.ts"
Cohesion: 0.04
Nodes (83): bullmq@^6.7.13, { config, s3 }, origins, dynamic, GET(), sameToken(), dynamic, metadata (+75 more)

### Community 31 - "editor-preview.tsx"
Cohesion: 0.08
Nodes (35): BASE_POST, draftMedia(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+27 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.05
Nodes (35): appRoot, nextConfig, workspaceRoot, blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress() (+27 more)

### Community 33 - "Button"
Cohesion: 0.15
Nodes (41): InviteCard(), CreateCommunityScreen(), CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit() (+33 more)

### Community 34 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 35 - "categories.ts"
Cohesion: 0.20
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

### Community 36 - "suggest/route.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.10
Nodes (43): POST, POST, DELETE, PATCH, PUT, PUT, GET, getHomeFeedPage() (+35 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.12
Nodes (31): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+23 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.13
Nodes (21): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), dynamic, MyProfilePage() (+13 more)

### Community 41 - "apiOk"
Cohesion: 0.12
Nodes (33): POST, POST, POST, POST, GET, POST, GET, POST (+25 more)

### Community 42 - "validations/media.ts"
Cohesion: 0.12
Nodes (15): ApplyProfileImagesSchema, CreateUploadInput, CreateUploadSchema, LINK_PREVIEW_IMAGE_RULE, LINK_URL_MAX, MEDIA_KINDS, MEDIA_PURPOSES, MediaKind (+7 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.08
Nodes (41): attachPostImages(), MediaAttachError, removePostImages(), replacePostImages(), Cursor, CursorSchema, decodeCursor(), encodeCursor() (+33 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview.test.ts"
Cohesion: 0.20
Nodes (12): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+4 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "session.tsx"
Cohesion: 0.10
Nodes (23): RootLayout(), RootNavigator(), ToastProvider(), onSignedOut(), screenAccess(), OPTIONS, secureTokens, SessionContext (+15 more)

### Community 49 - "mobile/package.json"
Cohesion: 0.11
Nodes (18): @aresocial/shared@workspace:*, expo-constants@~58.0.16, @expo-google-fonts/figtree@^0.4.1, @expo-google-fonts/geist-mono@^0.4.3, expo-haptics@~58.0.8, react-native-screens@~4.31.0, react-native-worklets@0.13.0, @aresocial/shared (+10 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.30
Nodes (13): COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey, USERS, WELCOME_POST (+5 more)

### Community 54 - "post-card.ts"
Cohesion: 0.05
Nodes (62): sharp@^0.35.6, Result, SIGNED_OUT, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult (+54 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.13
Nodes (20): description, devDependencies, eslint@catalog:, @types/mdast@^4.0.4, @types/node@catalog:, typescript@catalog:, typescript-eslint@^8, vitest@catalog: (+12 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "compilerOptions"
Cohesion: 0.11
Nodes (16): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+8 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "password-strength.ts"
Cohesion: 0.15
Nodes (12): loadStrength(), PasswordStrengthState, StrengthModule, loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength (+4 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.17
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (89): UserMenu(), AuthPrompt(), CommentThread(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient() (+81 more)

### Community 64 - "validations/api.ts"
Cohesion: 0.13
Nodes (17): GET, GET, getCommunityId(), getCommunityPostsPage(), checkUsername(), SaveResponse, UsernameAvailability, API_LIMITS (+9 more)

### Community 65 - "validations/auth.ts"
Cohesion: 0.13
Nodes (16): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES (+8 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.16
Nodes (12): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+4 more)

### Community 67 - "styleguide-client.tsx"
Cohesion: 0.06
Nodes (56): EditorPreview(), useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n() (+48 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.25
Nodes (8): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView(), SearchType

### Community 70 - "media.tsx"
Cohesion: 0.15
Nodes (17): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+9 more)

### Community 71 - "rate-limit.ts"
Cohesion: 0.12
Nodes (23): clearRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce() (+15 more)

### Community 72 - "client/index.ts"
Cohesion: 0.06
Nodes (52): DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), PostCard, showsBodyInCard(), ListFooter() (+44 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "with-api.ts"
Cohesion: 0.18
Nodes (13): POST, readJson(), ApiContext, ApiOptions, AuthMode, firstIssue(), HandlerResult, queryObject() (+5 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.08
Nodes (43): POST, POST, AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError, newRefreshToken(), newSession() (+35 more)

### Community 76 - "theme.ts"
Cohesion: 0.07
Nodes (37): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+29 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 78 - "cn"
Cohesion: 0.07
Nodes (42): ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata, RegisterPage(), metadata, StatusCard() (+34 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (41): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+33 more)

### Community 80 - "[name]/page.tsx"
Cohesion: 0.09
Nodes (22): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+14 more)

### Community 81 - "auth"
Cohesion: 0.04
Nodes (84): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction() (+76 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.17
Nodes (12): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+4 more)

### Community 84 - "upload-client.ts"
Cohesion: 0.16
Nodes (20): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), ImagesCard(), pick(), save() (+12 more)

### Community 85 - "useTheme"
Cohesion: 0.08
Nodes (36): CommunitiesButton(), DismissButton(), FeedHeader(), Home(), AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout() (+28 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "[id]/page.tsx"
Cohesion: 0.50
Nodes (4): metadata, Params, PostRedirectPage(), getPostLocation()

### Community 94 - "services/moderation.ts"
Cohesion: 0.07
Nodes (66): getRemovedPostMediaAction(), ModerationResult, NOT_SIGNED_IN, getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit() (+58 more)

### Community 97 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 98 - "loadSettings"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 99 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.11
Nodes (30): CommentBody(), ActionBar(), Context, PostEvent(), sharePost(), useToast(), asDeleted(), bumpCommentCount() (+22 more)

### Community 101 - "search/query.ts"
Cohesion: 0.30
Nodes (9): HighlightedText(), escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery() (+1 more)

### Community 102 - "getPostComments"
Cohesion: 0.60
Nodes (5): blocksOf(), commentSelect(), getComment(), getPostComments(), toCommentData()

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (22): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+14 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.11
Nodes (32): POST, POST, PUT, GET, GET, POST, PUT, getCommunityIdByName() (+24 more)

### Community 112 - "actions/settings.ts"
Cohesion: 0.17
Nodes (18): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+10 more)

### Community 113 - "account.ts"
Cohesion: 0.11
Nodes (30): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), checkRateLimit(), completeOnboarding() (+22 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "actions/auth.ts"
Cohesion: 0.12
Nodes (22): FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction(), resetPasswordAction() (+14 more)

### Community 123 - "post.ts"
Cohesion: 0.12
Nodes (23): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocksText() (+15 more)

### Community 128 - "session-version.ts"
Cohesion: 0.47
Nodes (5): issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign()

### Community 129 - "use-link-preview.ts"
Cohesion: 0.14
Nodes (14): getLinkPreviewAction(), requestLinkPreviewAction(), LinkPreviewLookup, POLL_DELAYS, useLinkPreview(), Health and alerts (#102), Link previews (#104), Media uploads (#31, #100) (+6 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 946 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lucide-react` connect `ref_react` to `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `not-found-view.tsx`, `actions/evidence.ts`, `web/package.json`, `post-editor.tsx`, `rich-text-content.tsx`, `quick-search.tsx`, `cn`, `auth`, `error-view.tsx`, `community-page-client.tsx`, `editor-preview.tsx`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.05171664493698392 - nodes in this community are weakly interconnected._
- **Why does `next` connect `auth` to `Chip`, `ok`, `app-shell.tsx`, `actions/evidence.ts`, `web/package.json`, `ref_react`, `editor-preview.tsx`, `safe-fetch.ts`, `suggest/route.ts`, `quick-search.tsx`, `services/notifications.ts`, `error-view.tsx`, `post-card.ts`, `app/layout.tsx`, `community-page-client.tsx`, `validations/search.ts`, `styleguide-client.tsx`, `not-found-view.tsx`, `cn`, `[name]/page.tsx`, `[...missing]/page.tsx`, `[id]/page.tsx`, `services/moderation.ts`, `loadSettings`, `actions/settings.ts`, `actions/auth.ts`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07692307692307693 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `post-editor.tsx`, `quick-search.tsx`, `actions/evidence.ts`, `rich-text-content.tsx`, `GovernanceTab`, `auth`, `page-skeletons.tsx`, `ref_react`, `app/layout.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `[id].tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06547619047619048 - nodes in this community are weakly interconnected._