# Graph Report - arel_social  (2026-12-14)

## Corpus Check
- 563 files · ~259,989 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3572 nodes · 12513 edges · 126 communities (109 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 112 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `86f9b220`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- not-found-view.tsx
- notifications-client.tsx
- web/src/components/post/post-card.tsx
- post-editor.tsx
- validations/media.ts
- dependencies
- factories.ts
- devDependencies
- schema.ts
- env
- useTheme
- ER: Content & Interactions
- with
- page-skeletons.tsx
- ER: Communities & Moderation
- [name].tsx
- ER: Auth & User Profiles
- services/settings.ts
- scripts
- app-shell.tsx
- services/search.ts
- ref_react
- ok
- Graphify Skill
- api-v1.test.ts
- post-editor.tsx
- data-export.ts
- media-worker.ts
- services/media.ts
- services/result.ts
- safe-fetch.ts
- register.tsx
- html.ts
- web/package.json
- with-api.ts
- src/api.ts
- quick-search.tsx
- services/notifications.ts
- apiOk
- validations/api.ts
- post.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- session.test.tsx
- web/src/components/ui/toast.tsx
- dependencies
- app/layout.tsx
- compilerOptions
- e2e/fixtures.ts
- validations/media.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- collect.ts
- security-headers.ts
- community-page-client.tsx
- api-docs.test.ts
- actions/auth.ts
- validations/search.ts
- cn
- scripts
- Button
- media.tsx
- sample-content.ts
- post-list.tsx
- @tiptap/core
- [slug]/page.tsx
- Mobile sign-in sessions
- theme.ts
- sanitizeRichText
- color.ts
- ApiRequestError
- services/communities.ts
- auth
- shared/eslint.config.mjs
- exports
- upload-client.ts
- theme/theme-provider.tsx
- [...path]/route.ts
- expo
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- URL
- services/evidence.ts
- postcss.config.mjs
- { GET, POST }
- Media uploads (#31, #100)
- RichTextDoc
- markdown.ts
- tailwind.config.ts
- prisma/seed.ts
- services/blocks.ts
- editor.test.tsx
- QuickSearch
- design-tokens.test.ts
- next.config.ts
- scripts
- error-view.tsx
- validations/auth.ts
- shared/eslint.config.mjs
- @aws-sdk/client-s3
- nodemailer
- integration/mobile-auth.test.ts
- Session
- scripts
- @tiptap/extension-superscript
- mobile/tsconfig.json
- jest
- storage.ts
- mobile/AGENTS.md
- rich-text-content.tsx
- env.d.ts
- search/query.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 98 edges
4. `fail()` - 94 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `Text()` - 77 edges
8. `next` - 74 edges
9. `guard()` - 73 edges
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

## Communities (126 total, 17 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.06
Nodes (87): dynamic, GlobalModerationPage(), metadata, BlockButton(), BlockedNotice(), EditableRule, RulesEditor(), Comment (+79 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (89): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+81 more)

### Community 2 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 3 - "notifications-client.tsx"
Cohesion: 0.06
Nodes (38): components, MarkdownContent(), previewComponents, EMPTY, Filter, FILTERS, InviteActions(), Kind (+30 more)

### Community 4 - "web/src/components/post/post-card.tsx"
Cohesion: 0.06
Nodes (54): UserMenu(), CommentComposer(), submit(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext (+46 more)

### Community 5 - "post-editor.tsx"
Cohesion: 0.08
Nodes (40): LinkPopover(), apply(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+32 more)

### Community 6 - "validations/media.ts"
Cohesion: 0.08
Nodes (36): pick(), publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+28 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, @aresocial/shared@workspace:*, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, ioredis@^5.10.1 (+30 more)

### Community 8 - "factories.ts"
Cohesion: 0.05
Nodes (87): generateMetadata(), attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), Cursor, CursorSchema (+79 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.09
Nodes (23): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), BODY_HEADING_LEVEL (+15 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.08
Nodes (48): react-native-safe-area-context@~5.11.1, About(), CommunityHeader(), Stat(), EditorSpike(), View_, Kit(), Styleguide() (+40 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "page-skeletons.tsx"
Cohesion: 0.06
Nodes (62): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+54 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "[name].tsx"
Cohesion: 0.12
Nodes (26): CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, TIME, PostScreen(), PostWithComments(), resend() (+18 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "services/settings.ts"
Cohesion: 0.09
Nodes (43): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+35 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "app-shell.tsx"
Cohesion: 0.08
Nodes (47): reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+39 more)

### Community 22 - "services/search.ts"
Cohesion: 0.10
Nodes (39): findPostCards(), postCardInclude(), communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll() (+31 more)

### Community 23 - "ref_react"
Cohesion: 0.09
Nodes (28): SettingsLayout(), MOCK, SettingsPreview(), InviteUserForm(), InviteUserFormProps, RulesSettingsClient(), RulesSettingsClientProps, ACTIONS (+20 more)

### Community 24 - "ok"
Cohesion: 0.07
Nodes (81): ModerationResult, NOT_SIGNED_IN, getReportOptionsAction(), reviewPlatformReportAction(), decide(), removalAccess(), requestMediaRelocation(), RestrictedAccess (+73 more)

### Community 26 - "api-v1.test.ts"
Cohesion: 0.12
Nodes (36): POST, DELETE, PATCH, PUT, PUT, POST, PUT, LONG (+28 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.14
Nodes (20): PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+12 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (34): dynamic, GET(), PRIVATE, AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic (+26 more)

### Community 29 - "media-worker.ts"
Cohesion: 0.10
Nodes (30): getMediaHealth(), HEALTH_LIMITS, MediaHealth, variantKeys(), failLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview() (+22 more)

### Community 30 - "services/media.ts"
Cohesion: 0.10
Nodes (28): dynamic, GET(), sameToken(), env(), envNumber(), evidenceRetentionDays(), formatBytes(), isMediaConfigured() (+20 more)

### Community 31 - "services/result.ts"
Cohesion: 0.17
Nodes (14): GET(), PRIVATE, STATUS, ensureLinkPreview(), findLinkPreview(), toLinkPreviewState(), linkPreviewRateLimit, getLinkPreviewState() (+6 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "register.tsx"
Cohesion: 0.17
Nodes (35): DismissButton(), FeedHeader(), Home(), CheckEmail(), ForgotPassword(), SignIn(), Register(), Offline() (+27 more)

### Community 34 - "html.ts"
Cohesion: 0.10
Nodes (26): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), endContainer(), endLine() (+18 more)

### Community 35 - "web/package.json"
Cohesion: 0.07
Nodes (28): @auth/prisma-adapter@^2.11.1, bullmq@^6.7.13, @prisma/client@^7.6.0, react-dom@^19.3.1, shadcn@^4.1.1, @tiptap/extension-heading@3.34.0, @tiptap/extensions@3.34.0, @tiptap/pm@3.34.0 (+20 more)

### Community 36 - "with-api.ts"
Cohesion: 0.19
Nodes (12): ApiContext, ApiOptions, AuthMode, firstIssue(), HandlerResult, queryObject(), RouteContext, run() (+4 more)

### Community 37 - "src/api.ts"
Cohesion: 0.12
Nodes (19): GET, Reference, ApiErrorCode, CommunityEvent, CommunityModerator, CommunityResponse, CommunityRule, MeResponse (+11 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.16
Nodes (18): useSuggestions(), go(), submit(), canSuggest(), communityFromPath(), normalizeQuery(), plain(), searchHref() (+10 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.11
Nodes (23): getNotificationsAction(), markAllReadAction(), markReadAction(), LoginPage(), metadata, dynamic, NotificationsPage(), dynamic (+15 more)

### Community 41 - "apiOk"
Cohesion: 0.16
Nodes (20): POST, POST, POST, POST, GET, POST, API_STATUS, apiFail() (+12 more)

### Community 42 - "validations/api.ts"
Cohesion: 0.11
Nodes (24): GET, GET, GET, ApiResult, withApi(), getCommunityId(), getCommunityPostsPage(), getHomeFeedPage() (+16 more)

### Community 43 - "post.ts"
Cohesion: 0.20
Nodes (16): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, PostMediaInput, PostMediaInputSchema (+8 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.22
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "session.test.tsx"
Cohesion: 0.10
Nodes (22): expo-secure-store@~58.0.4, RootLayout(), RootNavigator(), ToastProvider(), onSignedOut(), screenAccess(), OPTIONS, secureTokens (+14 more)

### Community 49 - "web/src/components/ui/toast.tsx"
Cohesion: 0.17
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 50 - "dependencies"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.16
Nodes (21): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, renditionKey() (+13 more)

### Community 55 - "env"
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

### Community 61 - "collect.ts"
Cohesion: 0.08
Nodes (22): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+14 more)

### Community 62 - "security-headers.ts"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 63 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (67): applyProfileImagesAction(), COMMUNITIES, SKELETONS, AuthPrompt(), BrandPanel(), SHOWCASE, Logo(), LogoMark() (+59 more)

### Community 64 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 65 - "actions/auth.ts"
Cohesion: 0.04
Nodes (84): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), toVerificationForm() (+76 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.15
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+5 more)

### Community 67 - "cn"
Cohesion: 0.07
Nodes (53): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), ModPreview(), u() (+45 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "Button"
Cohesion: 0.06
Nodes (80): checkUsernameAvailability(), chooseUsernameAction(), requestPasswordResetAction(), resetPasswordAction(), setPasswordAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage() (+72 more)

### Community 70 - "media.tsx"
Cohesion: 0.10
Nodes (34): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+26 more)

### Community 71 - "sample-content.ts"
Cohesion: 0.10
Nodes (28): buildMockPosts(), metadata, StyleguidePage(), PostPreview(), ago(), c(), a(), b (+20 more)

### Community 72 - "post-list.tsx"
Cohesion: 0.05
Nodes (62): @testing-library/react-native@^14.1.1, SORTS, ComposerMode, CommentThreadContext, useToast(), asDeleted(), bumpCommentCount(), commentKeys (+54 more)

### Community 74 - "[slug]/page.tsx"
Cohesion: 0.10
Nodes (23): GET, GET, dynamic, findPost, generateMetadata(), Params, PostPage(), blocksOf() (+15 more)

### Community 75 - "Mobile sign-in sessions"
Cohesion: 0.08
Nodes (23): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+15 more)

### Community 76 - "theme.ts"
Cohesion: 0.18
Nodes (14): baseCache, baseColors(), LAYOUT, resolve(), TintRole, BaseRole, ColorScheme, FONTS (+6 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "color.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 79 - "ApiRequestError"
Cohesion: 0.12
Nodes (19): ApiRequestError, createApiClient(), accessToken(), post(), read(), refresh(), request(), send() (+11 more)

### Community 80 - "services/communities.ts"
Cohesion: 0.05
Nodes (47): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+39 more)

### Community 81 - "auth"
Cohesion: 0.07
Nodes (59): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), addRuleAction() (+51 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.20
Nodes (7): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "upload-client.ts"
Cohesion: 0.09
Nodes (31): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+23 more)

### Community 85 - "theme/theme-provider.tsx"
Cohesion: 0.10
Nodes (31): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, CommentBar(), EventTicket(), MONTH (+23 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (24): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, typedRoutes (+16 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 94 - "services/evidence.ts"
Cohesion: 0.06
Nodes (64): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+56 more)

### Community 97 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+1 more)

### Community 98 - "RichTextDoc"
Cohesion: 0.11
Nodes (16): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+8 more)

### Community 99 - "markdown.ts"
Cohesion: 0.29
Nodes (6): blocks(), inline(), markdownToDoc(), paragraph(), RichTextListItem, RichTextTableRow

### Community 100 - "tailwind.config.ts"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

### Community 101 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 102 - "services/blocks.ts"
Cohesion: 0.15
Nodes (19): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), dynamic, findUser, generateMetadata(), Params (+11 more)

### Community 103 - "editor.test.tsx"
Cohesion: 0.09
Nodes (22): EditorToolbar(), LinkSheet(), apply(), Separator(), ToolButton(), RichTextEditorController, ThemeProvider(), api() (+14 more)

### Community 104 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 105 - "design-tokens.test.ts"
Cohesion: 0.25
Nodes (5): css, dark, light, NOT_SHARED, primitives

### Community 106 - "next.config.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 109 - "validations/auth.ts"
Cohesion: 0.05
Nodes (39): loadStrength(), PasswordStrengthState, StrengthModule, message(), parse(), estimatePasswordStrength(), PasswordStrength, SITE_WORDS (+31 more)

### Community 110 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 113 - "integration/mobile-auth.test.ts"
Cohesion: 0.10
Nodes (37): POST, POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId() (+29 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "storage.ts"
Cohesion: 0.17
Nodes (21): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+13 more)

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 123 - "rich-text-content.tsx"
Cohesion: 0.31
Nodes (8): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), Spoiler()

### Community 127 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 956 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `not-found-view.tsx`, `notifications-client.tsx`, `web/src/components/post/post-card.tsx`, `dependencies`, `services/settings.ts`, `app-shell.tsx`, `ref_react`, `ok`, `data-export.ts`, `services/result.ts`, `web/package.json`, `quick-search.tsx`, `services/notifications.ts`, `app/layout.tsx`, `community-page-client.tsx`, `actions/auth.ts`, `validations/search.ts`, `cn`, `sample-content.ts`, `[slug]/page.tsx`, `services/communities.ts`, `auth`, `upload-client.ts`, `[...missing]/page.tsx`, `services/evidence.ts`, `services/blocks.ts`, `next.config.ts`, `error-view.tsx`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.05747126436781609 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `Chip`, `not-found-view.tsx`, `web/package.json`, `cn`, `web/src/components/post/post-card.tsx`, `services/blocks.ts`, `dependencies`, `notifications-client.tsx`, `post-editor.tsx`, `error-view.tsx`, `web/src/components/ui/toast.tsx`, `app-shell.tsx`, `ref_react`, `rich-text-content.tsx`, `services/evidence.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.03065660032029284 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `not-found-view.tsx`, `cn`, `web/src/components/post/post-card.tsx`, `notifications-client.tsx`, `post-editor.tsx`, `services/notifications.ts`, `error-view.tsx`, `page-skeletons.tsx`, `app-shell.tsx`, `ref_react`, `services/evidence.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `notifications-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06429070580013976 - nodes in this community are weakly interconnected._