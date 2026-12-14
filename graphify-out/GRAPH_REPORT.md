# Graph Report - arel_social-109  (2026-12-15)

## Corpus Check
- 648 files · ~299,504 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .toml 1, .prisma 1)

## Summary
- 4085 nodes · 14913 edges · 141 communities (114 shown, 27 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 146 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e3b078d4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- notifications-client.tsx
- dependencies
- actions/auth.ts
- composer.test.tsx
- components/app-shell.tsx
- post-validation.test.ts
- theme/theme-provider.tsx
- web/package.json
- prisma.ts
- devDependencies
- [id].tsx
- env
- schedule-event.tsx
- users
- with
- ok
- communities
- rich-text.tsx
- users
- editor-preview.tsx
- scripts
- services/evidence.ts
- services/search.ts
- useSession
- validations/media.ts
- graphify skill (/graphify trigger)
- prisma.ts
- post-editor.tsx
- data-export.ts
- theme.ts
- media-worker.ts
- actions/moderation.ts
- link-previews.test.ts
- errorMessage
- services/media.ts
- theme.ts
- loginHref
- api-comments.test.ts
- editor.test.tsx
- api-posts.test.ts
- with-api.ts
- post-editor.tsx
- services/comments.ts
- components.json
- schema.ts
- e2e-tests
- catalog
- schedule-event.tsx
- RichTextDoc
- dependencies
- ref_react
- compilerOptions
- e2e/fixtures.ts
- processor.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- mobile/src/components/post/post-card.tsx
- ref_react
- web/src/components/post/post-card.tsx
- api-v1.test.ts
- profile-settings.tsx
- validations/search.ts
- sample-content.ts
- scripts
- services/media.ts
- editor-extensions.ts
- upload-client.ts
- app/layout.tsx
- validations/api.ts
- validations.test.ts
- services/mobile-auth.ts
- mobile/package.json
- devDependencies
- styleguide-client.tsx
- client.test.ts
- auth
- collect.ts
- eslint.config.js
- exports
- storage.ts
- link-preview-fetcher.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- createApiClient
- client.test.ts
- html.ts
- globals.d.ts
- account-settings.tsx
- postcss.config.mjs
- { GET, POST }
- UploadError
- privacy/page.tsx
- sanitizeRichText
- access-log.tsx
- search/query.ts
- lib/uploads.ts
- withApi
- metro.config.js
- rich-text-content.tsx
- shared/eslint.config.mjs
- scripts
- src/api.ts
- actions/blocks.ts
- post.ts
- [...missing]/page.tsx
- UploadTransport
- @prisma/adapter-pg
- Session
- scripts
- CreateEventFormProps
- mobile/tsconfig.json
- metro.config.js
- jest
- use-link-preview.ts
- mobile/AGENTS.md
- services/posts.ts
- Media uploads (#31, #100)
- enriched-html.tsx
- env.d.ts
- expo-font@~58.0.12
- expo-linking@~58.0.17
- @aresocial/shared@workspace:*
- jose
- rate-limiter-flexible
- react@^19.3.1
- report-sheet.tsx
- react-dom@^19.3.1
- react-markdown
- remark-gfm
- tw-animate-css@^1.4.0
- zod@catalog:

## God Nodes (most connected - your core abstractions)
1. `cn()` - 178 edges
2. `Button()` - 154 edges
3. `ok()` - 108 edges
4. `fail()` - 105 edges
5. `useTheme()` - 98 edges
6. `auth` - 93 edges
7. `lucide-react` - 90 edges
8. `Text()` - 83 edges
9. `react-native` - 80 edges
10. `useSession()` - 78 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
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

## Communities (141 total, 27 thin omitted)

### Community 0 - "notifications-client.tsx"
Cohesion: 0.04
Nodes (99): Comment, CommentsTab(), CommentsTabProps, BlockedFiles(), ACCESS_LABEL, EvidenceItem(), EvidenceSearch(), Form (+91 more)

### Community 1 - "dependencies"
Cohesion: 0.07
Nodes (29): dependencies, expo-dev-client@~58.0.23, expo-device@~58.0.5, @expo-google-fonts/figtree@^0.4.1, expo-haptics@~58.0.8, expo-image@~58.0.19, expo-router@~58.1.0, expo-secure-store@~58.0.4 (+21 more)

### Community 2 - "actions/auth.ts"
Cohesion: 0.04
Nodes (106): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction() (+98 more)

### Community 3 - "composer.test.tsx"
Cohesion: 0.06
Nodes (74): CloseBar(), Composer(), ComposerSkeleton(), ComposeScreen(), EditPost(), NewPost(), TitleInput(), EditorSpike() (+66 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.05
Nodes (79): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+71 more)

### Community 5 - "post-validation.test.ts"
Cohesion: 0.25
Nodes (5): moveById(), content, MEDIA_LIMITS, BODY_LOST_MESSAGE, POST_LIMITS

### Community 6 - "theme/theme-provider.tsx"
Cohesion: 0.10
Nodes (27): AppLayout(), TabsLayout(), OnboardingStart(), Logo(), LogoMark(), AppShell(), ShellContext, NAV_ITEMS (+19 more)

### Community 7 - "web/package.json"
Cohesion: 0.05
Nodes (37): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1 (+29 more)

### Community 8 - "prisma.ts"
Cohesion: 0.08
Nodes (60): adapter, globalForPrisma, pool, prisma, createCommunity(), archiveEvidence(), reportComment(), reportPost() (+52 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (38): devDependencies, dotenv@^17.2.3, eslint@catalog:, @playwright/test@^1.59.1, prisma@^7.6.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog: (+30 more)

### Community 10 - "[id].tsx"
Cohesion: 0.06
Nodes (45): PostScreen(), PostWithComments(), SORTS, CommentBar(), send(), failed(), ComposerMode, CommentBody() (+37 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "schedule-event.tsx"
Cohesion: 0.13
Nodes (23): CreateCommunityScreen(), DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), MONTH, TIME (+15 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.11
Nodes (25): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), reportRateLimit, communitySelect, createReport() (+17 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "rich-text.tsx"
Cohesion: 0.07
Nodes (44): Burst, DOUBLE_TAP_MS, DoubleTapUpvote(), UpvoteBurst(), LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer() (+36 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "editor-preview.tsx"
Cohesion: 0.19
Nodes (21): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SavedLoading() (+13 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.06
Nodes (62): Media, blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction() (+54 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (37): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+29 more)

### Community 23 - "useSession"
Cohesion: 0.07
Nodes (33): SavedComments(), SavedScreen(), Tab, ProfileScreen(), Kit(), Styleguide(), TONES, VARIANTS (+25 more)

### Community 24 - "validations/media.ts"
Cohesion: 0.11
Nodes (21): addPhotos(), newId(), addPhotos(), changeMedia(), setVideo(), toLocal(), pick(), ApplyProfileImagesSchema (+13 more)

### Community 26 - "prisma.ts"
Cohesion: 0.14
Nodes (14): Error(), PostNotFound(), CommunityNotFound(), Error(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound() (+6 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.13
Nodes (28): snapshot(), submit(), createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit() (+20 more)

### Community 28 - "data-export.ts"
Cohesion: 0.08
Nodes (28): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry (+20 more)

### Community 29 - "theme.ts"
Cohesion: 0.08
Nodes (24): AuthLayout(), unstable_settings, RootLayout(), RootNavigator(), OnboardingLayout(), unstable_settings, ToastProvider(), screenAccess() (+16 more)

### Community 30 - "media-worker.ts"
Cohesion: 0.13
Nodes (26): failLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+18 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.07
Nodes (89): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+81 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "errorMessage"
Cohesion: 0.10
Nodes (41): save(), CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register() (+33 more)

### Community 34 - "services/media.ts"
Cohesion: 0.05
Nodes (66): pool, prisma, applyProfileImagesAction(), Result, SIGNED_OUT, dynamic, GET(), sameToken() (+58 more)

### Community 35 - "theme.ts"
Cohesion: 0.07
Nodes (44): communityThemeStyle(), contrast(), luminance(), css, dark, light, NOT_SHARED, primitives (+36 more)

### Community 36 - "loginHref"
Cohesion: 0.31
Nodes (6): dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 37 - "api-comments.test.ts"
Cohesion: 0.15
Nodes (23): DELETE, PUT, PUT, GET, GET, SAVED_PAGE_SIZE, create(), edit() (+15 more)

### Community 38 - "editor.test.tsx"
Cohesion: 0.11
Nodes (18): api(), baseState, fields(), focus(), metrics, Mocked, nativeState(), off (+10 more)

### Community 39 - "api-posts.test.ts"
Cohesion: 0.11
Nodes (20): GET, POST, GET, POST, GET, POST, DELETE, patchJson() (+12 more)

### Community 41 - "with-api.ts"
Cohesion: 0.12
Nodes (21): PATCH, GET, GET, GET, ApiContext, ApiOptions, AuthMode, firstIssue() (+13 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.09
Nodes (32): LinkPopover(), BodyRead, Field, PostEditor(), PostEditorHandle, PostEditorProps, readBody(), TableTools() (+24 more)

### Community 43 - "services/comments.ts"
Cohesion: 0.15
Nodes (26): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+18 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "schema.ts"
Cohesion: 0.10
Nodes (21): apply(), apply(), autolinkDoc(), linkify(), visit(), isRichTextEmpty(), isSafeHref(), MARK_TYPES (+13 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "schedule-event.tsx"
Cohesion: 0.09
Nodes (51): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+43 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.14
Nodes (8): clearTimer(), keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom(), splitForEditor()

### Community 50 - "dependencies"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "ref_react"
Cohesion: 0.07
Nodes (69): checkUsernameAvailability(), chooseUsernameAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, LoginPage(), metadata (+61 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.08
Nodes (42): appRoot, nextConfig, workspaceRoot, vite@^8.4.2, { databaseUrl, redisUrl }, contentSecurityPolicy(), Env, Header (+34 more)

### Community 54 - "processor.ts"
Cohesion: 0.15
Nodes (19): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime() (+11 more)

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

### Community 61 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.04
Nodes (101): ActionBar(), Context, PostCard, PostEvent(), sharePost(), showsBodyInCard(), PostOptions(), confirmDelete() (+93 more)

### Community 62 - "ref_react"
Cohesion: 0.06
Nodes (60): addHours(), combine(), CreateEventForm(), DURATIONS, pad(), toDateValue(), InviteUserForm(), handleSubmit() (+52 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.04
Nodes (99): rsvpEventAction(), dynamic, GlobalModerationPage(), metadata, ModPreview(), u(), UserMenu(), AuthPrompt() (+91 more)

### Community 64 - "api-v1.test.ts"
Cohesion: 0.11
Nodes (32): POST, POST, GET, GET, GET, getCommunityPosts(), getCommunityPostsPage(), getHomeFeedPage() (+24 more)

### Community 65 - "profile-settings.tsx"
Cohesion: 0.08
Nodes (32): SettingsLayout(), MOCK, SettingsPreview(), BlockButton(), BlockedNotice(), PreferencesSettings(), BlockedRow(), BlockedUsersCard() (+24 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.15
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+5 more)

### Community 67 - "sample-content.ts"
Cohesion: 0.12
Nodes (23): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+15 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "services/media.ts"
Cohesion: 0.18
Nodes (8): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn

### Community 70 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (16): @tiptap/core@3.34.0, @tiptap/extension-heading@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, SpoilerMark, @tiptap/core (+8 more)

### Community 71 - "upload-client.ts"
Cohesion: 0.22
Nodes (11): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), save(), run(), useMediaUploads(), unwrap() (+3 more)

### Community 72 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 73 - "validations/api.ts"
Cohesion: 0.12
Nodes (19): GET, PUT, getCommunityId(), checkUsername(), MembershipResponse, UsernameAvailability, VoteResponse, API_LIMITS (+11 more)

### Community 74 - "validations.test.ts"
Cohesion: 0.12
Nodes (18): OnboardingSchema, passwordSchema(), RegisterSchema, SetPasswordSchema, AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema (+10 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.09
Nodes (40): POST, POST, POST, readJson(), escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken() (+32 more)

### Community 76 - "mobile/package.json"
Cohesion: 0.09
Nodes (22): @aresocial/shared@workspace:*, expo-constants@~58.0.16, @expo-google-fonts/bricolage-grotesque@^0.4.2, @expo-google-fonts/geist-mono@^0.4.3, expo-splash-screen@~58.0.15, react@19.3.0, react-native-css-interop@0.2.7, react-native-screens@~4.31.0 (+14 more)

### Community 77 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 78 - "styleguide-client.tsx"
Cohesion: 0.06
Nodes (46): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview() (+38 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (42): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+34 more)

### Community 80 - "auth"
Cohesion: 0.05
Nodes (53): addRuleAction(), CommunityActionResult, joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), sendInviteAction(), dynamic (+45 more)

### Community 81 - "collect.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.20
Nodes (7): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.14
Nodes (14): exports, ./api, ./client, ./comments, ./composer, ./design, ./format, ./password-strength (+6 more)

### Community 84 - "storage.ts"
Cohesion: 0.13
Nodes (25): { config, s3 }, origins, getMediaConfig(), MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS, BucketKind, bucketName() (+17 more)

### Community 85 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (20): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+12 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (24): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, typedRoutes (+16 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 90 - "createApiClient"
Cohesion: 0.25
Nodes (7): blocks(), inline(), markdownToDoc(), paragraph(), RichTextBlock, RichTextListItem, RichTextTableRow

### Community 91 - "client.test.ts"
Cohesion: 0.22
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 92 - "html.ts"
Cohesion: 0.11
Nodes (27): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+19 more)

### Community 94 - "account-settings.tsx"
Cohesion: 0.04
Nodes (82): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createCommunityAction(), respondToInviteAction(), createEventAction(), EventActionResult (+74 more)

### Community 97 - "UploadError"
Cohesion: 0.27
Nodes (10): abortError(), createUploader(), schedule(), step(), tick(), upload(), waitForUpload(), isAbort() (+2 more)

### Community 98 - "privacy/page.tsx"
Cohesion: 0.16
Nodes (14): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+6 more)

### Community 99 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 100 - "access-log.tsx"
Cohesion: 0.33
Nodes (6): AccessLog(), ACTION_LABEL, count(), describe(), text(), DropdownMenuRadioGroup()

### Community 101 - "search/query.ts"
Cohesion: 0.35
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 102 - "lib/uploads.ts"
Cohesion: 0.24
Nodes (8): expo-image-picker@~58.0.10, loadPicker(), pickPhotos(), PickResult, toPicked(), TYPES_BY_EXTENSION, uploader, expo-image-picker

### Community 103 - "withApi"
Cohesion: 0.13
Nodes (33): POST, POST, PATCH, POST, POST, POST, GET, POST (+25 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (20): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), Spoiler() (+12 more)

### Community 106 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.07
Nodes (50): POST, POST, GET, GET, POST, PUT, CommunityPage(), getCommunityIdByName() (+42 more)

### Community 109 - "actions/blocks.ts"
Cohesion: 0.20
Nodes (4): colors, roles, TINT_ROLES, WEB_NAME

### Community 110 - "post.ts"
Cohesion: 0.26
Nodes (13): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), PostMediaInput, BodyFields, CreatePostSchema (+5 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "use-link-preview.ts"
Cohesion: 0.39
Nodes (7): getLinkPreviewAction(), requestLinkPreviewAction(), unwrapPreview(), useLinkPreview(), LINK_PREVIEW_DEBOUNCE_MS, LinkPreviewLookup, lookupLinkPreview()

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "services/posts.ts"
Cohesion: 0.05
Nodes (75): getSavedCommentsAction(), getSavedPostsAction(), setCommentSavedAction(), SIGNED_OUT, metadata, Params, PostRedirectPage(), dynamic (+67 more)

### Community 123 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 124 - "enriched-html.tsx"
Cohesion: 0.33
Nodes (4): react-native-keyboard-controller@1.22.7, EnrichedTextInput, METHODS, react-native-keyboard-controller

### Community 135 - "report-sheet.tsx"
Cohesion: 0.19
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1079 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **27 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `ref_react` to `notifications-client.tsx`, `profile-settings.tsx`, `components/app-shell.tsx`, `app/layout.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `ref_react`, `prisma.ts`, `actions/moderation.ts`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `notifications-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.04425132354410149 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `ref_react` to `notifications-client.tsx`, `profile-settings.tsx`, `components/app-shell.tsx`, `access-log.tsx`, `post-editor.tsx`, `styleguide-client.tsx`, `prisma.ts`, `actions/moderation.ts`, `ref_react`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._
- **Why does `next` connect `ref_react` to `notifications-client.tsx`, `actions/auth.ts`, `components/app-shell.tsx`, `web/package.json`, `devDependencies`, `ok`, `services/evidence.ts`, `prisma.ts`, `actions/moderation.ts`, `services/media.ts`, `loginHref`, `services/comments.ts`, `e2e/fixtures.ts`, `ref_react`, `web/src/components/post/post-card.tsx`, `profile-settings.tsx`, `validations/search.ts`, `sample-content.ts`, `app/layout.tsx`, `auth`, `account-settings.tsx`, `privacy/page.tsx`, `[...missing]/page.tsx`, `services/posts.ts`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `actions/auth.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.039440203562340966 - nodes in this community are weakly interconnected._