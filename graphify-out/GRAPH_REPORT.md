# Graph Report - arel_social  (2026-12-14)

## Corpus Check
- 565 files · ~261,320 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3587 nodes · 12555 edges · 130 communities (113 shown, 17 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 112 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `f070218c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- web/package.json
- services/result.ts
- app-shell.tsx
- media-draft-editor.tsx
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
- Text
- ER: Auth & User Profiles
- services/settings.ts
- scripts
- prisma/seed.ts
- services/search.ts
- ref_react
- ok
- Graphify Skill
- cn
- post-editor.tsx
- data-export.ts
- rich-text.tsx
- storage.ts
- html.ts
- safe-fetch.ts
- register.tsx
- evidence-search.tsx
- web/package.json
- with-api.ts
- src/api.ts
- quick-search.tsx
- services/notifications.ts
- src/api.ts
- post-editor.tsx
- post.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- post-list.tsx
- RichTextDoc
- dependencies
- Button
- compilerOptions
- e2e/fixtures.ts
- validations/media.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- session.tsx
- security-headers.ts
- community-page-client.tsx
- api-docs.test.ts
- validations/auth.ts
- validations/search.ts
- editor-preview.tsx
- scripts
- Button
- media.tsx
- validations/media.ts
- validations/api.ts
- next-auth.d.ts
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
- services/media.ts
- theme/theme-provider.tsx
- [...path]/route.ts
- expo
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- notifications-client.tsx
- URL
- services/evidence.ts
- postcss.config.mjs
- { GET, POST }
- resolveCommunityColor
- RichTextDoc
- markdown.ts
- with-api.ts
- prisma/seed.ts
- apiFail
- [slug]/page.tsx
- validations/evidence.ts
- design-tokens.test.ts
- next.config.ts
- scripts
- Mobile sign-in sessions
- shared/eslint.config.mjs
- send
- @aws-sdk/client-s3
- new-sign-in-email.test.ts
- integration/mobile-auth.test.ts
- Session
- scripts
- @tiptap/extension-table
- mobile/tsconfig.json
- zod@catalog:
- jest
- mobile/AGENTS.md
- security-headers.ts
- env.d.ts
- search/query.ts
- Media uploads (#31, #100)
- tailwind.config.ts
- design-tokens.test.ts
- next.config.ts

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

## Communities (130 total, 17 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (86): reviewPlatformReportAction(), EditableRule, RulesEditor(), RulesSettingsClient(), RulesSettingsClientProps, Comment, CommentsTab(), CommentsTabProps (+78 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (86): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+78 more)

### Community 2 - "web/package.json"
Cohesion: 0.06
Nodes (30): @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, bullmq@^6.7.13, clsx@^2.1.1, react@^19.3.1, @tiptap/core@3.34.0, @tiptap/extension-heading@3.34.0, @tiptap/extension-superscript@3.34.0 (+22 more)

### Community 3 - "services/result.ts"
Cohesion: 0.11
Nodes (18): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run(), NO_USER, BlockedUser, blockUser() (+10 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.08
Nodes (46): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), CreatePostLink(), MobileTabBar(), renderItem() (+38 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.27
Nodes (12): CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), Popover() (+4 more)

### Community 6 - "validations/media.ts"
Cohesion: 0.09
Nodes (42): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+34 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (39): dependencies, @aresocial/shared@workspace:*, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, file-type@^22.3.0, jose@^6.3.1, lucide-react@^1.7.0 (+31 more)

### Community 8 - "factories.ts"
Cohesion: 0.07
Nodes (61): isBlockedBetween(), createComment(), getCommunityPosts(), getPost(), reportComment(), SearchSuggestions, findProfileUser(), setup() (+53 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (31): SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks(), inline() (+23 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.09
Nodes (29): react-native-safe-area-context@~5.11.1, SIZES, ButtonProps, ButtonVariant, SIZES, VARIANTS, SOLID_ICON, ICONS (+21 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "page-skeletons.tsx"
Cohesion: 0.08
Nodes (74): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+66 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.09
Nodes (55): About(), CommunityHeader(), CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, Stat(), TIME (+47 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "services/settings.ts"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (37): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+29 more)

### Community 23 - "ref_react"
Cohesion: 0.12
Nodes (25): MOCK, SettingsPreview(), AccountSettings(), DevicesCard(), LinkedAccountsCard(), PreferencesSettings(), BlockedRow(), BlockedUsersCard() (+17 more)

### Community 24 - "ok"
Cohesion: 0.18
Nodes (15): GET, dynamic, findUser, generateMetadata(), Params, UserProfilePage(), hasBlocked(), isBlockedBy() (+7 more)

### Community 26 - "cn"
Cohesion: 0.06
Nodes (51): useDemoVideoUrl(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago() (+43 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.10
Nodes (35): apply(), createPostAction(), draftMedia(), handleEditSubmit(), Status, usePostComposer(), reset(), submit() (+27 more)

### Community 28 - "data-export.ts"
Cohesion: 0.08
Nodes (25): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry (+17 more)

### Community 29 - "rich-text.tsx"
Cohesion: 0.07
Nodes (40): react-native-enriched-html@^1.3.0, EditorSpike(), View_, EditorLayout(), EditorToolbar(), LinkSheet(), Separator(), ToolButton() (+32 more)

### Community 30 - "storage.ts"
Cohesion: 0.12
Nodes (28): { config, s3 }, origins, getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, REQUIRED (+20 more)

### Community 31 - "html.ts"
Cohesion: 0.11
Nodes (26): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+18 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "register.tsx"
Cohesion: 0.16
Nodes (41): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+33 more)

### Community 34 - "evidence-search.tsx"
Cohesion: 0.10
Nodes (22): SettingsLayout(), EvidencePreview(), ago(), record(), AccessLog(), ACTION_LABEL, count(), describe() (+14 more)

### Community 35 - "web/package.json"
Cohesion: 0.20
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

### Community 36 - "with-api.ts"
Cohesion: 0.22
Nodes (11): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, getRequestIp() (+3 more)

### Community 37 - "src/api.ts"
Cohesion: 0.11
Nodes (38): POST, DELETE, PATCH, PUT, PUT, GET, POST, getHomeFeedPage() (+30 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.13
Nodes (26): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+18 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.11
Nodes (27): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), dynamic, MyProfilePage() (+19 more)

### Community 41 - "src/api.ts"
Cohesion: 0.12
Nodes (33): POST, POST, GET, POST, POST, GET, POST, API_STATUS (+25 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.07
Nodes (42): LinkPopover(), apply(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+34 more)

### Community 43 - "post.ts"
Cohesion: 0.07
Nodes (51): metadata, Params, PostRedirectPage(), RestrictedAccess, WEAKER, attachPostImages(), checkPostImages(), MediaAttachError (+43 more)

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
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "post-list.tsx"
Cohesion: 0.06
Nodes (47): DismissButton(), FeedHeader(), Home(), ListFooter(), LoadingCards(), PostList(), ToastProvider(), commentKeys (+39 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.11
Nodes (16): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+8 more)

### Community 50 - "dependencies"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "Button"
Cohesion: 0.07
Nodes (71): checkUsernameAvailability(), requestPasswordResetAction(), resendVerificationEmailAction(), ConfirmEmailPage(), metadata, Error(), ForgotPasswordPage(), metadata (+63 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.15
Nodes (22): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), renditionKey(), fetchLinkPreview() (+14 more)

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

### Community 61 - "session.tsx"
Cohesion: 0.11
Nodes (21): expo-secure-store@~58.0.4, RootLayout(), RootNavigator(), onSignedOut(), screenAccess(), OPTIONS, secureTokens, SessionContext (+13 more)

### Community 62 - "security-headers.ts"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (92): dynamic, GlobalModerationPage(), metadata, UserMenu(), AuthPrompt(), BrandPanel(), SHOWCASE, CommentComposer() (+84 more)

### Community 64 - "api-docs.test.ts"
Cohesion: 0.13
Nodes (26): variantKeys(), failLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+18 more)

### Community 65 - "validations/auth.ts"
Cohesion: 0.06
Nodes (32): loadStrength(), PasswordStrengthState, StrengthModule, message(), parse(), estimatePasswordStrength(), PasswordStrength, SITE_WORDS (+24 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 67 - "editor-preview.tsx"
Cohesion: 0.08
Nodes (40): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+32 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "Button"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "media.tsx"
Cohesion: 0.14
Nodes (21): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+13 more)

### Community 71 - "validations/media.ts"
Cohesion: 0.08
Nodes (35): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariants, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+27 more)

### Community 72 - "validations/api.ts"
Cohesion: 0.10
Nodes (18): GET, getCommunityId(), getCommunityPostsPage(), ApiClient, ApiClientOptions, Auth, FetchResponse, RequestOptions (+10 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "[slug]/page.tsx"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 75 - "Mobile sign-in sessions"
Cohesion: 0.08
Nodes (45): POST, POST, POST, readJson(), escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken() (+37 more)

### Community 76 - "theme.ts"
Cohesion: 0.18
Nodes (14): baseCache, baseColors(), LAYOUT, resolve(), TintRole, BaseRole, ColorScheme, FONTS (+6 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "color.ts"
Cohesion: 0.08
Nodes (34): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTab(), GovernanceTabProps, Moderator, Perms, PERMS (+26 more)

### Community 79 - "ApiRequestError"
Cohesion: 0.12
Nodes (19): ApiRequestError, createApiClient(), accessToken(), post(), read(), refresh(), request(), send() (+11 more)

### Community 80 - "services/communities.ts"
Cohesion: 0.07
Nodes (43): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+35 more)

### Community 81 - "auth"
Cohesion: 0.05
Nodes (80): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), addRuleAction() (+72 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.20
Nodes (7): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.06
Nodes (53): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+45 more)

### Community 85 - "theme/theme-provider.tsx"
Cohesion: 0.12
Nodes (16): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, cssVars(), Theme, ThemeContext (+8 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (24): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, typedRoutes (+16 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "notifications-client.tsx"
Cohesion: 0.11
Nodes (14): components, previewComponents, EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS (+6 more)

### Community 94 - "services/evidence.ts"
Cohesion: 0.13
Nodes (22): communitySelect, createReport(), getPlatformReports(), getReportOptions(), isCommunityStaff(), itemWhere(), moderatedCommunity(), NOUN (+14 more)

### Community 97 - "resolveCommunityColor"
Cohesion: 0.27
Nodes (12): communityThemeStyle(), contrast(), luminance(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, hashString(), isHexColor() (+4 more)

### Community 98 - "RichTextDoc"
Cohesion: 0.15
Nodes (15): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+7 more)

### Community 99 - "markdown.ts"
Cohesion: 0.16
Nodes (23): CommentBody(), useToast(), asDeleted(), bumpCommentCount(), patchComment(), useAddComment(), useDeleteComment(), useEditComment() (+15 more)

### Community 100 - "with-api.ts"
Cohesion: 0.16
Nodes (13): POST, ApiContext, ApiOptions, AuthMode, firstIssue(), HandlerResult, queryObject(), RouteContext (+5 more)

### Community 101 - "prisma/seed.ts"
Cohesion: 0.35
Nodes (9): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext() (+1 more)

### Community 102 - "apiFail"
Cohesion: 0.20
Nodes (15): GET, GET, PUT, apiFail(), blocksOf(), commentSelect(), getComment(), getPostComments() (+7 more)

### Community 103 - "[slug]/page.tsx"
Cohesion: 0.25
Nodes (10): dynamic, findPost, generateMetadata(), Params, PostPage(), BlockButton(), BlockedNotice(), useBlock() (+2 more)

### Community 104 - "validations/evidence.ts"
Cohesion: 0.20
Nodes (8): BlockHashSchema, EVIDENCE_ACTIONS, EVIDENCE_LIMITS, EvidenceActionName, EvidenceLogQuerySchema, EvidenceSearchSchema, LegalHoldSchema, SHA256_PATTERN

### Community 105 - "design-tokens.test.ts"
Cohesion: 0.13
Nodes (22): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+14 more)

### Community 106 - "next.config.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Mobile sign-in sessions"
Cohesion: 0.08
Nodes (23): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+15 more)

### Community 109 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 113 - "integration/mobile-auth.test.ts"
Cohesion: 0.05
Nodes (93): chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), resetPasswordAction() (+85 more)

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

### Community 124 - "security-headers.ts"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 127 - "search/query.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 129 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Storage layout

### Community 133 - "tailwind.config.ts"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

### Community 134 - "design-tokens.test.ts"
Cohesion: 0.25
Nodes (5): css, dark, light, NOT_SHARED, primitives

### Community 135 - "next.config.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 962 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `web/package.json`, `services/result.ts`, `app-shell.tsx`, `validations/media.ts`, `dependencies`, `next.config.ts`, `page-skeletons.tsx`, `ref_react`, `ok`, `cn`, `evidence-search.tsx`, `with-api.ts`, `quick-search.tsx`, `services/notifications.ts`, `post.ts`, `security-headers.ts`, `community-page-client.tsx`, `editor-preview.tsx`, `Button`, `color.ts`, `services/communities.ts`, `auth`, `services/media.ts`, `[...missing]/page.tsx`, `notifications-client.tsx`, `services/evidence.ts`, `RichTextDoc`, `[slug]/page.tsx`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.054184132898618224 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `Chip`, `web/package.json`, `editor-preview.tsx`, `app-shell.tsx`, `Button`, `evidence-search.tsx`, `dependencies`, `[slug]/page.tsx`, `media-draft-editor.tsx`, `post-editor.tsx`, `design-tokens.test.ts`, `color.ts`, `ref_react`, `ok`, `cn`, `notifications-client.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.03268641470888662 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `evidence-search.tsx`, `editor-preview.tsx`, `app-shell.tsx`, `Button`, `media-draft-editor.tsx`, `[slug]/page.tsx`, `services/notifications.ts`, `post-editor.tsx`, `color.ts`, `ref_react`, `cn`, `notifications-client.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._