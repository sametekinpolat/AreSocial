# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 586 files · ~266,790 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3645 nodes · 12896 edges · 138 communities (120 shown, 18 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 115 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b1921878`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- EmptyState
- mobile/package.json
- web/package.json
- services/result.ts
- components/app-shell.tsx
- media-draft-editor.tsx
- services/evidence.ts
- dependencies
- integration/media.test.ts
- devDependencies
- schema.ts
- env
- ui/index.ts
- users
- with
- ok
- communities
- Text
- users
- page-skeletons.tsx
- scripts
- prisma/seed.ts
- services/search.ts
- post-card.ts
- error-view.tsx
- graphify skill (/graphify trigger)
- cn
- post-draft.ts
- data-export.ts
- rich-text.tsx
- media-setup.ts
- actions/moderation.ts
- safe-fetch.ts
- Button
- web/src/components/ui/toast.tsx
- categories.ts
- search
- api-comments.test.ts
- suggest.ts
- loginHref
- api-auth-onboarding.test.ts
- post-editor.tsx
- services/posts.ts
- components.json
- lucide-react-native
- e2e-tests
- catalog
- session.tsx
- RichTextDoc
- shared/package.json
- ref_react
- compilerOptions
- e2e/fixtures.ts
- link-preview-fetcher.ts
- integration-tests
- devDependencies
- jobs
- compilerOptions
- postgres
- ci.yaml
- html.ts
- app/layout.tsx
- community-page-client.tsx
- media-worker.ts
- api-v1.test.ts
- validations/search.ts
- sample-content.ts
- scripts
- not-found-view.tsx
- useTheme
- actions/media.ts
- src/api.ts
- Media uploads (#31, #100)
- collect.ts
- services/mobile-auth.ts
- theme.ts
- validations/api.ts
- utils.ts
- client.test.ts
- auth
- toActionState
- eslint.config.js
- exports
- services/media.ts
- theme/theme-provider.tsx
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- actions/evidence.ts
- URL
- src/posts.ts
- postcss.config.mjs
- { GET, POST }
- post.ts
- privacy/page.tsx
- use-comments.ts
- validations.test.ts
- search/query.ts
- link-preview.test.ts
- services/comments.ts
- password-strength.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- withApi
- with-api.ts
- blockMediaHash
- rate-limit.ts
- validations/auth.ts
- services/settings.ts
- Session
- scripts
- client/index.ts
- mobile/tsconfig.json
- sanitizeRichText
- jest
- suggest/route.ts
- mobile/AGENTS.md
- validations/mobile-auth.ts
- blockFileAction
- security-headers.ts
- env.d.ts
- ref_node_crypto
- ioredis
- [username]/page.tsx
- shared/eslint.config.mjs
- EvidencePreview
- sidebar.tsx
- jose
- nodemailer
- shadcn@^4.1.1
- zod@catalog:

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 98 edges
4. `fail()` - 94 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `Text()` - 85 edges
8. `next` - 74 edges
9. `guard()` - 73 edges
10. `useTheme()` - 72 edges

## Surprising Connections (you probably didn't know these)
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/services/media.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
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

## Communities (138 total, 18 thin omitted)

### Community 0 - "EmptyState"
Cohesion: 0.06
Nodes (74): reviewPlatformReportAction(), Comment, CommentsTab(), CommentsTabProps, HiddenPhotos(), State, ACTIONS, DAY (+66 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (85): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+77 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (28): @aresocial/shared@workspace:*, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, clsx@^2.1.1, react@^19.3.1, react-dom@^19.3.1, @tiptap/extension-table@3.34.0, @tiptap/pm@3.34.0 (+20 more)

### Community 3 - "services/result.ts"
Cohesion: 0.10
Nodes (23): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createEventAction(), EventActionResult, handleSubmit(), run() (+15 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.07
Nodes (50): reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+42 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.27
Nodes (12): CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), Popover() (+4 more)

### Community 6 - "services/evidence.ts"
Cohesion: 0.14
Nodes (19): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, evidenceRetentionDays(), accountIds(), Db, EvidenceLogEntry (+11 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (37): dependencies, @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, file-type@^22.3.0, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32 (+29 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.07
Nodes (62): HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, createCommunity(), reportComment() (+54 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (29): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks() (+21 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "ui/index.ts"
Cohesion: 0.08
Nodes (35): tapFeedback(), VoteButton(), VoteControl(), press(), SIZES, ButtonProps, ButtonVariant, SIZES (+27 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.08
Nodes (79): getReportOptionsAction(), removalAccess(), requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, isMediaConfigured(), getModerationContext() (+71 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.09
Nodes (53): About(), CommunityHeader(), CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, Stat(), TIME (+45 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.14
Nodes (29): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+21 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (28): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+20 more)

### Community 23 - "post-card.ts"
Cohesion: 0.08
Nodes (34): env(), publicMediaUrl(), displayUrl(), displayVariant(), srcSet(), ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL (+26 more)

### Community 24 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 26 - "cn"
Cohesion: 0.05
Nodes (72): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), ModPreview(), u() (+64 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.15
Nodes (21): createPostAction(), updatePostAction(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit() (+13 more)

### Community 28 - "data-export.ts"
Cohesion: 0.10
Nodes (21): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry (+13 more)

### Community 29 - "rich-text.tsx"
Cohesion: 0.08
Nodes (39): react-native-enriched-html@^1.3.0, EditorSpike(), View_, EditorLayout(), EditorToolbar(), Separator(), ToolButton(), RichTextEditor() (+31 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.10
Nodes (42): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+34 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "Button"
Cohesion: 0.13
Nodes (44): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+36 more)

### Community 34 - "web/src/components/ui/toast.tsx"
Cohesion: 0.12
Nodes (20): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, HandleInput(), close(), DURATION, emit() (+12 more)

### Community 35 - "categories.ts"
Cohesion: 0.23
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 36 - "search"
Cohesion: 0.31
Nodes (8): dynamic, generateMetadata(), SearchPage(), SearchParams, offsetFor(), pageCountFor(), search(), parseSearchParams()

### Community 37 - "api-comments.test.ts"
Cohesion: 0.17
Nodes (24): DELETE, PATCH, PUT, PUT, GET, POST, getComment(), postAccess() (+16 more)

### Community 38 - "suggest.ts"
Cohesion: 0.17
Nodes (17): useSuggestions(), go(), submit(), canSuggest(), communityFromPath(), normalizeQuery(), plain(), searchHref() (+9 more)

### Community 39 - "loginHref"
Cohesion: 0.24
Nodes (8): LoginPage(), metadata, dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 41 - "api-auth-onboarding.test.ts"
Cohesion: 0.15
Nodes (25): POST, POST, POST, GET, POST, POST, GET, POST (+17 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.06
Nodes (41): apply(), LinkPopover(), apply(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia() (+33 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.10
Nodes (35): CreatePostState, PostActionResult, votePostAction(), metadata, Params, PostRedirectPage(), attachPostImages(), checkPostImages() (+27 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "lucide-react-native"
Cohesion: 0.12
Nodes (27): Communities(), DismissButton(), Home(), Notifications(), Profile(), useAppShell(), TabScreen(), TopBar() (+19 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "session.tsx"
Cohesion: 0.05
Nodes (49): PostScreen(), RootLayout(), RootNavigator(), ToastProvider(), commentKeys, myCommunitiesKey, SIDEBAR_COMMUNITIES, onSignedOut() (+41 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.11
Nodes (15): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+7 more)

### Community 50 - "shared/package.json"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "ref_react"
Cohesion: 0.06
Nodes (80): chooseUsernameAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, OnboardingPage(), SetPasswordPage() (+72 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "link-preview-fetcher.ts"
Cohesion: 0.11
Nodes (30): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, PUBLIC_DIR (+22 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "devDependencies"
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

### Community 61 - "html.ts"
Cohesion: 0.10
Nodes (28): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+20 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (105): rsvpEventAction(), dynamic, GlobalModerationPage(), metadata, UserMenu(), AuthPrompt(), BrandPanel(), CommentComposer() (+97 more)

### Community 64 - "media-worker.ts"
Cohesion: 0.13
Nodes (26): bullmq@^6.7.13, variantKeys(), failLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue (+18 more)

### Community 65 - "api-v1.test.ts"
Cohesion: 0.17
Nodes (17): POST, GET, setup(), Call, errorCode(), freshIp(), json(), makeAppUser() (+9 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.18
Nodes (9): COMMUNITY_LIMITS, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType (+1 more)

### Community 67 - "sample-content.ts"
Cohesion: 0.11
Nodes (26): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+18 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "useTheme"
Cohesion: 0.13
Nodes (22): AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer() (+14 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.12
Nodes (26): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+18 more)

### Community 72 - "src/api.ts"
Cohesion: 0.11
Nodes (24): GET, POST, GET, POST, GET, POST, DELETE, create() (+16 more)

### Community 73 - "Media uploads (#31, #100)"
Cohesion: 0.12
Nodes (15): next-auth, next-auth/jwt, JWT, Session, User, Cleanup, Evidence and retention, Link previews (#104) (+7 more)

### Community 74 - "collect.ts"
Cohesion: 0.22
Nodes (11): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+3 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.17
Nodes (26): POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError, newRefreshToken() (+18 more)

### Community 76 - "theme.ts"
Cohesion: 0.07
Nodes (35): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+27 more)

### Community 77 - "validations/api.ts"
Cohesion: 0.13
Nodes (16): GET, GET, getCommunityId(), SaveResponse, API_LIMITS, CommentParamsSchema, COMMUNITY_POST_SORTS, CommunityParamsSchema (+8 more)

### Community 78 - "utils.ts"
Cohesion: 0.06
Nodes (43): SettingsLayout(), MOCK, SHOWCASE, EditableRule, RulesSettingsClient(), RulesSettingsClientProps, components, previewComponents (+35 more)

### Community 79 - "client.test.ts"
Cohesion: 0.07
Nodes (32): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+24 more)

### Community 80 - "auth"
Cohesion: 0.04
Nodes (73): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, GET(), PRIVATE, dynamic, findPost (+65 more)

### Community 81 - "toActionState"
Cohesion: 0.09
Nodes (37): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+29 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.20
Nodes (7): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.10
Nodes (41): envNumber(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, mediaQuota(), MediaStorageConfig, PRIVATE_URL_TTL_SECONDS (+33 more)

### Community 85 - "theme/theme-provider.tsx"
Cohesion: 0.15
Nodes (14): MONTH, TIME, WEEKDAY, cssVars(), Theme, ThemeContext, ThemeProvider(), ThemeScope() (+6 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "actions/evidence.ts"
Cohesion: 0.18
Nodes (16): getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), unblockFileAction(), more() (+8 more)

### Community 94 - "src/posts.ts"
Cohesion: 0.22
Nodes (14): GET, PATCH, PUT, POST, apiFail(), getBlockedPostAuthor(), getPost(), vote() (+6 more)

### Community 97 - "post.ts"
Cohesion: 0.20
Nodes (16): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), PostMediaInput, BodyFields (+8 more)

### Community 98 - "privacy/page.tsx"
Cohesion: 0.13
Nodes (18): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+10 more)

### Community 99 - "use-comments.ts"
Cohesion: 0.10
Nodes (28): CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext, MenuItem(), Sheet() (+20 more)

### Community 100 - "validations.test.ts"
Cohesion: 0.21
Nodes (10): AddRuleSchema, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, ChangePasswordSchema, EmailChangeSchema, PreferencesSchema, ProfileSettingsSchema (+2 more)

### Community 101 - "search/query.ts"
Cohesion: 0.35
Nodes (9): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext() (+1 more)

### Community 102 - "link-preview.test.ts"
Cohesion: 0.20
Nodes (12): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+4 more)

### Community 103 - "services/comments.ts"
Cohesion: 0.12
Nodes (31): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+23 more)

### Community 104 - "password-strength.ts"
Cohesion: 0.17
Nodes (8): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (21): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+13 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "withApi"
Cohesion: 0.18
Nodes (12): POST, withApi(), mobileLogoutEverywhere(), Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`) (+4 more)

### Community 109 - "with-api.ts"
Cohesion: 0.17
Nodes (13): ApiContext, ApiOptions, AuthMode, firstIssue(), HandlerResult, queryObject(), RouteContext, run() (+5 more)

### Community 110 - "blockMediaHash"
Cohesion: 0.30
Nodes (13): dynamic, EvidencePage(), metadata, blockMediaHash(), getEvidenceLog(), listBlockedFiles(), NOT_FOUND(), openEvidenceFile() (+5 more)

### Community 111 - "rate-limit.ts"
Cohesion: 0.13
Nodes (21): clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit (+13 more)

### Community 112 - "validations/auth.ts"
Cohesion: 0.19
Nodes (11): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES (+3 more)

### Community 113 - "services/settings.ts"
Cohesion: 0.05
Nodes (93): checkUsernameAvailability(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction() (+85 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "client/index.ts"
Cohesion: 0.14
Nodes (9): ApiErrorCode, MobileTokens, Page, ApiClient, ApiClientOptions, Auth, FetchResponse, RequestOptions (+1 more)

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "suggest/route.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "validations/mobile-auth.ts"
Cohesion: 0.27
Nodes (8): LoginSchema, deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 123 - "blockFileAction"
Cohesion: 0.29
Nodes (8): blockFileAction(), setLegalHoldAction(), block(), run(), act(), openFile(), release(), submitForm()

### Community 124 - "security-headers.ts"
Cohesion: 0.15
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 126 - "ref_node_crypto"
Cohesion: 0.32
Nodes (5): dynamic, GET(), sameToken(), getMediaHealth(), Health and alerts (#102)

### Community 128 - "[username]/page.tsx"
Cohesion: 0.47
Nodes (5): dynamic, findUser, generateMetadata(), Params, UserProfilePage()

### Community 129 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 130 - "EvidencePreview"
Cohesion: 0.67
Nodes (3): EvidencePreview(), ago(), record()

### Community 133 - "sidebar.tsx"
Cohesion: 0.10
Nodes (28): react-native-svg@15.16.0, AppLayout(), TabsLayout(), Logo(), LogoMark(), AppShell(), ShellContext, NAV_ITEMS (+20 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 963 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `ref_react` to `[username]/page.tsx`, `EmptyState`, `web/package.json`, `services/result.ts`, `components/app-shell.tsx`, `dependencies`, `ok`, `error-view.tsx`, `cn`, `actions/moderation.ts`, `search`, `suggest.ts`, `loginHref`, `services/posts.ts`, `app/layout.tsx`, `community-page-client.tsx`, `sample-content.ts`, `not-found-view.tsx`, `actions/media.ts`, `utils.ts`, `auth`, `toActionState`, `[...missing]/page.tsx`, `privacy/page.tsx`, `services/comments.ts`, `with-api.ts`, `blockMediaHash`, `suggest/route.ts`, `security-headers.ts`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `EmptyState` be split into smaller, more focused modules?**
  _Cohesion score 0.06337719298245614 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `ref_react` to `EmptyState`, `web/src/components/ui/toast.tsx`, `components/app-shell.tsx`, `not-found-view.tsx`, `media-draft-editor.tsx`, `actions/media.ts`, `post-editor.tsx`, `actions/moderation.ts`, `utils.ts`, `error-view.tsx`, `cn`, `actions/evidence.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.03239289446185998 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `EmptyState`, `web/src/components/ui/toast.tsx`, `components/app-shell.tsx`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `utils.ts`, `ref_react`, `page-skeletons.tsx`, `actions/moderation.ts`, `app/layout.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._