# Graph Report - arel_social-109  (2026-12-15)

## Corpus Check
- 633 files · ~294,201 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .toml 1, .prisma 1)

## Summary
- 4021 nodes · 14557 edges · 114 communities (99 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 141 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `839c8d68`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- notifications-client.tsx
- mobile/package.json
- actions/auth.ts
- composer.test.tsx
- components/app-shell.tsx
- sidebar.tsx
- theme/theme-provider.tsx
- web/package.json
- prisma.ts
- devDependencies
- comment-item.tsx
- env
- useTheme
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
- web/src/components/post/post-card.tsx
- graphify skill (/graphify trigger)
- prisma.ts
- post-editor.tsx
- data-export.ts
- theme.ts
- rate-limit.ts
- actions/moderation.ts
- link-previews.test.ts
- errorMessage
- media-worker.ts
- app/layout.tsx
- services/notifications.ts
- api-v1.test.ts
- password-strength.ts
- username-rules.test.ts
- [...missing]/page.tsx
- validations/media.ts
- services/posts.ts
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
- utils.ts
- community-page-client.tsx
- @tiptap/extension-heading
- [id]/page.tsx
- scripts
- services/media.ts
- actions/media.ts
- next-auth.d.ts
- services/mobile-auth.ts
- postPath
- cn
- client.test.ts
- auth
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
- privacy/page.tsx
- lucide-react
- apiOk
- metro.config.js
- rich-text-content.tsx
- scripts
- src/api.ts
- actions/blocks.ts
- UploadTransport
- completeUpload
- Session
- scripts
- mobile/tsconfig.json
- jest
- mobile/AGENTS.md
- [username]/page.tsx
- zod@catalog:
- env.d.ts
- create-event-form.tsx
- report-sheet.tsx
- link-preview-store.ts
- ref_node_crypto

## God Nodes (most connected - your core abstractions)
1. `cn()` - 174 edges
2. `Button()` - 151 edges
3. `ok()` - 104 edges
4. `fail()` - 100 edges
5. `useTheme()` - 95 edges
6. `Text()` - 91 edges
7. `lucide-react` - 89 edges
8. `auth` - 86 edges
9. `react-native` - 78 edges
10. `useSession()` - 75 edges

## Surprising Connections (you probably didn't know these)
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → apps/web/src/types/next-auth.d.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (114 total, 15 thin omitted)

### Community 0 - "notifications-client.tsx"
Cohesion: 0.05
Nodes (96): blockFileAction(), searchEvidenceAction(), removePostAction(), reviewPlatformReportAction(), BlockButton(), BlockedNotice(), Comment, CommentsTab() (+88 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (95): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+87 more)

### Community 2 - "actions/auth.ts"
Cohesion: 0.06
Nodes (65): FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), toVerificationForm(), signIn, signOut (+57 more)

### Community 3 - "composer.test.tsx"
Cohesion: 0.09
Nodes (20): expo-image-picker@~58.0.10, ComposeScreen(), loadPicker(), PickedFile, pickPhotos(), PickResult, toPicked(), TYPES_BY_EXTENSION (+12 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.07
Nodes (61): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+53 more)

### Community 5 - "sidebar.tsx"
Cohesion: 0.17
Nodes (18): apply(), draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+10 more)

### Community 6 - "theme/theme-provider.tsx"
Cohesion: 0.08
Nodes (31): react-native-svg@15.16.0, AppLayout(), TabsLayout(), Logo(), LogoMark(), AppShell(), ShellContext, NAV_ITEMS (+23 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (70): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1 (+62 more)

### Community 8 - "prisma.ts"
Cohesion: 0.10
Nodes (45): deleteComment(), getPostComments(), reportComment(), scene(), block(), setup(), setup(), setup() (+37 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "comment-item.tsx"
Cohesion: 0.06
Nodes (40): react-native-reanimated@4.7.1, CommentBody(), CommentItem, CommentThreadContext, Burst, DOUBLE_TAP_MS, DoubleTapUpvote(), UpvoteBurst() (+32 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.05
Nodes (75): CloseBar(), Composer(), TitleInput(), DismissButton(), Home(), AuthLayout(), unstable_settings, EditorSpike() (+67 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.09
Nodes (73): ModerationResult, NOT_SIGNED_IN, removalAccess(), requestMediaRelocation(), restrictMedia(), createComment(), findReachableComment(), setCommentSaved() (+65 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "rich-text.tsx"
Cohesion: 0.10
Nodes (33): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+25 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "editor-preview.tsx"
Cohesion: 0.06
Nodes (52): BASE_POST, Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), COMMUNITIES, SKELETONS (+44 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.09
Nodes (40): Media, getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), setLegalHoldAction(), unblockFileAction() (+32 more)

### Community 22 - "services/search.ts"
Cohesion: 0.05
Nodes (69): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, getRequestIp() (+61 more)

### Community 23 - "useSession"
Cohesion: 0.08
Nodes (63): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+55 more)

### Community 24 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (59): rsvpEventAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), UserMenu(), CommentBody() (+51 more)

### Community 26 - "prisma.ts"
Cohesion: 0.08
Nodes (41): SIGNED_OUT, updateThemeAction(), MainLayout(), AccountRateLimited, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+33 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.10
Nodes (37): snapshot(), submit(), createPostAction(), Status, usePostComposer(), reset(), submit(), draftToFormData() (+29 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (32): dynamic, GET(), PRIVATE, DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES (+24 more)

### Community 29 - "theme.ts"
Cohesion: 0.07
Nodes (44): communityThemeStyle(), contrast(), luminance(), css, dark, light, NOT_SHARED, primitives (+36 more)

### Community 30 - "rate-limit.ts"
Cohesion: 0.12
Nodes (21): clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, recordRateLimitHit() (+13 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.12
Nodes (33): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), muteUserAction() (+25 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "errorMessage"
Cohesion: 0.06
Nodes (55): EditProfileScreen(), save(), PostScreen(), PostWithComments(), SORTS, CheckEmail(), resend(), ForgotPassword() (+47 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.21
Nodes (15): failLinkPreview(), DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+7 more)

### Community 35 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 36 - "services/notifications.ts"
Cohesion: 0.10
Nodes (28): getNotificationsAction(), markAllReadAction(), markReadAction(), LoginPage(), metadata, dynamic, generateMetadata(), NotificationsPage() (+20 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.11
Nodes (42): POST, DELETE, PUT, PUT, GET, getHomeFeedPage(), LONG, register() (+34 more)

### Community 38 - "password-strength.ts"
Cohesion: 0.17
Nodes (8): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn

### Community 39 - "username-rules.test.ts"
Cohesion: 0.50
Nodes (4): message(), parse(), RESERVED_USERNAMES, usernameSchema

### Community 42 - "validations/media.ts"
Cohesion: 0.07
Nodes (42): addPhotos(), newId(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+34 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.05
Nodes (63): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), PUT, dynamic, findPost, generateMetadata() (+55 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "schema.ts"
Cohesion: 0.07
Nodes (31): SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks(), inline() (+23 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "schedule-event.tsx"
Cohesion: 0.12
Nodes (24): CreateCommunityScreen(), DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), MONTH, TIME (+16 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.07
Nodes (27): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+19 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "ref_react"
Cohesion: 0.07
Nodes (76): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), requestPasswordResetAction(), resendVerificationEmailAction(), resetPasswordAction(), setPasswordAction(), addRuleAction() (+68 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.08
Nodes (43): appRoot, nextConfig, workspaceRoot, vite@^8.4.2, { databaseUrl, redisUrl }, contentSecurityPolicy(), Env, Header (+35 more)

### Community 54 - "processor.ts"
Cohesion: 0.12
Nodes (21): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime() (+13 more)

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

### Community 61 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.04
Nodes (94): ActionBar(), Context, PostCard, PostEvent(), sharePost(), showsBodyInCard(), PostOptions(), bumpCommentCount() (+86 more)

### Community 62 - "utils.ts"
Cohesion: 0.06
Nodes (45): respondToInviteAction(), sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms (+37 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (71): joinCommunityAction(), leaveCommunityAction(), dynamic, GlobalModerationPage(), metadata, AuthPrompt(), BrandPanel(), SHOWCASE (+63 more)

### Community 65 - "[id]/page.tsx"
Cohesion: 0.50
Nodes (4): metadata, Params, PostRedirectPage(), getPostLocation()

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "services/media.ts"
Cohesion: 0.05
Nodes (68): dynamic, GET(), sameToken(), env(), envNumber(), evidenceRetentionDays(), formatBytes(), isMediaConfigured() (+60 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.10
Nodes (30): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+22 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.10
Nodes (36): POST, POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId() (+28 more)

### Community 77 - "postPath"
Cohesion: 0.21
Nodes (11): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+3 more)

### Community 78 - "cn"
Cohesion: 0.06
Nodes (57): getRemovedPostMediaAction(), EditorPreview(), useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago(), c() (+49 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (42): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+34 more)

### Community 80 - "auth"
Cohesion: 0.05
Nodes (66): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), CommunityActionResult (+58 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.14
Nodes (14): exports, ./api, ./client, ./comments, ./composer, ./design, ./format, ./password-strength (+6 more)

### Community 84 - "storage.ts"
Cohesion: 0.15
Nodes (24): { config, s3 }, origins, getMediaConfig(), MediaStorageConfig, UPLOAD_URL_TTL_SECONDS, bucketName(), Clients, clients() (+16 more)

### Community 85 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (21): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+13 more)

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
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 91 - "client.test.ts"
Cohesion: 0.22
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 92 - "html.ts"
Cohesion: 0.11
Nodes (27): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+19 more)

### Community 94 - "account-settings.tsx"
Cohesion: 0.12
Nodes (28): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), updateProfileAction(), viewerId() (+20 more)

### Community 98 - "privacy/page.tsx"
Cohesion: 0.14
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 100 - "lucide-react"
Cohesion: 0.06
Nodes (43): Error(), PostNotFound(), CommunityNotFound(), Error(), NotFound(), PostNotFound(), SettingsLayout(), UserNotFound() (+35 more)

### Community 103 - "apiOk"
Cohesion: 0.07
Nodes (65): POST, POST, GET, PATCH, POST, POST, GET, GET (+57 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (20): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), Spoiler() (+12 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.05
Nodes (57): PUT, GET, POST, PUT, GET, POST, POST, GET (+49 more)

### Community 109 - "actions/blocks.ts"
Cohesion: 0.20
Nodes (4): colors, roles, TINT_ROLES, WEB_NAME

### Community 113 - "completeUpload"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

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

### Community 122 - "[username]/page.tsx"
Cohesion: 0.10
Nodes (36): PATCH, GET, GET, GET, dynamic, findUser, generateMetadata(), Params (+28 more)

### Community 128 - "create-event-form.tsx"
Cohesion: 0.13
Nodes (17): createEventAction(), EventActionResult, EvidencePreview(), ago(), record(), ModPreview(), u(), addHours() (+9 more)

### Community 135 - "report-sheet.tsx"
Cohesion: 0.12
Nodes (23): getReportOptionsAction(), reportAction(), Choice, ChoiceStep(), DetailsStep(), submit(), OptionRow(), ReportForm() (+15 more)

### Community 136 - "link-preview-store.ts"
Cohesion: 0.22
Nodes (12): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, queueFetch(), Row, toLinkPreviewState(), linkPreviewRateLimit (+4 more)

### Community 137 - "ref_node_crypto"
Cohesion: 0.22
Nodes (8): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1068 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `ref_react` to `create-event-form.tsx`, `notifications-client.tsx`, `components/app-shell.tsx`, `web/package.json`, `report-sheet.tsx`, `ok`, `editor-preview.tsx`, `services/evidence.ts`, `services/search.ts`, `web/src/components/post/post-card.tsx`, `prisma.ts`, `app/layout.tsx`, `services/notifications.ts`, `[...missing]/page.tsx`, `services/posts.ts`, `e2e/fixtures.ts`, `utils.ts`, `community-page-client.tsx`, `[id]/page.tsx`, `actions/media.ts`, `auth`, `account-settings.tsx`, `privacy/page.tsx`, `lucide-react`, `[username]/page.tsx`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `notifications-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.046994125734283215 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `notifications-client.tsx`, `create-event-form.tsx`, `components/app-shell.tsx`, `sidebar.tsx`, `web/package.json`, `report-sheet.tsx`, `rich-text-content.tsx`, `validations/media.ts`, `cn`, `editor-preview.tsx`, `ref_react`, `web/src/components/post/post-card.tsx`, `account-settings.tsx`, `[username]/page.tsx`, `utils.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.029314696175499904 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `create-event-form.tsx`, `notifications-client.tsx`, `app/layout.tsx`, `components/app-shell.tsx`, `sidebar.tsx`, `lucide-react`, `report-sheet.tsx`, `rich-text-content.tsx`, `validations/media.ts`, `ref_react`, `editor-preview.tsx`, `web/src/components/post/post-card.tsx`, `actions/moderation.ts`, `utils.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `actions/auth.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05938037865748709 - nodes in this community are weakly interconnected._