# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 504 files · ~231,488 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3182 nodes · 10940 edges · 124 communities (112 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 93 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `6572e919`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- editor-extensions.ts
- ImagesCard
- app-shell.tsx
- web/src/components/ui/toast.tsx
- fail
- web/package.json
- factories.ts
- devDependencies
- schema.ts
- env
- Text
- ER: Content & Interactions
- with
- ok
- ER: Communities & Moderation
- services/media.ts
- ER: Auth & User Profiles
- page-skeletons.tsx
- scripts
- Media uploads (#31, #100)
- services/search.ts
- ref_react
- blocks.test.ts
- Graphify Skill
- api-docs.test.ts
- editor-preview.tsx
- data-export.ts
- auth
- storage.ts
- sample-content.ts
- safe-fetch.ts
- register.tsx
- services/reports.ts
- api-v1.test.ts
- password-reset.test.ts
- web/src/components/ui/button.tsx
- quick-search.tsx
- services/notifications.ts
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- session.tsx
- styleguide-client.tsx
- actions/settings.ts
- Button
- compilerOptions
- fixtures.ts
- keys.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- rate-limit.ts
- app/layout.tsx
- community-page-client.tsx
- prisma.ts
- upload-client.ts
- validations/search.ts
- search.test.ts
- scripts
- not-found-view.tsx
- loadSettings
- services/blocks.ts
- queue.ts
- next-auth.d.ts
- password-strength.ts
- services/mobile-auth.ts
- collect.ts
- sanitizeRichText
- media.test.ts
- client.test.ts
- theme/theme-provider.tsx
- services/communities.ts
- shared/eslint.config.mjs
- with-api.ts
- categories.ts
- theme.ts
- link-preview-fetcher.ts
- expo
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- lib/comments.ts
- URL
- ok
- postcss.config.mjs
- { GET, POST }
- src/api.ts
- validations/media.ts
- post.ts
- prisma/seed.ts
- search/query.ts
- mobile/src/components/auth/password-input.tsx
- markdown-content.tsx
- services/settings.ts
- rich-text-content.tsx
- confirm-email/page.tsx
- scripts
- Mobile sign-in sessions
- validations/mobile-auth.ts
- mail.ts
- (main)/layout.tsx
- ioredis
- validations/auth.ts
- ErrorView
- PostPreview
- mobile/tsconfig.json
- jest
- EvidenceScreen
- mobile/AGENTS.md
- suggest/route.ts
- env.d.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 95 edges
4. `fail()` - 91 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `next` - 74 edges
8. `guard()` - 70 edges
9. `Chip()` - 67 edges
10. `prisma` - 56 edges

## Surprising Connections (you probably didn't know these)
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (124 total, 12 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.08
Nodes (71): dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps, HiddenPhotos(), ModLogTab() (+63 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.04
Nodes (70): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-device@~58.0.5 (+62 more)

### Community 2 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (15): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, postBodyExtensions(), SpoilerMark, @tiptap/core (+7 more)

### Community 3 - "ImagesCard"
Cohesion: 0.26
Nodes (12): applyProfileImagesAction(), addPhotos(), changeMedia(), setVideo(), toLocal(), ImagesCard(), pick(), save() (+4 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.07
Nodes (52): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+44 more)

### Community 5 - "web/src/components/ui/toast.tsx"
Cohesion: 0.08
Nodes (33): CommentComposer(), addHours(), combine(), CreateEventForm(), DURATIONS, pad(), toDateValue(), EditableRule (+25 more)

### Community 6 - "fail"
Cohesion: 0.08
Nodes (57): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+49 more)

### Community 7 - "web/package.json"
Cohesion: 0.05
Nodes (56): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1 (+48 more)

### Community 8 - "factories.ts"
Cohesion: 0.13
Nodes (36): reportComment(), setup(), setup(), setup(), invite(), setup(), input(), ALL_PERMISSIONS (+28 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.08
Nodes (28): normalizeLinkUrl(), PostEventInfo, PostMedia, PostPhoto, PostVideo, autolinkDoc(), linkify(), visit() (+20 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "Text"
Cohesion: 0.12
Nodes (34): Home(), Kit(), Styleguide(), TONES, VARIANTS, Avatar(), SIZES, ButtonProps (+26 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.08
Nodes (68): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+60 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "services/media.ts"
Cohesion: 0.08
Nodes (32): dynamic, GET(), sameToken(), dynamic, metadata, PrivacySettingsPage(), env(), envNumber() (+24 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+1 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "ref_react"
Cohesion: 0.06
Nodes (42): SettingsLayout(), LEVELS, TEXT_TONE, InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator (+34 more)

### Community 24 - "blocks.test.ts"
Cohesion: 0.13
Nodes (23): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+15 more)

### Community 26 - "api-docs.test.ts"
Cohesion: 0.09
Nodes (20): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+12 more)

### Community 27 - "editor-preview.tsx"
Cohesion: 0.11
Nodes (31): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, Section(), apply(), PostVideoPlayer() (+23 more)

### Community 28 - "data-export.ts"
Cohesion: 0.10
Nodes (16): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry (+8 more)

### Community 29 - "auth"
Cohesion: 0.06
Nodes (54): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), createCommunityAction() (+46 more)

### Community 30 - "storage.ts"
Cohesion: 0.18
Nodes (19): { config, s3 }, origins, bucketName(), clients(), globalForMedia, headUpload(), isNotFoundStatus(), listObjects() (+11 more)

### Community 31 - "sample-content.ts"
Cohesion: 0.11
Nodes (26): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+18 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "register.tsx"
Cohesion: 0.17
Nodes (37): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+29 more)

### Community 34 - "services/reports.ts"
Cohesion: 0.10
Nodes (29): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, createReport(), getPlatformReports() (+21 more)

### Community 35 - "api-v1.test.ts"
Cohesion: 0.16
Nodes (20): GET, getHomeFeedPage(), register(), signUp(), Call, ctx(), errorCode(), freshIp() (+12 more)

### Community 36 - "password-reset.test.ts"
Cohesion: 0.13
Nodes (18): metadata, StatusCard(), VerifyPage(), sendPasswordResetEmail(), verifyEmailToken(), checkSessionToken(), issueSessionProof(), JwtEvent (+10 more)

### Community 37 - "web/src/components/ui/button.tsx"
Cohesion: 0.06
Nodes (43): BlockButton(), BlockedNotice(), AccessLog(), ACTION_LABEL, count(), describe(), text(), BlockedFiles() (+35 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.13
Nodes (27): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+19 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.10
Nodes (29): getNotificationsAction(), markAllReadAction(), markReadAction(), LoginPage(), metadata, dynamic, generateMetadata(), NotificationsPage() (+21 more)

### Community 41 - "with-api.ts"
Cohesion: 0.11
Nodes (38): checkUsernameAvailability(), POST, POST, POST, GET, GET, GET, POST (+30 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.10
Nodes (28): LinkPopover(), BodyRead, Field, PostEditor(), PostEditorHandle, PostEditorProps, TableTools(), action() (+20 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.08
Nodes (42): metadata, Params, PostRedirectPage(), requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, ensureLinkPreview() (+34 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (17): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.09
Nodes (21): allowBuilds, esbuild, msgpackr-extract, prisma, @prisma/engines, nodemailer, catalog, eslint (+13 more)

### Community 48 - "session.tsx"
Cohesion: 0.08
Nodes (24): expo-secure-store@~58.0.4, @tanstack/react-query@^5.108.7, RootLayout(), RootNavigator(), Offline(), OnboardingStart(), ToastProvider(), onSignedOut() (+16 more)

### Community 49 - "styleguide-client.tsx"
Cohesion: 0.07
Nodes (42): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), MOCK, SettingsPreview() (+34 more)

### Community 50 - "actions/settings.ts"
Cohesion: 0.18
Nodes (16): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+8 more)

### Community 51 - "Button"
Cohesion: 0.08
Nodes (64): ForgotPasswordPage(), metadata, metadata, OnboardingPage(), SetPasswordPage(), ChooseUsernamePage(), handleSubmit(), metadata (+56 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "keys.ts"
Cohesion: 0.13
Nodes (20): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, sourceKey() (+12 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.06
Nodes (44): dependencies, linkifyjs@catalog:, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2, description, devDependencies (+36 more)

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

### Community 61 - "rate-limit.ts"
Cohesion: 0.12
Nodes (23): apiRateLimit, clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce() (+15 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (77): COMMUNITIES, SKELETONS, UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT (+69 more)

### Community 64 - "prisma.ts"
Cohesion: 0.16
Nodes (9): getMediaHealth(), HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, ip() (+1 more)

### Community 65 - "upload-client.ts"
Cohesion: 0.11
Nodes (28): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+20 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 67 - "search.test.ts"
Cohesion: 0.33
Nodes (8): SearchResults, communityNames(), ip(), post(), postTitles(), run(), usernames(), Viewer

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "loadSettings"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 71 - "services/blocks.ts"
Cohesion: 0.26
Nodes (10): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), BlockedUser, blockUser(), isBlockedBetween(), unblockUser() (+2 more)

### Community 72 - "queue.ts"
Cohesion: 0.09
Nodes (41): bullmq@^6.7.13, variantKeys(), fetchLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia() (+33 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "password-strength.ts"
Cohesion: 0.28
Nodes (4): estimatePasswordStrength(), SITE_WORDS, userInputWords(), zxcvbn

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.10
Nodes (38): POST, POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId() (+30 more)

### Community 76 - "collect.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "media.test.ts"
Cohesion: 0.17
Nodes (10): admin(), enqueue, enqueueRelocate, fakeQueue, Kind, renditionKeys(), Row, store (+2 more)

### Community 79 - "client.test.ts"
Cohesion: 0.13
Nodes (19): ApiRequestError, createApiClient(), accessToken(), post(), read(), refresh(), request(), send() (+11 more)

### Community 80 - "theme/theme-provider.tsx"
Cohesion: 0.20
Nodes (14): AppLayout(), AuthLayout(), OnboardingLayout(), CommunityTheme(), cssVars(), Theme, ThemeContext, ThemeProvider() (+6 more)

### Community 81 - "services/communities.ts"
Cohesion: 0.06
Nodes (48): addRuleAction(), CommunityActionResult, joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), sendInviteAction(), CommunityModerationPage() (+40 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.18
Nodes (6): { defineConfig }, expoConfig, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "with-api.ts"
Cohesion: 0.20
Nodes (11): ApiContext, ApiOptions, AuthMode, firstIssue(), HandlerResult, queryObject(), RouteContext, run() (+3 more)

### Community 84 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 85 - "theme.ts"
Cohesion: 0.06
Nodes (50): colors, roles, TINT_ROLES, WEB_NAME, communityThemeStyle(), contrast(), luminance(), css (+42 more)

### Community 86 - "link-preview-fetcher.ts"
Cohesion: 0.24
Nodes (13): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), MediaRejectedError, processImage() (+5 more)

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "lib/comments.ts"
Cohesion: 0.20
Nodes (7): buildCommentTree(), order(), COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 94 - "ok"
Cohesion: 0.07
Nodes (61): chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction() (+53 more)

### Community 97 - "src/api.ts"
Cohesion: 0.12
Nodes (22): Reference, ApiErrorCode, CommunityEvent, CommunityModerator, CommunityResponse, CommunityRule, MeResponse, MessageResponse (+14 more)

### Community 98 - "validations/media.ts"
Cohesion: 0.09
Nodes (22): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, detectMime(), ProcessedImage, ProcessedRendition, ApplyProfileImagesSchema (+14 more)

### Community 99 - "post.ts"
Cohesion: 0.21
Nodes (15): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), PostMediaInput, PostMediaInputSchema (+7 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "mobile/src/components/auth/password-input.tsx"
Cohesion: 0.25
Nodes (6): LEVELS, TEXT_TONE, loadStrength(), PasswordStrengthState, StrengthModule, PasswordStrength

### Community 103 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, components, previewComponents, react-markdown, remark-gfm

### Community 104 - "services/settings.ts"
Cohesion: 0.21
Nodes (16): sendEmailChangeEmail(), listMobileSessions(), asTheme(), emailChangeIdentifier(), getAccountSettings(), parseEmailChangeIdentifier(), requestEmailChange(), lastEmailToken() (+8 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.22
Nodes (11): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), Spoiler() (+3 more)

### Community 106 - "confirm-email/page.tsx"
Cohesion: 0.53
Nodes (4): ConfirmEmailPage(), metadata, SessionRefresh(), confirmEmailChange()

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Mobile sign-in sessions"
Cohesion: 0.08
Nodes (23): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+15 more)

### Community 109 - "validations/mobile-auth.ts"
Cohesion: 0.31
Nodes (7): deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 110 - "mail.ts"
Cohesion: 0.36
Nodes (7): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendNewSignInEmail(), sendVerificationEmail(), sendMail, SMTP

### Community 111 - "(main)/layout.tsx"
Cohesion: 0.60
Nodes (4): updateThemeAction(), MainLayout(), ThemePreferenceSync(), getThemePreference()

### Community 113 - "validations/auth.ts"
Cohesion: 0.11
Nodes (19): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema (+11 more)

### Community 114 - "ErrorView"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 115 - "PostPreview"
Cohesion: 1.00
Nodes (3): PostPreview(), ago(), c()

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 119 - "jest"
Cohesion: 0.29
Nodes (7): jest, moduleNameMapper, preset, setupFiles, testMatch, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "EvidenceScreen"
Cohesion: 0.67
Nodes (3): EvidencePreview(), ago(), record()

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "suggest/route.ts"
Cohesion: 0.22
Nodes (11): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, getRequestIp() (+3 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 870 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button()` connect `Button` to `Chip`, `ImagesCard`, `password-reset.test.ts`, `app-shell.tsx`, `web/src/components/ui/button.tsx`, `web/src/components/ui/toast.tsx`, `fail`, `not-found-view.tsx`, `confirm-email/page.tsx`, `services/notifications.ts`, `post-editor.tsx`, `ok`, `styleguide-client.tsx`, `ErrorView`, `ref_react`, `editor-preview.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.07533197139938713 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `Chip`, `app-shell.tsx`, `fail`, `web/package.json`, `ok`, `ref_react`, `blocks.test.ts`, `api-docs.test.ts`, `auth`, `sample-content.ts`, `services/reports.ts`, `password-reset.test.ts`, `web/src/components/ui/button.tsx`, `quick-search.tsx`, `services/notifications.ts`, `services/posts.ts`, `styleguide-client.tsx`, `actions/settings.ts`, `app/layout.tsx`, `community-page-client.tsx`, `upload-client.ts`, `not-found-view.tsx`, `loadSettings`, `services/blocks.ts`, `services/communities.ts`, `[...missing]/page.tsx`, `confirm-email/page.tsx`, `suggest/route.ts`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.03912363067292645 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `app-shell.tsx` to `Chip`, `web/src/components/ui/toast.tsx`, `web/src/components/ui/button.tsx`, `markdown-content.tsx`, `quick-search.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `ok`, `styleguide-client.tsx`, `Button`, `page-skeletons.tsx`, `ref_react`, `editor-preview.tsx`, `app/layout.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `editor-extensions.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.125 - nodes in this community are weakly interconnected._