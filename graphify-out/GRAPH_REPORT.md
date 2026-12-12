# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 424 files · ~213,686 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2735 nodes · 9579 edges · 114 communities (97 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 80 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `03f12512`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- ErrorView
- web/package.json
- community-page-client.tsx
- report-sheet.tsx
- services/communities.ts
- access-log.tsx
- dependencies
- factories.ts
- devDependencies
- schema.ts
- env
- auth
- ER: Content & Interactions
- with
- actions/moderation.ts
- ER: Communities & Moderation
- fail
- ER: Auth & User Profiles
- page-skeletons.tsx
- scripts
- Media uploads (#31, #100)
- services/search.ts
- react
- post-card.ts
- Graphify Skill
- api-docs.test.ts
- post-draft.ts
- data-export.ts
- health.ts
- storage.ts
- InlineAlert
- safe-fetch.ts
- sample-content.ts
- services/reports.ts
- post.ts
- post-editor.tsx
- lucide-react
- quick-search.tsx
- services/notifications.ts
- password-reset.ts
- media-draft-editor.tsx
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- api-v1.test.ts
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
- cn
- services/media.ts
- upload-client.ts
- validations/search.ts
- search.test.ts
- scripts
- not-found-view.tsx
- loadSettings
- community-theme.ts
- queue.ts
- next-auth.d.ts
- validations/auth.ts
- services/mobile-auth.ts
- collect.ts
- sanitizeRichText
- services/settings.ts
- search/query.ts
- lib/comments.ts
- suggest/route.ts
- shared/eslint.config.mjs
- notifications-client.tsx
- QuickSearch
- validations/api.ts
- media-worker.ts
- media/config.ts
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- [id]/page.tsx
- URL
- account.ts
- postcss.config.mjs
- { GET, POST }
- clsx
- next-themes
- [name]/moderation/page.tsx
- prisma/seed.ts
- toast.tsx
- tailwind-merge
- link-previews.test.ts
- @tiptap/core
- @tiptap/extensions
- src/auth.ts
- @tiptap/pm@3.34.0
- Mobile sign-in sessions
- validations/mobile-auth.ts
- actions/blocks.ts
- @tiptap/starter-kit
- ioredis
- zod@catalog:

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `react` - 118 edges
4. `ok()` - 89 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `fail()` - 85 edges
8. `next` - 74 edges
9. `guard()` - 70 edges
10. `Chip()` - 67 edges

## Surprising Connections (you probably didn't know these)
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Adding an endpoint` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (114 total, 17 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.07
Nodes (74): dynamic, GlobalModerationPage(), metadata, EditableRule, Comment, CommentsTab(), CommentsTabProps, BlockedFiles() (+66 more)

### Community 1 - "ErrorView"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 2 - "web/package.json"
Cohesion: 0.09
Nodes (22): @auth/prisma-adapter@^2.11.1, nodemailer@^10.6.5, @prisma/client@^7.6.0, react-dom@^19.3.1, react-markdown@^10.1.0, @tiptap/extension-superscript@3.34.0, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-en@^4.1.2 (+14 more)

### Community 3 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (71): COMMUNITIES, SKELETONS, AuthPrompt(), BrandPanel(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo (+63 more)

### Community 4 - "report-sheet.tsx"
Cohesion: 0.07
Nodes (40): CommunitiesPage(), dynamic, metadata, dynamic, MyProfilePage(), AppShell(), buildNavItems(), useHideOnScroll() (+32 more)

### Community 5 - "services/communities.ts"
Cohesion: 0.09
Nodes (41): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+33 more)

### Community 6 - "access-log.tsx"
Cohesion: 0.07
Nodes (51): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+43 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (33): dependencies, @aresocial/shared@workspace:*, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, file-type@^22.3.0, ioredis@^5.10.1 (+25 more)

### Community 8 - "factories.ts"
Cohesion: 0.09
Nodes (54): adapter, globalForPrisma, pool, prisma, createComment(), getModerationPanel(), reportComment(), reportPost() (+46 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (36): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, applyMark(), Block(), Blocks(), Inline() (+28 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "auth"
Cohesion: 0.11
Nodes (29): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), createEventAction() (+21 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (41): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+33 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "fail"
Cohesion: 0.22
Nodes (31): removalAccess(), requestMediaRelocation(), restrictMedia(), assignModerator(), deleteCommunity(), deleteRule(), findPendingReport(), findUserByUsername() (+23 more)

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
Cohesion: 0.22
Nodes (8): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Storage layout, LinkPreview

### Community 22 - "services/search.ts"
Cohesion: 0.10
Nodes (32): searchRateLimit, searchSuggestRateLimit, communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities() (+24 more)

### Community 23 - "react"
Cohesion: 0.11
Nodes (25): SHOWCASE, LEVELS, TEXT_TONE, Logo(), LogoMark(), CommunityItem, SORTERS, View (+17 more)

### Community 24 - "post-card.ts"
Cohesion: 0.12
Nodes (27): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+19 more)

### Community 26 - "api-docs.test.ts"
Cohesion: 0.09
Nodes (20): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+12 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.14
Nodes (23): apply(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+15 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (32): dynamic, metadata, PrivacySettingsPage(), DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES (+24 more)

### Community 29 - "health.ts"
Cohesion: 0.29
Nodes (3): getMediaHealth(), HEALTH_LIMITS, MediaHealth

### Community 30 - "storage.ts"
Cohesion: 0.16
Nodes (21): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), globalForMedia, headUpload() (+13 more)

### Community 31 - "InlineAlert"
Cohesion: 0.12
Nodes (31): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction() (+23 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "sample-content.ts"
Cohesion: 0.08
Nodes (33): buildMockPosts(), metadata, StyleguidePage(), PostPreview(), ago(), c(), a(), b (+25 more)

### Community 34 - "services/reports.ts"
Cohesion: 0.10
Nodes (28): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, createReport(), getPlatformReports() (+20 more)

### Community 35 - "post.ts"
Cohesion: 0.16
Nodes (16): autolinkDoc(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), PostMediaInputSchema, BodyFields (+8 more)

### Community 36 - "post-editor.tsx"
Cohesion: 0.10
Nodes (27): LinkPopover(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+19 more)

### Community 37 - "lucide-react"
Cohesion: 0.10
Nodes (20): SettingsLayout(), EvidencePreview(), ago(), record(), ModPreview(), u(), MOCK, SettingsPreview() (+12 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.14
Nodes (23): Fetched, GROUPS, QuickSearchProps, Suggestions, useSuggestions(), go(), submit(), canSuggest() (+15 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.19
Nodes (16): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), markRead() (+8 more)

### Community 41 - "password-reset.ts"
Cohesion: 0.20
Nodes (15): sendPasswordResetEmail(), emailRateLimit, endAllMobileSessionsArgs(), checkPasswordResetToken(), findAccountByEmail(), findResetTarget(), hashToken(), PasswordResetLink (+7 more)

### Community 42 - "media-draft-editor.tsx"
Cohesion: 0.26
Nodes (12): LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), LinkPreviewLookup, POLL_DELAYS (+4 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.08
Nodes (43): RestrictedAccess, WEAKER, ensureLinkPreview(), attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages() (+35 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.10
Nodes (20): allowBuilds, esbuild, msgpackr-extract, prisma, @prisma/engines, nodemailer, catalog, eslint (+12 more)

### Community 48 - "api-v1.test.ts"
Cohesion: 0.06
Nodes (60): POST, POST, POST, GET, GET, GET, GET, CommunityPage() (+52 more)

### Community 49 - "cn"
Cohesion: 0.07
Nodes (51): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview() (+43 more)

### Community 50 - "actions/settings.ts"
Cohesion: 0.18
Nodes (18): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+10 more)

### Community 51 - "Button"
Cohesion: 0.08
Nodes (58): resetPasswordAction(), ForgotPasswordPage(), metadata, LoginPage(), metadata, SetPasswordPage(), metadata, ResetPasswordPage() (+50 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.12
Nodes (31): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+23 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.07
Nodes (42): publicMediaUrl(), displayUrl(), displayVariant(), linkPreviewKey(), mediaIdOfKey(), MediaVariants, parseVariants(), PUBLIC_DIR (+34 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.07
Nodes (35): dependencies, linkifyjs@catalog:, zod@catalog:, description, devDependencies, eslint@catalog:, @types/node@catalog:, typescript@catalog: (+27 more)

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
Nodes (21): clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, loginRateLimit, logRedisUnavailableOnce() (+13 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.17
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 63 - "cn"
Cohesion: 0.05
Nodes (57): AppShellProps, Badge(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem, SidebarContent(), UserMenu() (+49 more)

### Community 64 - "services/media.ts"
Cohesion: 0.09
Nodes (39): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+31 more)

### Community 65 - "upload-client.ts"
Cohesion: 0.23
Nodes (12): save(), useMediaUploads(), putFile(), schedule(), tick(), UploadError, uploadMedia(), UploadState (+4 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.14
Nodes (12): AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams (+4 more)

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
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 71 - "community-theme.ts"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 72 - "queue.ts"
Cohesion: 0.17
Nodes (14): bullmq@^6.7.13, DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+6 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "validations/auth.ts"
Cohesion: 0.12
Nodes (21): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+13 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.10
Nodes (35): POST, AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError, newRefreshToken(), newSession(), refreshTokenMatches() (+27 more)

### Community 76 - "collect.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.14
Nodes (21): updateThemeAction(), MainLayout(), ThemePreferenceSync(), sendEmailChangeEmail(), listMobileSessions(), asTheme(), emailChangeIdentifier(), getAccountSettings() (+13 more)

### Community 79 - "search/query.ts"
Cohesion: 0.35
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 80 - "lib/comments.ts"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 81 - "suggest/route.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "notifications-client.tsx"
Cohesion: 0.08
Nodes (32): EMPTY, Filter, FILTERS, Kind, KINDS, matches(), Message(), Notification (+24 more)

### Community 84 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 85 - "validations/api.ts"
Cohesion: 0.15
Nodes (14): GET, dynamic, HomePage(), metadata, getUserCommunities(), getHomeFeed(), getHomeFeedPage(), API_LIMITS (+6 more)

### Community 86 - "media-worker.ts"
Cohesion: 0.17
Nodes (24): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, variantKeys(), fetchLinkPreview(), failMedia() (+16 more)

### Community 87 - "media/config.ts"
Cohesion: 0.15
Nodes (14): dynamic, GET(), sameToken(), env(), envNumber(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION (+6 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "[id]/page.tsx"
Cohesion: 0.50
Nodes (4): metadata, Params, PostRedirectPage(), getPostLocation()

### Community 94 - "account.ts"
Cohesion: 0.13
Nodes (25): loginAction(), setPasswordAction(), handleSubmit(), handleSubmit(), deliver(), escapeHtml(), sendDataExportReadyEmail(), sendNewSignInEmail() (+17 more)

### Community 99 - "[name]/moderation/page.tsx"
Cohesion: 0.12
Nodes (17): CommunityModerationPage(), dynamic, generateMetadata(), Params, generateMetadata(), CommunitySettingsPage(), dynamic, generateMetadata() (+9 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 101 - "toast.tsx"
Cohesion: 0.09
Nodes (23): BlockButton(), BlockedNotice(), InviteUserForm(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS (+15 more)

### Community 103 - "link-previews.test.ts"
Cohesion: 0.14
Nodes (8): getPost(), enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes, sharp

### Community 106 - "src/auth.ts"
Cohesion: 0.13
Nodes (20): ConfirmEmailPage(), metadata, AccountRateLimited, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+12 more)

### Community 108 - "Mobile sign-in sessions"
Cohesion: 0.11
Nodes (17): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+9 more)

### Community 109 - "validations/mobile-auth.ts"
Cohesion: 0.27
Nodes (8): LoginSchema, deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 110 - "actions/blocks.ts"
Cohesion: 0.33
Nodes (6): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run(), unblockUser()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 744 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `lucide-react` to `Chip`, `web/package.json`, `community-page-client.tsx`, `report-sheet.tsx`, `services/communities.ts`, `access-log.tsx`, `dependencies`, `auth`, `actions/moderation.ts`, `react`, `post-card.ts`, `api-docs.test.ts`, `InlineAlert`, `sample-content.ts`, `services/reports.ts`, `quick-search.tsx`, `services/notifications.ts`, `api-v1.test.ts`, `actions/settings.ts`, `Button`, `app/layout.tsx`, `cn`, `services/media.ts`, `search.test.ts`, `not-found-view.tsx`, `loadSettings`, `suggest/route.ts`, `notifications-client.tsx`, `validations/api.ts`, `[...missing]/page.tsx`, `[id]/page.tsx`, `[name]/moderation/page.tsx`, `toast.tsx`, `src/auth.ts`, `actions/blocks.ts`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.06898096304591265 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Chip`, `web/package.json`, `community-page-client.tsx`, `report-sheet.tsx`, `dependencies`, `schema.ts`, `page-skeletons.tsx`, `post-card.ts`, `post-draft.ts`, `InlineAlert`, `post-editor.tsx`, `lucide-react`, `quick-search.tsx`, `media-draft-editor.tsx`, `cn`, `Button`, `app/layout.tsx`, `cn`, `upload-client.ts`, `community-theme.ts`, `validations/auth.ts`, `services/settings.ts`, `search/query.ts`, `notifications-client.tsx`, `toast.tsx`, `src/auth.ts`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `ErrorView`, `community-page-client.tsx`, `report-sheet.tsx`, `toast.tsx`, `lucide-react`, `not-found-view.tsx`, `post-editor.tsx`, `quick-search.tsx`, `src/auth.ts`, `media-draft-editor.tsx`, `actions/moderation.ts`, `cn`, `notifications-client.tsx`, `react`, `cn`, `InlineAlert`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `community-page-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06131320064058568 - nodes in this community are weakly interconnected._