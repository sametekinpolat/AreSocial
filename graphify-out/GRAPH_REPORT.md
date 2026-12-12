# Graph Report - arel_social  (2026-12-13)

## Corpus Check
- 536 files · ~244,629 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3357 nodes · 11716 edges · 125 communities (108 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 101 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `53b53b1d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- web/package.json
- fail
- app-shell.tsx
- media-draft-editor.tsx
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
- Text
- ER: Auth & User Profiles
- page-skeletons.tsx
- scripts
- media/config.ts
- services/search.ts
- utils.ts
- blocks.test.ts
- Graphify Skill
- security-headers.ts
- post-draft.ts
- data-export.ts
- services/result.ts
- storage.ts
- sample-content.ts
- safe-fetch.ts
- register.tsx
- services/reports.ts
- categories.ts
- suggest/route.ts
- services/media.ts
- quick-search.tsx
- services/blocks.ts
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- session.tsx
- community-page-client.tsx
- toActionState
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
- rate-limit.ts
- app/layout.tsx
- web/src/components/post/post-card.tsx
- services/media.ts
- upload-client.ts
- validations/search.ts
- styleguide-client.tsx
- scripts
- Button
- rich-text.tsx
- loginHref
- post-list.tsx
- next-auth.d.ts
- post-card.ts
- services/mobile-auth.ts
- theme.ts
- sanitizeRichText
- web/src/components/ui/toast.tsx
- client.test.ts
- useTheme
- auth
- shared/eslint.config.mjs
- post.ts
- actions/media.ts
- resolveCommunityColor
- [...path]/route.ts
- expo
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- src/api.ts
- URL
- auth
- postcss.config.mjs
- { GET, POST }
- api-v1.test.ts
- loadSettings
- lib/comments.ts
- dotenv
- search/query.ts
- color.ts
- tailwind.config.ts
- search.test.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- Mobile sign-in sessions
- design-tokens.test.ts
- next.config.ts
- ioredis
- ErrorView
- services/settings.ts
- Session
- @auth/prisma-adapter
- @prisma/adapter-pg
- mobile/tsconfig.json
- @tiptap/starter-kit
- jest
- zod@catalog:
- mobile/AGENTS.md
- env.d.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 96 edges
4. `fail()` - 92 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `next` - 74 edges
8. `guard()` - 71 edges
9. `Chip()` - 67 edges
10. `Text()` - 65 edges

## Surprising Connections (you probably didn't know these)
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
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

## Communities (125 total, 17 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.06
Nodes (87): dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps, GovernanceTabProps, Moderator (+79 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (84): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-device@~58.0.5 (+76 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (28): @aresocial/shared@workspace:*, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, clsx@^2.1.1, file-type@^22.3.0, jose@^6.3.1, pg@^8.20.0, @prisma/client@^7.6.0 (+20 more)

### Community 3 - "fail"
Cohesion: 0.11
Nodes (63): dynamic, EvidencePage(), metadata, removalAccess(), requestMediaRelocation(), restrictMedia(), setInitialPassword(), blockUser() (+55 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.10
Nodes (40): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+32 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.18
Nodes (18): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+10 more)

### Community 6 - "fail"
Cohesion: 0.07
Nodes (38): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+30 more)

### Community 7 - "web/package.json"
Cohesion: 0.05
Nodes (38): dependencies, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32, nodemailer@^10.6.5 (+30 more)

### Community 8 - "factories.ts"
Cohesion: 0.08
Nodes (56): adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), createCommunity(), getPost() (+48 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (31): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocksText() (+23 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "Text"
Cohesion: 0.11
Nodes (28): SIZES, ButtonProps, ButtonVariant, SIZES, VARIANTS, SOLID_ICON, ICONS, FULL (+20 more)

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
Cohesion: 0.15
Nodes (36): About(), CommunityHeader(), CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, Stat(), TIME (+28 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.14
Nodes (29): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+21 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "media/config.ts"
Cohesion: 0.08
Nodes (26): dynamic, GET(), sameToken(), dynamic, metadata, PrivacySettingsPage(), env(), envNumber() (+18 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "utils.ts"
Cohesion: 0.11
Nodes (24): SHOWCASE, EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, matches() (+16 more)

### Community 24 - "blocks.test.ts"
Cohesion: 0.26
Nodes (11): dynamic, findUser, generateMetadata(), Params, UserProfilePage(), hasBlocked(), isBlockedBy(), getJoinedAmong() (+3 more)

### Community 26 - "security-headers.ts"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 27 - "post-draft.ts"
Cohesion: 0.18
Nodes (19): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+11 more)

### Community 28 - "data-export.ts"
Cohesion: 0.08
Nodes (26): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, ExportFileName, exportReadme(), MEDIA_FOLDER (+18 more)

### Community 29 - "services/result.ts"
Cohesion: 0.16
Nodes (12): createEventAction(), EventActionResult, handleSubmit(), NO_USER, announcementBody(), createEvent(), toggleRsvp(), ServiceErrorCode (+4 more)

### Community 30 - "storage.ts"
Cohesion: 0.18
Nodes (20): { config, s3 }, origins, bucketName(), clients(), deleteObjects(), globalForMedia, headUpload(), isNotFoundStatus() (+12 more)

### Community 31 - "sample-content.ts"
Cohesion: 0.11
Nodes (25): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+17 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "register.tsx"
Cohesion: 0.17
Nodes (37): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+29 more)

### Community 34 - "services/reports.ts"
Cohesion: 0.11
Nodes (25): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, createReport(), getReportOptions() (+17 more)

### Community 35 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 36 - "suggest/route.ts"
Cohesion: 0.22
Nodes (11): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, getRequestIp() (+3 more)

### Community 37 - "services/media.ts"
Cohesion: 0.10
Nodes (32): applyProfileImagesAction(), ImagesCard(), pick(), save(), usePickedImage(), displayUrl(), sourceKey(), BucketKind (+24 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.16
Nodes (18): useSuggestions(), go(), submit(), HighlightSegment, canSuggest(), communityFromPath(), normalizeQuery(), plain() (+10 more)

### Community 39 - "services/blocks.ts"
Cohesion: 0.15
Nodes (19): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), markRead() (+11 more)

### Community 41 - "with-api.ts"
Cohesion: 0.10
Nodes (42): POST, POST, GET, GET, POST, POST, GET, POST (+34 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.10
Nodes (24): rich(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+16 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.10
Nodes (31): RestrictedAccess, WEAKER, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), Cursor (+23 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (19): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+11 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.09
Nodes (22): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+14 more)

### Community 48 - "session.tsx"
Cohesion: 0.10
Nodes (23): RootLayout(), RootNavigator(), onSignedOut(), signedOutListeners, screenAccess(), OPTIONS, secureTokens, SessionContext (+15 more)

### Community 49 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (57): rsvpEventAction(), EvidencePreview(), ago(), record(), ModPreview(), u(), CommentThread(), AboutColumn() (+49 more)

### Community 50 - "toActionState"
Cohesion: 0.07
Nodes (43): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createCommunityAction(), respondToInviteAction(), CreatePostState, deletePostAction() (+35 more)

### Community 51 - "Button"
Cohesion: 0.07
Nodes (72): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), registerAction(), requestPasswordResetAction() (+64 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.12
Nodes (31): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+23 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.09
Nodes (24): sharp@^0.35.6, pool, prisma, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult (+16 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.05
Nodes (45): dependencies, linkifyjs@catalog:, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2, description, devDependencies (+37 more)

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
Cohesion: 0.13
Nodes (21): apiRateLimit, clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit (+13 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (70): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread() (+62 more)

### Community 64 - "services/media.ts"
Cohesion: 0.13
Nodes (27): variantKeys(), failLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+19 more)

### Community 65 - "upload-client.ts"
Cohesion: 0.11
Nodes (22): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), run(), putFile(), schedule(), tick() (+14 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 67 - "styleguide-client.tsx"
Cohesion: 0.07
Nodes (48): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview() (+40 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "Button"
Cohesion: 0.05
Nodes (57): resendVerificationEmailAction(), metadata, VerifyEmailPage(), metadata, StatusCard(), VerifyPage(), PostNotFound(), CommunityNotFound() (+49 more)

### Community 70 - "rich-text.tsx"
Cohesion: 0.08
Nodes (41): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+33 more)

### Community 71 - "loginHref"
Cohesion: 0.24
Nodes (8): LoginPage(), metadata, dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 72 - "post-list.tsx"
Cohesion: 0.08
Nodes (40): DismissButton(), FeedHeader(), Home(), ListFooter(), LoadingCards(), PostList(), Sheet(), ToastProvider() (+32 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "post-card.ts"
Cohesion: 0.14
Nodes (22): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+14 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.10
Nodes (32): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+24 more)

### Community 76 - "theme.ts"
Cohesion: 0.18
Nodes (14): baseCache, baseColors(), LAYOUT, resolve(), TintRole, BaseRole, ColorScheme, FONTS (+6 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "web/src/components/ui/toast.tsx"
Cohesion: 0.12
Nodes (20): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, HandleInput(), close(), DURATION, emit() (+12 more)

### Community 79 - "client.test.ts"
Cohesion: 0.13
Nodes (19): ApiRequestError, createApiClient(), accessToken(), post(), read(), refresh(), request(), send() (+11 more)

### Community 80 - "useTheme"
Cohesion: 0.13
Nodes (20): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, MONTH, TIME, WEEKDAY (+12 more)

### Community 81 - "auth"
Cohesion: 0.06
Nodes (44): addRuleAction(), CommunityActionResult, joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), CommunityModerationPage(), dynamic (+36 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "post.ts"
Cohesion: 0.27
Nodes (11): fromPlainText(), PostMediaInput, BodyFields, COMMENT_LIMITS, CommentBodySchema, CreatePostSchema, parseJsonField(), parseMedia() (+3 more)

### Community 84 - "actions/media.ts"
Cohesion: 0.11
Nodes (24): getLinkPreviewAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, LinkPreviewLookup, POLL_DELAYS, useLinkPreview(), ensureLinkPreview() (+16 more)

### Community 85 - "resolveCommunityColor"
Cohesion: 0.26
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

### Community 92 - "src/api.ts"
Cohesion: 0.09
Nodes (27): GET, checkUsername(), Reference, ApiErrorCode, CommunityEvent, CommunityModerator, CommunityResponse, CommunityRule (+19 more)

### Community 94 - "auth"
Cohesion: 0.07
Nodes (46): logoutAction(), CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction() (+38 more)

### Community 97 - "api-v1.test.ts"
Cohesion: 0.14
Nodes (28): POST, POST, GET, PUT, getHomeFeedPage(), LONG, register(), signUp() (+20 more)

### Community 98 - "loadSettings"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 99 - "lib/comments.ts"
Cohesion: 0.20
Nodes (7): buildCommentTree(), order(), COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 100 - "dotenv"
Cohesion: 0.40
Nodes (4): dotenv@^17.2.3, prisma@^7.6.0, dotenv, prisma

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "color.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 103 - "tailwind.config.ts"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

### Community 104 - "search.test.ts"
Cohesion: 0.33
Nodes (8): SearchResults, communityNames(), ip(), post(), postTitles(), run(), usernames(), Viewer

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Mobile sign-in sessions"
Cohesion: 0.08
Nodes (23): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+15 more)

### Community 109 - "design-tokens.test.ts"
Cohesion: 0.25
Nodes (5): css, dark, light, NOT_SHARED, primitives

### Community 110 - "next.config.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

### Community 112 - "ErrorView"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 113 - "services/settings.ts"
Cohesion: 0.04
Nodes (101): loadStrength(), PasswordStrengthState, StrengthModule, ConfirmEmailPage(), metadata, MainLayout(), SessionRefresh(), ThemePreferenceSync() (+93 more)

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 909 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `web/package.json`, `fail`, `app-shell.tsx`, `web/package.json`, `ok`, `utils.ts`, `blocks.test.ts`, `services/result.ts`, `sample-content.ts`, `services/reports.ts`, `suggest/route.ts`, `quick-search.tsx`, `services/blocks.ts`, `community-page-client.tsx`, `toActionState`, `Button`, `app/layout.tsx`, `web/src/components/post/post-card.tsx`, `loginHref`, `auth`, `actions/media.ts`, `[...missing]/page.tsx`, `auth`, `loadSettings`, `next.config.ts`, `services/settings.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.060383653044203504 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `web/src/components/post/post-card.tsx` to `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `Button`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `web/src/components/ui/toast.tsx`, `ok`, `community-page-client.tsx`, `Button`, `page-skeletons.tsx`, `utils.ts`, `app/layout.tsx`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.03314621758887998 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `styleguide-client.tsx`, `app-shell.tsx`, `media-draft-editor.tsx`, `services/media.ts`, `post-editor.tsx`, `web/src/components/ui/toast.tsx`, `ok`, `ErrorView`, `services/settings.ts`, `community-page-client.tsx`, `Button`, `utils.ts`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._