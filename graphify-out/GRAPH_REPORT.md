# Graph Report - arel_social  (2026-12-13)

## Corpus Check
- 528 files · ~241,239 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3318 nodes · 11522 edges · 120 communities (100 shown, 20 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 98 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `c8fb9aa1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- web/package.json
- fail
- app-shell.tsx
- styleguide-client.tsx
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
- health.ts
- services/search.ts
- ref_react
- blocks.test.ts
- Graphify Skill
- privacy/page.tsx
- post-draft.ts
- data-export.ts
- services/result.ts
- storage.ts
- sample-content.ts
- safe-fetch.ts
- register.tsx
- services/reports.ts
- rich-text.tsx
- session-version.ts
- profile-settings.tsx
- quick-search.tsx
- postPath
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- session.test.tsx
- community-page-client.tsx
- actions/settings.ts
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
- editor-preview.tsx
- scripts
- not-found-view.tsx
- media.tsx
- password-reset.test.ts
- feed.test.tsx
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
- ApiClientOptions
- URL
- services/settings.ts
- postcss.config.mjs
- { GET, POST }
- api-v1.test.ts
- @aws-sdk/client-s3
- use-link-preview.ts
- dotenv
- search/query.ts
- clsx
- remark-gfm
- shadcn@^4.1.1
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- Conventions
- @tiptap/extension-table
- tw-animate-css@^1.4.0
- validations/auth.ts
- Session
- mobile/tsconfig.json
- jest
- mobile/AGENTS.md
- nodemailer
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
10. `Text()` - 63 edges

## Surprising Connections (you probably didn't know these)
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (120 total, 20 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.06
Nodes (77): pinPostAction(), removePostAction(), BlockButton(), BlockedNotice(), InviteUserForm(), InviteUserFormProps, Comment, CommentsTab() (+69 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (88): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-device@~58.0.5 (+80 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (26): @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bullmq@^6.7.13, pg@^8.20.0, @prisma/adapter-pg@^7.6.0, @prisma/client@^7.6.0, react@^19.3.1, @tiptap/core@3.34.0 (+18 more)

### Community 3 - "fail"
Cohesion: 0.11
Nodes (57): dynamic, EvidencePage(), metadata, handleSubmit(), removalAccess(), requestMediaRelocation(), leaveCommunity(), respondToInvite() (+49 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.07
Nodes (59): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+51 more)

### Community 5 - "styleguide-client.tsx"
Cohesion: 0.12
Nodes (26): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), PALETTE, Posts (+18 more)

### Community 6 - "fail"
Cohesion: 0.07
Nodes (43): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+35 more)

### Community 7 - "web/package.json"
Cohesion: 0.06
Nodes (36): dependencies, @aresocial/shared@workspace:*, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, file-type@^22.3.0, ioredis@^5.10.1, jose@^6.3.1, lucide-react@^1.7.0 (+28 more)

### Community 8 - "factories.ts"
Cohesion: 0.07
Nodes (66): dataExportKey(), adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), getHomeFeed() (+58 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (29): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+21 more)

### Community 10 - "schema.ts"
Cohesion: 0.08
Nodes (27): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), BODY_HEADING_LEVEL (+19 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "Text"
Cohesion: 0.10
Nodes (30): LEVELS, TEXT_TONE, SIZES, ButtonProps, SIZES, VARIANTS, SOLID_ICON, ICONS (+22 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.12
Nodes (36): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+28 more)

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
Cohesion: 0.10
Nodes (32): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+24 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "health.ts"
Cohesion: 0.08
Nodes (17): pool, prisma, dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), HEALTH_LIMITS (+9 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (37): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+29 more)

### Community 23 - "ref_react"
Cohesion: 0.06
Nodes (43): SettingsLayout(), EditableRule, RulesEditor(), RulesSettingsClient(), RulesSettingsClientProps, ACTIONS, DAY, FALLBACK (+35 more)

### Community 24 - "blocks.test.ts"
Cohesion: 0.14
Nodes (21): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+13 more)

### Community 26 - "privacy/page.tsx"
Cohesion: 0.10
Nodes (17): appRoot, nextConfig, workspaceRoot, dynamic, metadata, PrivacySettingsPage(), formatBytes(), contentSecurityPolicy() (+9 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.19
Nodes (15): apply(), handleEditSubmit(), reset(), submit(), draftProblem(), draftToFormData(), editToFormData(), mediaPayload() (+7 more)

### Community 28 - "data-export.ts"
Cohesion: 0.06
Nodes (34): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+26 more)

### Community 29 - "services/result.ts"
Cohesion: 0.22
Nodes (12): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), blockUser(), unblockUser(), ServiceErrorCode, ServiceFail (+4 more)

### Community 30 - "storage.ts"
Cohesion: 0.11
Nodes (29): { config, s3 }, origins, env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), MediaNotConfiguredError, mediaQuota() (+21 more)

### Community 31 - "sample-content.ts"
Cohesion: 0.11
Nodes (25): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+17 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "register.tsx"
Cohesion: 0.14
Nodes (43): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+35 more)

### Community 34 - "services/reports.ts"
Cohesion: 0.12
Nodes (25): getReportOptionsAction(), reportAction(), submit(), communitySelect, createReport(), getReportOptions(), isCommunityStaff(), itemWhere() (+17 more)

### Community 35 - "rich-text.tsx"
Cohesion: 0.18
Nodes (18): Block(), Blocks(), Inline(), InlineLink(), ITALIC, Italic(), Mark(), MARK_ORDER (+10 more)

### Community 36 - "session-version.ts"
Cohesion: 0.36
Nodes (8): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), sign(), later(), makePasswordUser(), signedInToken()

### Community 37 - "profile-settings.tsx"
Cohesion: 0.14
Nodes (21): MOCK, SettingsPreview(), PreferencesSettings(), ACCEPT, ImagesCard(), pick(), ProfileSettings(), ProfileSettingsData (+13 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.14
Nodes (24): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+16 more)

### Community 39 - "postPath"
Cohesion: 0.05
Nodes (53): getNotificationsAction(), markAllReadAction(), markReadAction(), MainLayout(), dynamic, generateMetadata(), NotificationsPage(), dynamic (+45 more)

### Community 41 - "with-api.ts"
Cohesion: 0.07
Nodes (65): POST, POST, GET, GET, GET, POST, POST, GET (+57 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.07
Nodes (45): CommunityComposer(), LinkPopover(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+37 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.07
Nodes (51): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+43 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.13
Nodes (20): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+12 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.09
Nodes (22): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+14 more)

### Community 48 - "session.test.tsx"
Cohesion: 0.16
Nodes (12): expo-secure-store@~58.0.4, onSignedOut(), OPTIONS, secureTokens, SessionProvider(), tokens, me, mount() (+4 more)

### Community 49 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (62): rsvpEventAction(), reviewPlatformReportAction(), dynamic, GlobalModerationPage(), metadata, AuthPrompt(), BrandPanel(), SHOWCASE (+54 more)

### Community 50 - "actions/settings.ts"
Cohesion: 0.15
Nodes (21): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+13 more)

### Community 51 - "Button"
Cohesion: 0.07
Nodes (68): checkUsernameAvailability(), ConfirmEmailPage(), metadata, Error(), ForgotPasswordPage(), metadata, LoginPage(), metadata (+60 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.13
Nodes (29): { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey, USERS (+21 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.08
Nodes (37): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, MediaVariants, PUBLIC_DIR, PUBLIC_DIRS (+29 more)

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
Cohesion: 0.09
Nodes (23): apiRateLimit, clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce() (+15 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.15
Nodes (9): next-themes@^0.4.6, body, code, display, metadata, viewport, SessionProvider(), ThemeProvider() (+1 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (67): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+59 more)

### Community 64 - "services/media.ts"
Cohesion: 0.10
Nodes (36): MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, variantKeys(), DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+28 more)

### Community 65 - "upload-client.ts"
Cohesion: 0.14
Nodes (19): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), save(), run(), useMediaUploads(), putFile() (+11 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.16
Nodes (12): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+4 more)

### Community 67 - "editor-preview.tsx"
Cohesion: 0.12
Nodes (23): getRemovedPostMediaAction(), BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, Section(), HiddenPhotos() (+15 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "media.tsx"
Cohesion: 0.18
Nodes (16): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+8 more)

### Community 71 - "password-reset.test.ts"
Cohesion: 0.13
Nodes (17): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), verifyEmailToken() (+9 more)

### Community 72 - "feed.test.tsx"
Cohesion: 0.17
Nodes (15): @testing-library/react-native@^14.1.1, nextCursor(), useFeed(), ThemeProvider(), feed, Feed(), page1, page2 (+7 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "post-card.ts"
Cohesion: 0.20
Nodes (16): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), srcSet(), LINK_PREVIEW_TTL, linkPreviewSelect, Row (+8 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.08
Nodes (43): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+35 more)

### Community 76 - "theme.ts"
Cohesion: 0.07
Nodes (39): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+31 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "web/src/components/ui/toast.tsx"
Cohesion: 0.16
Nodes (15): RootLayout(), close(), DURATION, emit(), EMPTY, ICON, items, listeners (+7 more)

### Community 79 - "client.test.ts"
Cohesion: 0.06
Nodes (34): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+26 more)

### Community 80 - "useTheme"
Cohesion: 0.13
Nodes (23): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, EventTicket(), MONTH, TIME (+15 more)

### Community 81 - "auth"
Cohesion: 0.05
Nodes (69): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+61 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "post.ts"
Cohesion: 0.23
Nodes (14): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), PostMediaInput, PostMediaInputSchema, BodyFields (+6 more)

### Community 84 - "actions/media.ts"
Cohesion: 0.22
Nodes (13): applyProfileImagesAction(), Result, SIGNED_OUT, findLinkPreview(), LinkPreviewState, toLinkPreviewState(), getLinkPreviewState(), normalizeLinkUrl() (+5 more)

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

### Community 94 - "services/settings.ts"
Cohesion: 0.06
Nodes (67): chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction() (+59 more)

### Community 97 - "api-v1.test.ts"
Cohesion: 0.17
Nodes (23): POST, POST, GET, getHomeFeedPage(), LONG, register(), signUp(), Call (+15 more)

### Community 99 - "use-link-preview.ts"
Cohesion: 0.38
Nodes (6): getLinkPreviewAction(), requestLinkPreviewAction(), LinkPreviewLookup, POLL_DELAYS, useLinkPreview(), LinkPreview

### Community 100 - "dotenv"
Cohesion: 0.40
Nodes (4): dotenv@^17.2.3, prisma@^7.6.0, dotenv, prisma

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.23
Nodes (11): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), Spoiler() (+3 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Conventions"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 113 - "validations/auth.ts"
Cohesion: 0.06
Nodes (36): message(), parse(), estimatePasswordStrength(), SITE_WORDS, userInputWords(), zxcvbn, CategoryDefinition, categoryDefinition() (+28 more)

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 903 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `web/package.json`, `fail`, `app-shell.tsx`, `web/package.json`, `ok`, `ref_react`, `blocks.test.ts`, `privacy/page.tsx`, `services/result.ts`, `sample-content.ts`, `services/reports.ts`, `profile-settings.tsx`, `quick-search.tsx`, `postPath`, `services/posts.ts`, `community-page-client.tsx`, `actions/settings.ts`, `app/layout.tsx`, `web/src/components/post/post-card.tsx`, `validations/search.ts`, `not-found-view.tsx`, `auth`, `actions/media.ts`, `[...missing]/page.tsx`, `services/settings.ts`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.06001796945193172 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `Chip`, `web/package.json`, `editor-preview.tsx`, `app-shell.tsx`, `not-found-view.tsx`, `styleguide-client.tsx`, `web/package.json`, `fail`, `rich-text-content.tsx`, `post-editor.tsx`, `profile-settings.tsx`, `web/src/components/ui/toast.tsx`, `community-page-client.tsx`, `ref_react`, `blocks.test.ts`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.031578947368421054 - nodes in this community are weakly interconnected._
- **Why does `linkifyjs` connect `shared/package.json` to `schema.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._