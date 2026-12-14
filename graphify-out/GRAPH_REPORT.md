# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 589 files · ~273,452 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3711 nodes · 13304 edges · 132 communities (114 shown, 18 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 127 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `de895f39`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- dependencies
- web/package.json
- ok
- app-shell.tsx
- post-editor.tsx
- services/evidence.ts
- dependencies
- integration/media.test.ts
- devDependencies
- schema.ts
- env
- useTheme
- users
- with
- ok
- communities
- Text
- users
- pages-preview.tsx
- scripts
- evidence-search.tsx
- services/search.ts
- community-screens.test.tsx
- rules-editor.tsx
- graphify skill (/graphify trigger)
- styleguide-client.tsx
- post-draft.ts
- data-export.ts
- editor.test.tsx
- storage.ts
- editor-preview.tsx
- safe-fetch.ts
- Button
- media-worker.ts
- services/reports.ts
- src/auth.ts
- api-v1.test.ts
- quick-search.tsx
- services/settings.ts
- src/api.ts
- post-card.ts
- services/posts.ts
- components.json
- post.ts
- e2e-tests
- catalog
- mobile/src/components/post/post-card.tsx
- mobile/package.json
- dependencies
- Button
- compilerOptions
- e2e/fixtures.ts
- link-preview-fetcher.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- session.tsx
- app/layout.tsx
- community-page-client.tsx
- schedule-event.tsx
- account.ts
- validations/search.ts
- styleguide-client.tsx
- scripts
- not-found-view.tsx
- rich-text.tsx
- rate-limit.ts
- client/index.ts
- next-auth.d.ts
- use-posts.ts
- services/mobile-auth.ts
- theme.ts
- auth
- ref_react
- client.test.ts
- services/communities.ts
- toActionState
- eslint.config.js
- exports
- services/media.ts
- link-metadata.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- validations/auth.ts
- URL
- mail.ts
- postcss.config.mjs
- { GET, POST }
- suggest/route.ts
- loadSettings
- password-strength.ts
- design-tokens.test.ts
- search/query.ts
- next.config.ts
- apiOk
- ioredis
- rich-text-content.tsx
- safe-fetch.ts
- scripts
- [name]/page.tsx
- communities/page.tsx
- error-view.tsx
- ioredis
- (main)/page.tsx
- password-reset.ts
- Session
- scripts
- [name]/posts/route.ts
- mobile/tsconfig.json
- shared/eslint.config.mjs
- jest
- @auth/prisma-adapter
- mobile/AGENTS.md
- nodemailer
- react-markdown
- web/eslint.config.mjs
- env.d.ts
- @tiptap/extension-heading
- shared/eslint.config.mjs
- @zxcvbn-ts/language-common@^4.2.0
- react-native-screens@~4.31.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 100 edges
4. `fail()` - 96 edges
5. `lucide-react` - 88 edges
6. `Text()` - 87 edges
7. `auth` - 86 edges
8. `guard()` - 75 edges
9. `next` - 74 edges
10. `useTheme()` - 67 edges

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

## Communities (132 total, 18 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.06
Nodes (81): reviewPlatformReportAction(), dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps, BlockedFiles() (+73 more)

### Community 1 - "dependencies"
Cohesion: 0.03
Nodes (89): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+81 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (28): @aws-sdk/s3-request-presigner@^3.1188.0, clsx@^2.1.1, file-type@^22.3.0, jose@^6.3.1, rate-limiter-flexible@^10.0.1, react@^19.3.1, remark-gfm@^4.0.1, tailwind-merge@^3.5.0 (+20 more)

### Community 3 - "ok"
Cohesion: 0.14
Nodes (21): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), dynamic, findUser, generateMetadata(), Params (+13 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.08
Nodes (45): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+37 more)

### Community 5 - "post-editor.tsx"
Cohesion: 0.28
Nodes (12): CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), Popover() (+4 more)

### Community 6 - "services/evidence.ts"
Cohesion: 0.13
Nodes (17): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, BucketKind, accountIds(), Db, LogEntry (+9 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, @aresocial/shared@workspace:*, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32 (+30 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.08
Nodes (60): adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), reportComment(), reportPost() (+52 more)

### Community 9 - "devDependencies"
Cohesion: 0.06
Nodes (32): devDependencies, dotenv@^17.2.3, eslint@catalog:, @playwright/test@^1.59.1, prisma@^7.6.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog: (+24 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (32): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks() (+24 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.05
Nodes (61): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, MONTH, TIME, WEEKDAY (+53 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.08
Nodes (81): blockFileAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), setLegalHoldAction(), unblockFileAction(), dynamic (+73 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.10
Nodes (57): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+49 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "pages-preview.tsx"
Cohesion: 0.07
Nodes (52): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), metadata, Params (+44 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "evidence-search.tsx"
Cohesion: 0.08
Nodes (31): getEvidenceLogAction(), searchEvidenceAction(), EvidencePreview(), ago(), record(), ModPreview(), u(), AccessLog() (+23 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (31): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+23 more)

### Community 23 - "community-screens.test.tsx"
Cohesion: 0.14
Nodes (17): CommunitiesScreen(), CreateCommunityScreen(), directoryKey, setCachedMembership(), useCommunities(), useCreateCommunity(), communityKeys, DirectoryView (+9 more)

### Community 24 - "rules-editor.tsx"
Cohesion: 0.13
Nodes (15): addRuleAction(), deleteRuleAction(), BlockButton(), BlockedNotice(), EditableRule, RulesEditor(), handleAdd(), handleDelete() (+7 more)

### Community 26 - "styleguide-client.tsx"
Cohesion: 0.09
Nodes (36): SettingsLayout(), useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), MOCK, SettingsPreview(), PALETTE (+28 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.08
Nodes (36): apply(), createPostAction(), draftMedia(), apply(), Status, usePostComposer(), reset(), submit() (+28 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (28): dynamic, GET(), PRIVATE, DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES (+20 more)

### Community 29 - "editor.test.tsx"
Cohesion: 0.11
Nodes (17): ThemeProvider(), api(), baseState, fields(), focus(), Harness(), metrics, Mocked (+9 more)

### Community 30 - "storage.ts"
Cohesion: 0.15
Nodes (23): { config, s3 }, origins, getMediaConfig(), MediaStorageConfig, UPLOAD_URL_TTL_SECONDS, bucketName(), Clients, clients() (+15 more)

### Community 31 - "editor-preview.tsx"
Cohesion: 0.08
Nodes (52): sendInviteAction(), assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), dismissReportAction(), getRemovedPostMediaAction() (+44 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "Button"
Cohesion: 0.11
Nodes (48): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+40 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.12
Nodes (22): bullmq@^6.7.13, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, DataExportJob (+14 more)

### Community 35 - "services/reports.ts"
Cohesion: 0.09
Nodes (30): communitySelect, createReport(), getPlatformReports(), getReportOptions(), isCommunityStaff(), itemWhere(), moderatedCommunity(), NOUN (+22 more)

### Community 36 - "src/auth.ts"
Cohesion: 0.13
Nodes (23): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), toVerificationForm() (+15 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.08
Nodes (60): POST, PUT, PUT, POST, POST, PUT, POST, PUT (+52 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.15
Nodes (23): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+15 more)

### Community 39 - "services/settings.ts"
Cohesion: 0.15
Nodes (18): MainLayout(), ThemePreferenceSync(), listMobileSessions(), asTheme(), emailChangeIdentifier(), getAccountSettings(), getThemePreference(), parseEmailChangeIdentifier() (+10 more)

### Community 41 - "src/api.ts"
Cohesion: 0.09
Nodes (45): POST, GET, POST, API_STATUS, ApiResult, NO_STORE, respond(), ApiContext (+37 more)

### Community 42 - "post-card.ts"
Cohesion: 0.11
Nodes (22): LinkPopover(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+14 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.06
Nodes (49): EventActionResult, CreatePostState, PostActionResult, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages() (+41 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "post.ts"
Cohesion: 0.21
Nodes (22): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+14 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.04
Nodes (75): CommunitiesButton(), DismissButton(), FeedHeader(), Home(), CommentBody(), CommentThreadContext, MenuItem(), Context (+67 more)

### Community 49 - "mobile/package.json"
Cohesion: 0.06
Nodes (43): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+35 more)

### Community 50 - "dependencies"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "Button"
Cohesion: 0.06
Nodes (83): checkUsernameAvailability(), chooseUsernameAction(), requestPasswordResetAction(), resetPasswordAction(), createCommunityAction(), createEventAction(), ConfirmEmailPage(), metadata (+75 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "link-preview-fetcher.ts"
Cohesion: 0.13
Nodes (24): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, renditionKey() (+16 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.15
Nodes (13): devDependencies, eslint@catalog:, @types/mdast@^4.0.4, @types/node@catalog:, typescript@catalog:, vitest@catalog:, @vitest/coverage-v8@catalog:, eslint (+5 more)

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

### Community 61 - "session.tsx"
Cohesion: 0.11
Nodes (21): expo-secure-store@~58.0.4, RootLayout(), RootNavigator(), ToastProvider(), onSignedOut(), screenAccess(), OPTIONS, secureTokens (+13 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.14
Nodes (12): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+4 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.04
Nodes (108): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), deletePostAction(), updatePostAction(), UserMenu(), AuthPrompt(), BrandPanel() (+100 more)

### Community 64 - "schedule-event.tsx"
Cohesion: 0.22
Nodes (16): DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), useCreateEvent(), addHours(), combine() (+8 more)

### Community 65 - "account.ts"
Cohesion: 0.22
Nodes (13): setPasswordAction(), handleSubmit(), checkRateLimit(), completeOnboarding(), registerUser(), resendVerificationEmail(), sameUsername(), sendFreshVerificationEmail() (+5 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.16
Nodes (12): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+4 more)

### Community 67 - "styleguide-client.tsx"
Cohesion: 0.07
Nodes (46): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), PostPreview() (+38 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "rich-text.tsx"
Cohesion: 0.10
Nodes (33): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+25 more)

### Community 71 - "rate-limit.ts"
Cohesion: 0.06
Nodes (52): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+44 more)

### Community 72 - "client/index.ts"
Cohesion: 0.12
Nodes (21): Reference, CommunitiesResponse, CommunityResponse, CreateCommunityResponse, CreateEventResponse, MembershipResponse, MeResponse, MobileLoginResponse (+13 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "use-posts.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.08
Nodes (45): POST, POST, POST, POST, POST, readJson(), firstIssue(), queryObject() (+37 more)

### Community 76 - "theme.ts"
Cohesion: 0.18
Nodes (14): baseCache, baseColors(), LAYOUT, resolve(), TintRole, BaseRole, ColorScheme, FONTS (+6 more)

### Community 77 - "auth"
Cohesion: 0.25
Nodes (14): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), votePostAction() (+6 more)

### Community 78 - "ref_react"
Cohesion: 0.05
Nodes (56): respondToInviteAction(), Logo(), LogoMark(), components, previewComponents, EMPTY, Filter, FILTERS (+48 more)

### Community 79 - "client.test.ts"
Cohesion: 0.07
Nodes (33): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+25 more)

### Community 80 - "services/communities.ts"
Cohesion: 0.07
Nodes (39): CommunityActionResult, refreshRules(), reorderRulesAction(), CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage() (+31 more)

### Community 81 - "toActionState"
Cohesion: 0.10
Nodes (31): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+23 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.20
Nodes (7): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.04
Nodes (76): RestrictedAccess, WEAKER, env(), envNumber(), evidenceRetentionDays(), formatBytes(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS (+68 more)

### Community 85 - "link-metadata.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "validations/auth.ts"
Cohesion: 0.21
Nodes (10): message(), parse(), ChooseUsernameSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES, ResetPasswordSchema() (+2 more)

### Community 94 - "mail.ts"
Cohesion: 0.26
Nodes (10): deliver(), escapeHtml(), sendEmailChangeEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), lastToken(), lastEmailToken() (+2 more)

### Community 97 - "suggest/route.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 98 - "loadSettings"
Cohesion: 0.20
Nodes (11): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+3 more)

### Community 99 - "password-strength.ts"
Cohesion: 0.25
Nodes (6): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn

### Community 100 - "design-tokens.test.ts"
Cohesion: 0.25
Nodes (5): css, dark, light, NOT_SHARED, primitives

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "next.config.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

### Community 103 - "apiOk"
Cohesion: 0.09
Nodes (40): POST, POST, GET, DELETE, PATCH, GET, GET, POST (+32 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (21): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+13 more)

### Community 106 - "safe-fetch.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "[name]/page.tsx"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 109 - "communities/page.tsx"
Cohesion: 0.40
Nodes (5): GET, CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 110 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 111 - "ioredis"
Cohesion: 0.12
Nodes (22): clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, loginRateLimit, logRedisUnavailableOnce() (+14 more)

### Community 112 - "(main)/page.tsx"
Cohesion: 0.47
Nodes (5): dynamic, HomePage(), metadata, getUserCommunities(), getHomeFeed()

### Community 113 - "password-reset.ts"
Cohesion: 0.11
Nodes (18): pool, prisma, emailRateLimit, passwordResetRateLimit, findAccountByEmail(), hashToken(), PasswordResetLink, requestPasswordReset() (+10 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "[name]/posts/route.ts"
Cohesion: 0.60
Nodes (4): GET, getCommunityId(), getCommunityPostsPage(), CommunityPostsQuerySchema

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 124 - "web/eslint.config.mjs"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 127 - "shared/eslint.config.mjs"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 133 - "react-native-screens@~4.31.0"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 979 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `web/package.json`, `ok`, `app-shell.tsx`, `dependencies`, `ok`, `pages-preview.tsx`, `evidence-search.tsx`, `rules-editor.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `services/reports.ts`, `src/auth.ts`, `quick-search.tsx`, `services/posts.ts`, `app/layout.tsx`, `community-page-client.tsx`, `validations/search.ts`, `styleguide-client.tsx`, `not-found-view.tsx`, `rate-limit.ts`, `auth`, `ref_react`, `services/communities.ts`, `toActionState`, `[...missing]/page.tsx`, `suggest/route.ts`, `loadSettings`, `next.config.ts`, `apiOk`, `error-view.tsx`, `(main)/page.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.062059775366457265 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `Chip`, `web/package.json`, `ok`, `app-shell.tsx`, `post-editor.tsx`, `dependencies`, `evidence-search.tsx`, `rules-editor.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `post-card.ts`, `community-page-client.tsx`, `styleguide-client.tsx`, `not-found-view.tsx`, `rate-limit.ts`, `auth`, `ref_react`, `rich-text-content.tsx`, `error-view.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.03153368370759675 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `ref_react` to `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `post-editor.tsx`, `quick-search.tsx`, `rich-text-content.tsx`, `post-card.ts`, `auth`, `Button`, `pages-preview.tsx`, `evidence-search.tsx`, `rules-editor.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `app/layout.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._