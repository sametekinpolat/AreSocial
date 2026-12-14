# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 570 files · ~264,002 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3576 nodes · 12826 edges · 142 communities (116 shown, 26 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 118 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `19802640`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- dependencies
- [id].tsx
- ok
- app-shell.tsx
- post-editor.tsx
- services/evidence.ts
- dependencies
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
- cn
- useSession
- graphify skill (/graphify trigger)
- lucide-react
- post-draft.ts
- data-export.ts
- services/settings.ts
- services/media.ts
- editor-preview.tsx
- safe-fetch.ts
- Button
- devDependencies
- media-worker.ts
- services/result.ts
- api-v1.test.ts
- quick-search.tsx
- services/notifications.ts
- with-api.ts
- post-card.ts
- services/posts.ts
- components.json
- link-preview.test.ts
- e2e-tests
- catalog
- src/api.ts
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
- password-strength.ts
- app/layout.tsx
- community-page-client.tsx
- web/package.json
- storage.ts
- validations/search.ts
- styleguide-client.tsx
- scripts
- not-found-view.tsx
- rich-text.tsx
- rate-limit.ts
- schedule-event.tsx
- next-auth.d.ts
- use-posts.ts
- services/mobile-auth.ts
- theme.ts
- sanitizeRichText
- ref_react
- client.test.ts
- services/moderation.ts
- toActionState
- eslint.config.js
- exports
- validations/media.ts
- src/format.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- [id]/page.tsx
- URL
- services/reports.ts
- postcss.config.mjs
- { GET, POST }
- metro.config.js
- loadSettings
- mobile/src/components/post/post-card.tsx
- @expo-google-fonts/bricolage-grotesque
- search/query.ts
- services/comments.ts
- expo-linking@~58.0.17
- media-draft-editor.tsx
- rich-text-content.tsx
- safe-fetch.ts
- scripts
- [name]/page.tsx
- services/blocks.ts
- search.test.ts
- ioredis
- web/src/components/ui/toast.tsx
- account.ts
- Session
- scripts
- src/auth.ts
- mobile/tsconfig.json
- loginHref
- jest
- validations/mobile-auth.ts
- mobile/AGENTS.md
- actions/auth.ts
- confirm-email/page.tsx
- web/eslint.config.mjs
- env.d.ts
- communities/page.tsx
- shared/eslint.config.mjs
- @expo-google-fonts/figtree
- use-link-preview.ts
- @expo-google-fonts/geist-mono
- react-native-screens@~4.31.0
- react-native-worklets
- clsx
- react-markdown
- tailwind-merge
- @tiptap/core
- expo-splash-screen
- @zxcvbn-ts/language-common@^4.2.0
- mdast-util-gfm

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
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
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

## Communities (142 total, 26 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (89): InviteUserForm(), InviteUserFormProps, Comment, CommentsTab(), CommentsTabProps, GovernanceTabProps, Moderator, Perms (+81 more)

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (24): dependencies, expo-constants@~58.0.16, expo-device@~58.0.5, expo-font@~58.0.12, expo-haptics@~58.0.8, expo-image@~58.0.19, expo-router@~58.1.0, expo-secure-store@~58.0.4 (+16 more)

### Community 2 - "[id].tsx"
Cohesion: 0.06
Nodes (42): CommunityScreen(), PostScreen(), PostWithComments(), SORTS, resend(), submit(), submit(), submit() (+34 more)

### Community 3 - "ok"
Cohesion: 0.10
Nodes (61): CommunityActionResult, removalAccess(), checkRateLimit(), passwordResetRateLimit, chooseUsername(), resendVerificationEmail(), setInitialPassword(), addRule() (+53 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.09
Nodes (41): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+33 more)

### Community 5 - "post-editor.tsx"
Cohesion: 0.12
Nodes (22): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+14 more)

### Community 6 - "services/evidence.ts"
Cohesion: 0.07
Nodes (55): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+47 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (36): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0 (+28 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.07
Nodes (63): adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), createCommunity(), deletePost() (+55 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (35): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks() (+27 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.09
Nodes (35): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, LEVELS, TEXT_TONE, ButtonProps (+27 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "GovernanceTab"
Cohesion: 0.11
Nodes (40): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+32 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.10
Nodes (46): About(), CommunityHeader(), EventRow(), InviteCard(), MembershipButton(), SHORT_MONTH, SORTS, Stat() (+38 more)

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
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.10
Nodes (38): searchRateLimit, searchSuggestRateLimit, communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll() (+30 more)

### Community 23 - "cn"
Cohesion: 0.06
Nodes (40): CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+32 more)

### Community 24 - "useSession"
Cohesion: 0.12
Nodes (25): CommunitiesScreen(), JoinCallout(), CreateCommunityScreen(), OnboardingStart(), CommunityCard, FormScreen(), directoryKey, setCachedMembership() (+17 more)

### Community 26 - "lucide-react"
Cohesion: 0.07
Nodes (63): checkUsernameAvailability(), chooseUsernameAction(), resetPasswordAction(), ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata (+55 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.15
Nodes (24): createPostAction(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData(), EMPTY_DRAFT (+16 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (34): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+26 more)

### Community 29 - "services/settings.ts"
Cohesion: 0.13
Nodes (21): MainLayout(), ThemePreferenceSync(), RAISE_SESSION_VERSION, asTheme(), emailChangeIdentifier(), getThemePreference(), OnboardingSchema, RegisterSchema (+13 more)

### Community 30 - "services/media.ts"
Cohesion: 0.09
Nodes (29): dynamic, GET(), sameToken(), env(), envNumber(), evidenceRetentionDays(), formatBytes(), isMediaConfigured() (+21 more)

### Community 31 - "editor-preview.tsx"
Cohesion: 0.11
Nodes (24): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+16 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+12 more)

### Community 33 - "Button"
Cohesion: 0.23
Nodes (25): CheckEmail(), ForgotPassword(), SignIn(), Register(), Offline(), ChooseUsername(), OnboardingDetails(), SetPassword() (+17 more)

### Community 34 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 35 - "media-worker.ts"
Cohesion: 0.13
Nodes (27): variantKeys(), failLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+19 more)

### Community 36 - "services/result.ts"
Cohesion: 0.12
Nodes (16): createEventAction(), EventActionResult, handleSubmit(), findLinkPreview(), toLinkPreviewState(), announcementBody(), createEvent(), getLinkPreviewState() (+8 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.09
Nodes (51): POST, DELETE, PATCH, PUT, GET, POST, PUT, GET (+43 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.13
Nodes (27): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+19 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.20
Nodes (17): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, GET(), PRIVATE, dynamic, generateMetadata() (+9 more)

### Community 41 - "with-api.ts"
Cohesion: 0.08
Nodes (54): POST, POST, POST, GET, POST, POST, PUT, GET (+46 more)

### Community 42 - "post-card.ts"
Cohesion: 0.11
Nodes (25): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, sourceKey() (+17 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.09
Nodes (37): CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), handleDelete(), ensureLinkPreview(), attachPostImages() (+29 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview.test.ts"
Cohesion: 0.23
Nodes (10): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_TEXT_LIMITS, LinkMetadata, NAMED (+2 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "src/api.ts"
Cohesion: 0.05
Nodes (56): RootLayout(), RootNavigator(), ToastProvider(), RsvpState, setCachedRsvp(), postKeys, onSignedOut(), screenAccess() (+48 more)

### Community 49 - "mobile/package.json"
Cohesion: 0.12
Nodes (16): @aresocial/shared@workspace:*, expo-status-bar@~58.0.6, expo-video@~58.0.14, react@19.3.0, @shopify/flash-list@~2.3.3, zod@catalog:, @aresocial/shared, react (+8 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "Button"
Cohesion: 0.08
Nodes (34): respondToInviteAction(), Error(), metadata, StatusCard(), VerifyPage(), Error(), BlockButton(), BlockedNotice() (+26 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (26): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, renditionKey() (+18 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.14
Nodes (18): description, devDependencies, eslint@catalog:, @types/mdast@^4.0.4, @types/node@catalog:, typescript@catalog:, vitest@catalog:, @vitest/coverage-v8@catalog: (+10 more)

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
Cohesion: 0.17
Nodes (9): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+1 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (92): rsvpEventAction(), dynamic, GlobalModerationPage(), metadata, UserMenu(), AuthPrompt(), BrandPanel(), AboutColumn() (+84 more)

### Community 64 - "web/package.json"
Cohesion: 0.07
Nodes (26): @aws-sdk/client-s3@^3.1188.0, nodemailer@^10.6.5, rate-limiter-flexible@^10.0.1, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/pm@3.34.0, @tiptap/starter-kit@3.34.0 (+18 more)

### Community 65 - "storage.ts"
Cohesion: 0.17
Nodes (22): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+14 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.14
Nodes (12): GET(), PRIVATE, STATUS, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema (+4 more)

### Community 67 - "styleguide-client.tsx"
Cohesion: 0.07
Nodes (46): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), ModPreview(), u() (+38 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "rich-text.tsx"
Cohesion: 0.08
Nodes (41): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+33 more)

### Community 71 - "rate-limit.ts"
Cohesion: 0.13
Nodes (21): apiRateLimit, clearRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit (+13 more)

### Community 72 - "schedule-event.tsx"
Cohesion: 0.13
Nodes (24): DAY, DURATIONS, ScheduleEventScreen(), MONTH, TIME, WEEKDAY, useCreateEvent(), addHours() (+16 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "use-posts.ts"
Cohesion: 0.16
Nodes (20): CommunitiesButton(), DismissButton(), FeedHeader(), Home(), ListFooter(), LoadingCards(), PostList(), findLoadedPost() (+12 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.10
Nodes (37): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+29 more)

### Community 76 - "theme.ts"
Cohesion: 0.07
Nodes (37): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+29 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 78 - "ref_react"
Cohesion: 0.06
Nodes (47): SettingsLayout(), MOCK, SettingsPreview(), SHOWCASE, Logo(), LogoMark(), CommunityRule, PhotoViewerPost (+39 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (40): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, Adding an endpoint, Authentication, Conventions (+32 more)

### Community 80 - "services/moderation.ts"
Cohesion: 0.10
Nodes (22): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, AssignedModerator, findUserByUsername() (+14 more)

### Community 81 - "toActionState"
Cohesion: 0.08
Nodes (41): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), createCommunityAction(), joinCommunityAction(), leaveCommunityAction() (+33 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

### Community 83 - "exports"
Cohesion: 0.17
Nodes (12): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+4 more)

### Community 84 - "validations/media.ts"
Cohesion: 0.07
Nodes (43): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+35 more)

### Community 85 - "src/format.ts"
Cohesion: 0.14
Nodes (19): SIZES, communityThemeStyle(), contrast(), luminance(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, hashString() (+11 more)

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
Cohesion: 0.47
Nodes (5): metadata, Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 94 - "services/reports.ts"
Cohesion: 0.06
Nodes (45): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), requestMediaRelocation(), RestrictedAccess, restrictMedia() (+37 more)

### Community 97 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 98 - "loadSettings"
Cohesion: 0.14
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 99 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.20
Nodes (18): useToast(), asDeleted(), bumpCommentCount(), patchComment(), useAddComment(), useDeleteComment(), set(), useVoteComment() (+10 more)

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "services/comments.ts"
Cohesion: 0.08
Nodes (46): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), PUT (+38 more)

### Community 104 - "media-draft-editor.tsx"
Cohesion: 0.18
Nodes (17): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+9 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (20): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), Spoiler() (+12 more)

### Community 106 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "[name]/page.tsx"
Cohesion: 0.17
Nodes (14): generateMetadata(), CommunityPage(), dynamic, generateMetadata(), Params, SearchParams, CommunitySettingsPage(), dynamic (+6 more)

### Community 109 - "services/blocks.ts"
Cohesion: 0.17
Nodes (16): dynamic, findUser, generateMetadata(), Params, UserProfilePage(), visiblePostWhere, BlockedUser, hasBlocked() (+8 more)

### Community 110 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 112 - "web/src/components/ui/toast.tsx"
Cohesion: 0.17
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 113 - "account.ts"
Cohesion: 0.08
Nodes (35): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), registerRateLimit (+27 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "src/auth.ts"
Cohesion: 0.27
Nodes (8): dynamic, HomePage(), metadata, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, getUserCommunities()

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "loginHref"
Cohesion: 0.31
Nodes (6): dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "validations/mobile-auth.ts"
Cohesion: 0.27
Nodes (8): LoginSchema, deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "actions/auth.ts"
Cohesion: 0.14
Nodes (21): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction() (+13 more)

### Community 123 - "confirm-email/page.tsx"
Cohesion: 0.43
Nodes (5): ConfirmEmailPage(), metadata, SessionRefresh(), confirmEmailChange(), parseEmailChangeIdentifier()

### Community 124 - "web/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): eslintConfig, eslint-config-next@^16.5.1, eslint-config-next

### Community 126 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 127 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 129 - "use-link-preview.ts"
Cohesion: 0.20
Nodes (9): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+1 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 949 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lucide-react` connect `lucide-react` to `web/package.json`, `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `not-found-view.tsx`, `services/evidence.ts`, `dependencies`, `media-draft-editor.tsx`, `post-editor.tsx`, `rich-text-content.tsx`, `services/blocks.ts`, `ref_react`, `web/src/components/ui/toast.tsx`, `Button`, `cn`, `confirm-email/page.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.051274362818590706 - nodes in this community are weakly interconnected._
- **Why does `next` connect `lucide-react` to `Chip`, `ok`, `app-shell.tsx`, `services/evidence.ts`, `dependencies`, `GovernanceTab`, `cn`, `editor-preview.tsx`, `safe-fetch.ts`, `services/result.ts`, `quick-search.tsx`, `services/notifications.ts`, `services/posts.ts`, `Button`, `app/layout.tsx`, `community-page-client.tsx`, `web/package.json`, `validations/search.ts`, `not-found-view.tsx`, `ref_react`, `services/moderation.ts`, `toActionState`, `validations/media.ts`, `[...missing]/page.tsx`, `[id]/page.tsx`, `services/reports.ts`, `loadSettings`, `services/comments.ts`, `[name]/page.tsx`, `services/blocks.ts`, `search.test.ts`, `src/auth.ts`, `loginHref`, `actions/auth.ts`, `confirm-email/page.tsx`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `post-editor.tsx`, `quick-search.tsx`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `ref_react`, `GovernanceTab`, `web/src/components/ui/toast.tsx`, `Button`, `page-skeletons.tsx`, `lucide-react`, `app/layout.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `[id].tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05764145954521417 - nodes in this community are weakly interconnected._