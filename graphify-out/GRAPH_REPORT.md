# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 433 files · ~216,841 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2769 nodes · 9811 edges · 119 communities (106 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 85 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `c88e26d7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- ErrorView
- web/package.json
- community-page-client.tsx
- app-shell.tsx
- auth
- access-log.tsx
- dependencies
- factories.ts
- devDependencies
- schema.ts
- env
- postPath
- ER: Content & Interactions
- with
- actions/moderation.ts
- ER: Communities & Moderation
- ok
- ER: Auth & User Profiles
- page-skeletons.tsx
- scripts
- Media uploads (#31, #100)
- services/search.ts
- utils.ts
- users.ts
- Graphify Skill
- api-docs.test.ts
- post-draft.ts
- data-export.ts
- services/comments.ts
- storage.ts
- onboarding-form.tsx
- safe-fetch.ts
- sample-content.ts
- services/reports.ts
- api-v1.test.ts
- post-editor.tsx
- lucide-react
- quick-search.tsx
- services/notifications.ts
- apiOk
- Button
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- with-api.ts
- cn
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
- post-card.tsx
- actions/media.ts
- upload-client.ts
- search-page-client.tsx
- search.test.ts
- scripts
- not-found-view.tsx
- loadSettings
- community-theme.ts
- queue.ts
- next-auth.d.ts
- password-strength.ts
- services/mobile-auth.ts
- collect.ts
- sanitizeRichText
- validations.test.ts
- search/query.ts
- lib/comments.ts
- services/communities.ts
- shared/eslint.config.mjs
- actions/auth.ts
- categories.ts
- validations/api.ts
- link-preview-fetcher.ts
- media/config.ts
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- loginHref
- URL
- services/settings.ts
- postcss.config.mjs
- { GET, POST }
- src/api.ts
- next-themes
- [name]/moderation/page.tsx
- prisma/seed.ts
- toast.tsx
- tailwind-merge
- sharp
- (main)/layout.tsx
- rich-text-content.tsx
- src/auth.ts
- register-form.tsx
- Mobile sign-in sessions
- validations/mobile-auth.ts
- [name]/page.tsx
- [slug]/page.tsx
- ioredis
- validations/auth.ts
- markdown-content.tsx
- communities/page.tsx
- NotificationsPreview
- PostPreview
- @prisma/client@^7.6.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `react` - 118 edges
4. `ok()` - 95 edges
5. `fail()` - 91 edges
6. `lucide-react` - 88 edges
7. `auth` - 86 edges
8. `next` - 74 edges
9. `guard()` - 70 edges
10. `Chip()` - 67 edges

## Surprising Connections (you probably didn't know these)
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → apps/web/src/actions/media.ts
- `Adding an endpoint` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/access.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (119 total, 13 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (83): Comment, CommentsTab(), CommentsTabProps, ACTIONS, DAY, FALLBACK, Group, ModLogEntry (+75 more)

### Community 1 - "ErrorView"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (26): @aresocial/shared@workspace:*, clsx@^2.1.1, file-type@^22.3.0, @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/react@3.34.0 (+18 more)

### Community 3 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (61): dynamic, GlobalModerationPage(), metadata, AuthPrompt(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo (+53 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.09
Nodes (43): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), CreatePostLink(), MobileTabBar(), renderItem() (+35 more)

### Community 5 - "auth"
Cohesion: 0.16
Nodes (21): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction() (+13 more)

### Community 6 - "access-log.tsx"
Cohesion: 0.07
Nodes (40): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+32 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, jose@^6.3.1 (+27 more)

### Community 8 - "factories.ts"
Cohesion: 0.09
Nodes (56): adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), archiveEvidence(), createPost() (+48 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (31): SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocksText(), blockText() (+23 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "postPath"
Cohesion: 0.27
Nodes (8): CreatePostState, PostActionResult, votePostAction(), metadata, Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "actions/moderation.ts"
Cohesion: 0.10
Nodes (42): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+34 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "ok"
Cohesion: 0.08
Nodes (82): dynamic, EvidencePage(), metadata, removalAccess(), requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER (+74 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.18
Nodes (22): COMMUNITIES, SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading() (+14 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "Media uploads (#31, #100)"
Cohesion: 0.17
Nodes (10): cleanupMedia(), Access levels, Cleanup, Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally, Scaling notes (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.09
Nodes (40): GET(), PRIVATE, STATUS, communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context (+32 more)

### Community 23 - "utils.ts"
Cohesion: 0.13
Nodes (19): ForgotPasswordPage(), metadata, metadata, ResetPasswordPage(), metadata, StatusCard(), VerifyPage(), AuthShell() (+11 more)

### Community 24 - "users.ts"
Cohesion: 0.16
Nodes (17): GET, dynamic, findUser, generateMetadata(), Params, UserProfilePage(), findPostCards(), postCardInclude() (+9 more)

### Community 26 - "api-docs.test.ts"
Cohesion: 0.22
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.12
Nodes (29): createPostAction(), draftMedia(), apply(), Status, usePostComposer(), reset(), submit(), draftProblem() (+21 more)

### Community 28 - "data-export.ts"
Cohesion: 0.10
Nodes (14): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry (+6 more)

### Community 29 - "services/comments.ts"
Cohesion: 0.08
Nodes (28): EventActionResult, HEALTH_LIMITS, MediaHealth, NO_USER, PostCardRow, visiblePostWhere, BlockedUser, deleteComment() (+20 more)

### Community 30 - "storage.ts"
Cohesion: 0.13
Nodes (30): { config, s3 }, origins, variantKeys(), bucketName(), clients(), deleteObjects(), globalForMedia, headUpload() (+22 more)

### Community 31 - "onboarding-form.tsx"
Cohesion: 0.28
Nodes (13): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), metadata, OnboardingPage(), ChooseUsernamePage(), handleSubmit(), OnboardingForm() (+5 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "sample-content.ts"
Cohesion: 0.09
Nodes (36): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+28 more)

### Community 34 - "services/reports.ts"
Cohesion: 0.12
Nodes (24): communitySelect, createReport(), getPlatformReports(), getReportOptions(), isCommunityStaff(), itemWhere(), moderatedCommunity(), NOUN (+16 more)

### Community 35 - "api-v1.test.ts"
Cohesion: 0.19
Nodes (22): POST, POST, GET, LONG, register(), signUp(), Call, ctx() (+14 more)

### Community 36 - "post-editor.tsx"
Cohesion: 0.11
Nodes (24): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+16 more)

### Community 37 - "lucide-react"
Cohesion: 0.16
Nodes (12): SettingsLayout(), MOCK, EditableRule, RulesSettingsClient(), RulesSettingsClientProps, RoutedSettingsShell(), SETTINGS_SECTIONS, SettingsSection (+4 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.15
Nodes (23): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+15 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.21
Nodes (14): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), markAllRead(), markRead(), update() (+6 more)

### Community 41 - "apiOk"
Cohesion: 0.21
Nodes (18): POST, POST, POST, POST, POST, GET, API_STATUS, apiFail() (+10 more)

### Community 42 - "Button"
Cohesion: 0.10
Nodes (31): HiddenPhotos(), State, LinkPopover(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+23 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.14
Nodes (23): attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), Cursor, CursorSchema, decodeCursor() (+15 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.24
Nodes (10): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_TEXT_LIMITS, LinkMetadata, NAMED (+2 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.10
Nodes (20): allowBuilds, esbuild, msgpackr-extract, prisma, @prisma/engines, nodemailer, catalog, eslint (+12 more)

### Community 48 - "with-api.ts"
Cohesion: 0.11
Nodes (23): POST, POST, POST, readJson(), ApiContext, ApiOptions, AuthMode, firstIssue() (+15 more)

### Community 49 - "cn"
Cohesion: 0.09
Nodes (37): useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), SettingsPreview(), PALETTE, Posts, StyleguideClient() (+29 more)

### Community 50 - "actions/settings.ts"
Cohesion: 0.11
Nodes (27): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+19 more)

### Community 51 - "Button"
Cohesion: 0.06
Nodes (73): resetPasswordAction(), setPasswordAction(), createEventAction(), reviewPlatformReportAction(), SetPasswordPage(), handleSubmit(), metadata, VerifyEmailPage() (+65 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (42): appRoot, nextConfig, workspaceRoot, vite@^8.4.2, { databaseUrl, redisUrl }, contentSecurityPolicy(), Env, Header (+34 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.07
Nodes (31): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, publicMediaUrl(), mediaIdOfKey(), PUBLIC_DIR, PUBLIC_DIRS (+23 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.06
Nodes (36): nodeBuiltins, dependencies, linkifyjs@catalog:, zod@catalog:, description, devDependencies, eslint@catalog:, @types/node@catalog: (+28 more)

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
Nodes (22): apiRateLimit, clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce() (+14 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.19
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 63 - "post-card.tsx"
Cohesion: 0.06
Nodes (59): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), rsvpEventAction() (+51 more)

### Community 64 - "actions/media.ts"
Cohesion: 0.11
Nodes (24): getLinkPreviewAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, LinkPreviewLookup, POLL_DELAYS, useLinkPreview(), ensureLinkPreview() (+16 more)

### Community 65 - "upload-client.ts"
Cohesion: 0.14
Nodes (21): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), ImagesCard(), pick(), save() (+13 more)

### Community 66 - "search-page-client.tsx"
Cohesion: 0.12
Nodes (21): AccessLog(), NoResults(), Pagination(), ResultList(), SearchPageClient(), go(), submit(), SORT_ICONS (+13 more)

### Community 67 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "loadSettings"
Cohesion: 0.14
Nodes (17): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+9 more)

### Community 71 - "community-theme.ts"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 72 - "queue.ts"
Cohesion: 0.22
Nodes (14): DataExportJob, enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE, MediaJobName, mediaQueue() (+6 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "password-strength.ts"
Cohesion: 0.25
Nodes (8): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.12
Nodes (23): AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError, newRefreshToken(), newSession(), refreshTokenMatches(), refreshTokenSession() (+15 more)

### Community 76 - "collect.ts"
Cohesion: 0.22
Nodes (11): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+3 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "validations.test.ts"
Cohesion: 0.15
Nodes (14): passwordSchema(), RegisterSchema, AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, COMMENT_LIMITS (+6 more)

### Community 79 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 80 - "lib/comments.ts"
Cohesion: 0.20
Nodes (7): buildCommentTree(), order(), COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 81 - "services/communities.ts"
Cohesion: 0.14
Nodes (16): getModerationContext(), getModeratorScope(), ModerationContext, addRule(), canEditRules(), getCommunityIdByName(), getCommunityRules(), getRulesSettings() (+8 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): eslintConfig, eslint-config-next@^16.5.1, eslint-config-next

### Community 83 - "actions/auth.ts"
Cohesion: 0.18
Nodes (15): FormResult, loginAction(), loginWithGithub(), logoutAction(), requestPasswordResetAction(), resendVerificationEmailAction(), signIn, signOut (+7 more)

### Community 84 - "categories.ts"
Cohesion: 0.20
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

### Community 85 - "validations/api.ts"
Cohesion: 0.16
Nodes (14): GET, GET, getCommunityId(), getCommunityPostsPage(), checkUsername(), UsernameAvailability, API_LIMITS, COMMUNITY_POST_SORTS (+6 more)

### Community 86 - "link-preview-fetcher.ts"
Cohesion: 0.15
Nodes (21): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, LINK_HTML_MAX_BYTES (+13 more)

### Community 87 - "media/config.ts"
Cohesion: 0.13
Nodes (18): dynamic, GET(), sameToken(), env(), envNumber(), getMediaConfig(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS (+10 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "loginHref"
Cohesion: 0.22
Nodes (9): LoginPage(), metadata, dynamic, MyProfilePage(), authConfig, buildNavItems(), loginHref(), safeCallbackUrl() (+1 more)

### Community 94 - "services/settings.ts"
Cohesion: 0.06
Nodes (67): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), passwordStrengthError() (+59 more)

### Community 97 - "src/api.ts"
Cohesion: 0.16
Nodes (14): Reference, ApiErrorCode, CommunityEvent, CommunityModerator, CommunityResponse, CommunityRule, MeResponse, MessageResponse (+6 more)

### Community 99 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (12): CommunityModerationPage(), dynamic, generateMetadata(), Params, generateMetadata(), CommunitySettingsPage(), dynamic, generateMetadata() (+4 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 101 - "toast.tsx"
Cohesion: 0.14
Nodes (16): BlockButton(), close(), DURATION, emit(), EMPTY, ICON, items, listeners (+8 more)

### Community 104 - "(main)/layout.tsx"
Cohesion: 0.23
Nodes (10): MainLayout(), generateMetadata(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications() (+2 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 106 - "src/auth.ts"
Cohesion: 0.17
Nodes (11): dynamic, GET(), PRIVATE, ConfirmEmailPage(), metadata, AccountRateLimited, githubIPv4Fetch(), handlers (+3 more)

### Community 107 - "register-form.tsx"
Cohesion: 0.31
Nodes (8): registerAction(), toVerificationForm(), metadata, RegisterPage(), GithubIcon(), OAuthButtons(), RegisterForm(), handleSubmit()

### Community 108 - "Mobile sign-in sessions"
Cohesion: 0.11
Nodes (16): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+8 more)

### Community 109 - "validations/mobile-auth.ts"
Cohesion: 0.27
Nodes (8): LoginSchema, deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 110 - "[name]/page.tsx"
Cohesion: 0.31
Nodes (9): GET, CommunityPage(), dynamic, Params, SearchParams, getCommunityOverview(), getUpcomingEvents(), getCommunityPosts() (+1 more)

### Community 111 - "[slug]/page.tsx"
Cohesion: 0.31
Nodes (10): dynamic, findPost, generateMetadata(), Params, PostPage(), BlockedNotice(), getPostComments(), getCommunitySummary() (+2 more)

### Community 113 - "validations/auth.ts"
Cohesion: 0.24
Nodes (8): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, RESERVED_USERNAMES, SetPasswordSchema, usernameSchema

### Community 114 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, components, previewComponents, react-markdown, remark-gfm

### Community 115 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 116 - "NotificationsPreview"
Cohesion: 1.00
Nodes (3): NotificationsPreview(), ago(), n()

### Community 117 - "PostPreview"
Cohesion: 1.00
Nodes (3): PostPreview(), ago(), c()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 743 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `lucide-react` to `Chip`, `web/package.json`, `community-page-client.tsx`, `app-shell.tsx`, `auth`, `dependencies`, `postPath`, `actions/moderation.ts`, `ok`, `services/search.ts`, `utils.ts`, `users.ts`, `services/comments.ts`, `onboarding-form.tsx`, `sample-content.ts`, `services/reports.ts`, `quick-search.tsx`, `services/notifications.ts`, `Button`, `actions/settings.ts`, `Button`, `fixtures.ts`, `app/layout.tsx`, `post-card.tsx`, `actions/media.ts`, `search-page-client.tsx`, `search.test.ts`, `not-found-view.tsx`, `loadSettings`, `actions/auth.ts`, `[...missing]/page.tsx`, `loginHref`, `[name]/moderation/page.tsx`, `toast.tsx`, `(main)/layout.tsx`, `src/auth.ts`, `register-form.tsx`, `[name]/page.tsx`, `[slug]/page.tsx`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.05489171023151606 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `ErrorView`, `community-page-client.tsx`, `app-shell.tsx`, `access-log.tsx`, `actions/moderation.ts`, `page-skeletons.tsx`, `utils.ts`, `onboarding-form.tsx`, `sample-content.ts`, `post-editor.tsx`, `lucide-react`, `cn`, `Button`, `post-card.tsx`, `upload-client.ts`, `search-page-client.tsx`, `not-found-view.tsx`, `toast.tsx`, `src/auth.ts`, `register-form.tsx`, `[slug]/page.tsx`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `Chip`, `web/package.json`, `community-page-client.tsx`, `app-shell.tsx`, `access-log.tsx`, `dependencies`, `page-skeletons.tsx`, `utils.ts`, `users.ts`, `post-draft.ts`, `onboarding-form.tsx`, `sample-content.ts`, `post-editor.tsx`, `lucide-react`, `Button`, `cn`, `app/layout.tsx`, `post-card.tsx`, `actions/media.ts`, `upload-client.ts`, `search-page-client.tsx`, `community-theme.ts`, `password-strength.ts`, `toast.tsx`, `(main)/layout.tsx`, `rich-text-content.tsx`, `src/auth.ts`, `register-form.tsx`, `[slug]/page.tsx`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `community-page-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0688088283024992 - nodes in this community are weakly interconnected._