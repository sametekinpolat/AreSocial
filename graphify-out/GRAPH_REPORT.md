# Graph Report - arel_social  (2026-12-13)

## Corpus Check
- 551 files · ~253,007 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3464 nodes · 12207 edges · 133 communities (109 shown, 24 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 107 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `f8090839`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- dependencies
- web/package.json
- ok
- app-shell.tsx
- media-draft-editor.tsx
- fail
- web/package.json
- factories.ts
- devDependencies
- schema.ts
- env
- useTheme
- ER: Content & Interactions
- with
- ok
- ER: Communities & Moderation
- Text
- ER: Auth & User Profiles
- page-skeletons.tsx
- scripts
- health.ts
- services/search.ts
- ref_react
- [username]/page.tsx
- Graphify Skill
- rich-text.tsx
- post-draft.ts
- data-export.ts
- validations.test.ts
- storage.ts
- sample-content.ts
- safe-fetch.ts
- register.tsx
- devDependencies
- categories.ts
- suggest/route.ts
- services/media.ts
- quick-search.tsx
- postPath
- services/comments.ts
- post-editor.tsx
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- session.tsx
- mobile/package.json
- dependencies
- Button
- compilerOptions
- fixtures.ts
- validations/media.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- password-strength.ts
- app/layout.tsx
- web/src/components/post/post-card.tsx
- services/media.ts
- validations/auth.ts
- validations/search.ts
- styleguide-client.tsx
- scripts
- not-found-view.tsx
- media.tsx
- notifications/page.tsx
- post-list.tsx
- src/auth.ts
- collect.ts
- validations/mobile-auth.ts
- theme.ts
- sanitizeRichText
- web/src/components/ui/toast.tsx
- client.test.ts
- [name]/moderation/page.tsx
- services/communities.ts
- shared/eslint.config.mjs
- exports
- actions/media.ts
- resolveCommunityColor
- [...path]/route.ts
- expo
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- (main)/layout.tsx
- URL
- auth
- postcss.config.mjs
- { GET, POST }
- metro.config.js
- loadSettings
- [id].tsx
- prisma/seed.ts
- search/query.ts
- [slug]/page.tsx
- eslint.config.js
- search.test.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- Conventions
- confirm-email/page.tsx
- communities/page.tsx
- ErrorView
- services/mobile-auth.ts
- Session
- scripts
- expo-constants@~58.0.16
- mobile/tsconfig.json
- @expo-google-fonts/geist-mono
- jest
- expo-video
- mobile/AGENTS.md
- expo-web-browser
- react@19.3.0
- react-native-worklets
- env.d.ts
- zod@catalog:
- jose
- react-dom@^19.3.1
- @zxcvbn-ts/core@^4.3.0
- micromark-extension-gfm

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 98 edges
4. `fail()` - 94 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `next` - 74 edges
8. `guard()` - 73 edges
9. `Text()` - 71 edges
10. `Chip()` - 67 edges

## Surprising Connections (you probably didn't know these)
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Reference` --references--> `deviceName()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/providers/session.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (133 total, 24 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (91): dynamic, GlobalModerationPage(), metadata, BlockButton(), BlockedNotice(), EditableRule, RulesEditor(), RulesSettingsClient() (+83 more)

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (24): dependencies, @aresocial/shared@workspace:*, expo-haptics@~58.0.8, expo-image@~58.0.19, expo-linking@~58.0.17, expo-router@~58.1.0, expo-system-ui@~58.0.7, lucide-react-native@^1.90.0 (+16 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (28): @aresocial/shared@workspace:*, @aws-sdk/client-s3@^3.1188.0, file-type@^22.3.0, react@^19.3.1, react-markdown@^10.1.0, remark-gfm@^4.0.1, shadcn@^4.1.1, @tiptap/pm@3.34.0 (+20 more)

### Community 3 - "ok"
Cohesion: 0.08
Nodes (75): removalAccess(), requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, reportRateLimit, createComment(), deleteComment() (+67 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.08
Nodes (47): reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+39 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.18
Nodes (18): draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+10 more)

### Community 6 - "fail"
Cohesion: 0.06
Nodes (63): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+55 more)

### Community 7 - "web/package.json"
Cohesion: 0.05
Nodes (39): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, ioredis@^5.10.1 (+31 more)

### Community 8 - "factories.ts"
Cohesion: 0.09
Nodes (54): adapter, globalForPrisma, pool, prisma, createCommunity(), getHomeFeed(), getPost(), reportComment() (+46 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (38): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks() (+30 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.08
Nodes (47): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, EventTicket(), MONTH, TIME (+39 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.10
Nodes (42): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+34 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.12
Nodes (39): About(), CommunityHeader(), CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, Stat(), TIME (+31 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "health.ts"
Cohesion: 0.13
Nodes (14): dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, Health and alerts (#102) (+6 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "ref_react"
Cohesion: 0.05
Nodes (57): SettingsLayout(), MOCK, SettingsPreview(), components, MarkdownContent(), previewComponents, HiddenPhotos(), State (+49 more)

### Community 24 - "[username]/page.tsx"
Cohesion: 0.47
Nodes (5): dynamic, findUser, generateMetadata(), Params, UserProfilePage()

### Community 26 - "rich-text.tsx"
Cohesion: 0.15
Nodes (21): Block(), Blocks(), Inline(), InlineLink(), ITALIC, Italic(), Mark(), MARK_ORDER (+13 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.14
Nodes (27): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+19 more)

### Community 28 - "data-export.ts"
Cohesion: 0.06
Nodes (39): dynamic, GET(), PRIVATE, dynamic, metadata, PrivacySettingsPage(), DATA_EXPORT_LIMITS, dataExportJobLimits() (+31 more)

### Community 29 - "validations.test.ts"
Cohesion: 0.15
Nodes (14): AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, COMMENT_LIMITS, CommentBodySchema, ChangePasswordSchema (+6 more)

### Community 30 - "storage.ts"
Cohesion: 0.12
Nodes (30): { config, s3 }, origins, env(), envNumber(), getMediaConfig(), MEDIA_RETENTION, MediaStorageConfig, PRIVATE_URL_TTL_SECONDS (+22 more)

### Community 31 - "sample-content.ts"
Cohesion: 0.08
Nodes (36): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+28 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "register.tsx"
Cohesion: 0.14
Nodes (44): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+36 more)

### Community 34 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 35 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 36 - "suggest/route.ts"
Cohesion: 0.13
Nodes (18): registerAction(), requestPasswordResetAction(), resendVerificationEmailAction(), toVerificationForm(), GET(), PRIVATE, STATUS, dynamic (+10 more)

### Community 37 - "services/media.ts"
Cohesion: 0.10
Nodes (25): MAX_IN_FLIGHT_UPLOADS, MediaNotConfiguredError, mediaQuota(), sourceKey(), getModerationContext(), getModeratorScope(), ModerationContext, uploadRateLimit (+17 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.13
Nodes (27): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+19 more)

### Community 39 - "postPath"
Cohesion: 0.18
Nodes (15): markAllReadAction(), markReadAction(), metadata, Params, PostRedirectPage(), markAllRead(), markRead(), update() (+7 more)

### Community 41 - "services/comments.ts"
Cohesion: 0.05
Nodes (114): POST, POST, POST, POST, GET, DELETE, PATCH, PUT (+106 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.07
Nodes (41): applyProfileImagesAction(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+33 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.05
Nodes (58): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction() (+50 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (21): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+13 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "session.tsx"
Cohesion: 0.11
Nodes (21): expo-secure-store@~58.0.4, RootLayout(), RootNavigator(), ToastProvider(), onSignedOut(), screenAccess(), OPTIONS, secureTokens (+13 more)

### Community 49 - "mobile/package.json"
Cohesion: 0.12
Nodes (16): expo-device@~58.0.5, expo-font@~58.0.12, @expo-google-fonts/bricolage-grotesque@^0.4.2, @expo-google-fonts/figtree@^0.4.1, expo-splash-screen@~58.0.15, expo-status-bar@~58.0.6, main, name (+8 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "Button"
Cohesion: 0.08
Nodes (64): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), resetPasswordAction(), ForgotPasswordPage(), metadata, LoginPage(), metadata (+56 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (41): appRoot, nextConfig, workspaceRoot, vite@^8.4.2, { databaseUrl, redisUrl }, contentSecurityPolicy(), Env, Header (+33 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.10
Nodes (30): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, publicMediaUrl(), displayUrl(), displayVariant() (+22 more)

### Community 55 - "env"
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
Cohesion: 0.19
Nodes (8): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn

### Community 62 - "app/layout.tsx"
Cohesion: 0.14
Nodes (12): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+4 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.04
Nodes (107): rsvpEventAction(), UserMenu(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT (+99 more)

### Community 64 - "services/media.ts"
Cohesion: 0.14
Nodes (26): variantKeys(), DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+18 more)

### Community 65 - "validations/auth.ts"
Cohesion: 0.19
Nodes (11): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES (+3 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 67 - "styleguide-client.tsx"
Cohesion: 0.08
Nodes (45): useDemoVideoUrl(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago() (+37 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "media.tsx"
Cohesion: 0.15
Nodes (19): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+11 more)

### Community 71 - "notifications/page.tsx"
Cohesion: 0.29
Nodes (8): getNotificationsAction(), dynamic, generateMetadata(), NotificationsPage(), dynamic, MyProfilePage(), loginHref(), safeCallbackUrl()

### Community 72 - "post-list.tsx"
Cohesion: 0.06
Nodes (53): DismissButton(), Home(), PostScreen(), LoadingCards(), PostList(), commentKeys, vote(), communityKeys (+45 more)

### Community 73 - "src/auth.ts"
Cohesion: 0.23
Nodes (9): logoutAction(), AccountRateLimited, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, signOut (+1 more)

### Community 74 - "collect.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 75 - "validations/mobile-auth.ts"
Cohesion: 0.27
Nodes (8): LoginSchema, deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 76 - "theme.ts"
Cohesion: 0.07
Nodes (37): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+29 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "web/src/components/ui/toast.tsx"
Cohesion: 0.09
Nodes (24): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+16 more)

### Community 79 - "client.test.ts"
Cohesion: 0.06
Nodes (33): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+25 more)

### Community 80 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, generateMetadata(), Params, generateMetadata(), CommunitySettingsPage(), dynamic, generateMetadata() (+3 more)

### Community 81 - "services/communities.ts"
Cohesion: 0.05
Nodes (59): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+51 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.17
Nodes (12): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+4 more)

### Community 84 - "actions/media.ts"
Cohesion: 0.07
Nodes (39): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+31 more)

### Community 85 - "resolveCommunityColor"
Cohesion: 0.30
Nodes (11): communityThemeStyle(), contrast(), luminance(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, hashString(), isHexColor() (+3 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "(main)/layout.tsx"
Cohesion: 0.31
Nodes (8): MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications(), getThemePreference()

### Community 94 - "auth"
Cohesion: 0.14
Nodes (20): setPasswordAction(), CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction() (+12 more)

### Community 97 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 98 - "loadSettings"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 99 - "[id].tsx"
Cohesion: 0.07
Nodes (35): SORTS, CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext, MenuItem() (+27 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "[slug]/page.tsx"
Cohesion: 0.39
Nodes (7): dynamic, findPost, generateMetadata(), Params, PostPage(), getCommunitySummary(), getViewerHandle()

### Community 103 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

### Community 104 - "search.test.ts"
Cohesion: 0.33
Nodes (8): SearchResults, communityNames(), ip(), post(), postTitles(), run(), usernames(), Viewer

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.30
Nodes (9): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+1 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.22
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Conventions"
Cohesion: 0.29
Nodes (7): Authentication, Conventions, Errors, Pagination (infinite scroll), Privacy, Rate limits, Requests and responses

### Community 109 - "confirm-email/page.tsx"
Cohesion: 0.60
Nodes (3): ConfirmEmailPage(), metadata, SessionRefresh()

### Community 110 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 112 - "ErrorView"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 113 - "services/mobile-auth.ts"
Cohesion: 0.03
Nodes (125): FormResult, loginAction(), loginWithGithub(), POST, POST, POST, POST, signIn (+117 more)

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

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 927 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lucide-react` connect `Button` to `Chip`, `web/package.json`, `styleguide-client.tsx`, `app-shell.tsx`, `not-found-view.tsx`, `fail`, `web/package.json`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `confirm-email/page.tsx`, `web/src/components/ui/toast.tsx`, `ErrorView`, `ref_react`, `[username]/page.tsx`, `web/src/components/post/post-card.tsx`, `sample-content.ts`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.049493813273340834 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `Chip`, `web/package.json`, `app-shell.tsx`, `fail`, `web/package.json`, `ok`, `ref_react`, `[username]/page.tsx`, `sample-content.ts`, `suggest/route.ts`, `quick-search.tsx`, `postPath`, `services/posts.ts`, `fixtures.ts`, `app/layout.tsx`, `web/src/components/post/post-card.tsx`, `not-found-view.tsx`, `notifications/page.tsx`, `web/src/components/ui/toast.tsx`, `[name]/moderation/page.tsx`, `services/communities.ts`, `actions/media.ts`, `[...missing]/page.tsx`, `(main)/layout.tsx`, `auth`, `loadSettings`, `[slug]/page.tsx`, `confirm-email/page.tsx`, `ErrorView`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `not-found-view.tsx`, `media-draft-editor.tsx`, `post-editor.tsx`, `confirm-email/page.tsx`, `web/src/components/ui/toast.tsx`, `ok`, `ErrorView`, `ref_react`, `web/src/components/post/post-card.tsx`, `sample-content.ts`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._