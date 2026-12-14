# Graph Report - 108-saved-posts  (2026-12-15)

## Corpus Check
- 645 files · ~296,814 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .toml 1, .prisma 1)

## Summary
- 4061 nodes · 14861 edges · 128 communities (112 shown, 16 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 144 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `560c71b1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- sidebar.tsx
- useTheme
- components/app-shell.tsx
- services/saved.ts
- editor.test.tsx
- dependencies
- ref_vitest
- web/package.json
- CommentThreadContext
- env
- react-native
- users
- with
- services/reports.ts
- communities
- rich-text.tsx
- users
- pages-preview.tsx
- scripts
- services/evidence.ts
- services/search.ts
- mobile/src/components/post/post-card.tsx
- validations/media.ts
- graphify skill (/graphify trigger)
- app/layout.tsx
- cn
- unit/data-export.test.ts
- theme/theme-provider.tsx
- search.test.ts
- GovernanceTab
- link-previews.test.ts
- Text
- services/media.ts
- client.test.ts
- services/notifications.ts
- api-communities.test.ts
- suggest.ts
- validations/auth.ts
- notifications-client.tsx
- Mobile sign-in sessions
- ok
- components.json
- schema.ts
- e2e-tests
- catalog
- [name].tsx
- useRichTextEditor
- dependencies
- Button
- compilerOptions
- e2e/fixtures.ts
- processor.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- session.tsx
- ref_react
- community-page-client.tsx
- api-v1.test.ts
- editor-preview.tsx
- validations/search.ts
- sample-content.ts
- scripts
- password-strength.ts
- editor-extensions.ts
- validations/media.ts
- app/layout.tsx
- next-auth.d.ts
- zip.ts
- services/mobile-auth.ts
- readableForeground
- link-previews.test.ts
- community-page-client.tsx
- client.test.ts
- services/communities.ts
- @auth/prisma-adapter
- eslint.config.js
- exports
- storage.ts
- link-preview-fetcher.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- markdown.ts
- CreateEventFormProps
- html.ts
- URL
- auth
- postcss.config.mjs
- { GET, POST }
- micromark-extension-gfm
- privacy/page.tsx
- QuickSearch
- search-page-client.tsx
- search/query.ts
- username-rules.test.ts
- with-api.ts
- ioredis
- rich-text-content.tsx
- shared/eslint.config.mjs
- scripts
- src/api.ts
- tailwind.config.ts
- post.ts
- [...missing]/page.tsx
- UploadTransport
- prisma/seed.ts
- Session
- scripts
- CreateEventFormProps
- mobile/tsconfig.json
- jest
- mobile/AGENTS.md
- users.ts
- security-headers.ts
- env.d.ts
- categories.ts
- services/posts.ts
- apiOk

## God Nodes (most connected - your core abstractions)
1. `cn()` - 176 edges
2. `Button()` - 154 edges
3. `ok()` - 108 edges
4. `fail()` - 105 edges
5. `useTheme()` - 96 edges
6. `auth` - 93 edges
7. `lucide-react` - 89 edges
8. `Text()` - 86 edges
9. `react-native` - 79 edges
10. `guard()` - 77 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Evidence and retention` --references--> `Media`  [INFERRED]
  docs/media/README.md → apps/mobile/src/app/(app)/compose.tsx
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → apps/web/src/types/next-auth.d.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (128 total, 16 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (95): dynamic, GlobalModerationPage(), metadata, BlockButton(), BlockedNotice(), InviteUserForm(), handleSubmit(), InviteUserFormProps (+87 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (97): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+89 more)

### Community 2 - "sidebar.tsx"
Cohesion: 0.03
Nodes (122): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction() (+114 more)

### Community 3 - "useTheme"
Cohesion: 0.07
Nodes (69): CloseBar(), Composer(), ComposerSkeleton(), ComposeScreen(), EditPost(), Media, NewPost(), TitleInput() (+61 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.09
Nodes (43): AppShell(), AppShellProps, Badge(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem, SidebarContent() (+35 more)

### Community 5 - "services/saved.ts"
Cohesion: 0.18
Nodes (17): apply(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+9 more)

### Community 6 - "editor.test.tsx"
Cohesion: 0.09
Nodes (35): AppLayout(), DismissButton(), Home(), TabsLayout(), Notifications(), Profile(), OnboardingStart(), Logo() (+27 more)

### Community 7 - "dependencies"
Cohesion: 0.04
Nodes (61): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1 (+53 more)

### Community 8 - "ref_vitest"
Cohesion: 0.10
Nodes (46): PATCH, getCommunityPosts(), getHomeFeed(), setup(), setup(), errorCode(), json(), makeAppUser() (+38 more)

### Community 9 - "web/package.json"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.06
Nodes (43): EditProfileScreen(), save(), DAY, DURATIONS, ScheduleEventScreen(), Offline(), EventTicket(), MONTH (+35 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "services/reports.ts"
Cohesion: 0.09
Nodes (35): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), reportRateLimit, communitySelect, createReport() (+27 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "rich-text.tsx"
Cohesion: 0.10
Nodes (34): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+26 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "pages-preview.tsx"
Cohesion: 0.19
Nodes (21): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SavedLoading() (+13 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.08
Nodes (47): blockFileAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction(), unblockFileAction() (+39 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.06
Nodes (38): ProfileScreen(), Kit(), Styleguide(), TONES, VARIANTS, CommentSummaryCard(), Context, MetaRow() (+30 more)

### Community 24 - "validations/media.ts"
Cohesion: 0.09
Nodes (23): expo-image-picker@~58.0.10, loadPicker(), pickPhotos(), PickResult, toPicked(), TYPES_BY_EXTENSION, uploader, ApplyProfileImagesSchema (+15 more)

### Community 26 - "app/layout.tsx"
Cohesion: 0.14
Nodes (16): Error(), PostNotFound(), CommunityNotFound(), Error(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound() (+8 more)

### Community 27 - "cn"
Cohesion: 0.11
Nodes (31): snapshot(), submit(), createPostAction(), Status, usePostComposer(), reset(), submit(), draftToFormData() (+23 more)

### Community 28 - "unit/data-export.test.ts"
Cohesion: 0.09
Nodes (33): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+25 more)

### Community 29 - "theme/theme-provider.tsx"
Cohesion: 0.07
Nodes (24): AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, cssVars(), Theme, ThemeContext, ThemeProvider() (+16 more)

### Community 31 - "GovernanceTab"
Cohesion: 0.08
Nodes (70): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+62 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.15
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "Text"
Cohesion: 0.09
Nodes (43): SavedComments(), SavedScreen(), Tab, CheckEmail(), resend(), ForgotPassword(), submit(), SignIn() (+35 more)

### Community 34 - "services/media.ts"
Cohesion: 0.04
Nodes (82): dynamic, GET(), sameToken(), RestrictedAccess, WEAKER, env(), envNumber(), evidenceRetentionDays() (+74 more)

### Community 35 - "client.test.ts"
Cohesion: 0.13
Nodes (17): css, dark, light, NOT_SHARED, primitives, baseCache, ColorRole, TintRole (+9 more)

### Community 36 - "services/notifications.ts"
Cohesion: 0.12
Nodes (22): getNotificationsAction(), markAllReadAction(), markReadAction(), LoginPage(), metadata, dynamic, generateMetadata(), NotificationsPage() (+14 more)

### Community 37 - "api-communities.test.ts"
Cohesion: 0.10
Nodes (40): DELETE, PATCH, PUT, PUT, GET, POST, POST, create() (+32 more)

### Community 38 - "suggest.ts"
Cohesion: 0.15
Nodes (19): useSuggestions(), go(), submit(), HighlightSegment, canSuggest(), communityFromPath(), normalizeQuery(), plain() (+11 more)

### Community 39 - "validations/auth.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 41 - "notifications-client.tsx"
Cohesion: 0.11
Nodes (16): EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, matches(), Message() (+8 more)

### Community 42 - "Mobile sign-in sessions"
Cohesion: 0.11
Nodes (23): addPhotos(), newId(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+15 more)

### Community 43 - "ok"
Cohesion: 0.11
Nodes (49): NO_USER, chooseUsername(), BlockedUser, blockUser(), isBlockedBetween(), unblockUser(), CommentRow, createComment() (+41 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "schema.ts"
Cohesion: 0.11
Nodes (30): postBodyExtensions(), autolinkDoc(), linkify(), visit(), children(), isObj(), isRichTextEmpty(), isSafeHref() (+22 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "[name].tsx"
Cohesion: 0.08
Nodes (43): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+35 more)

### Community 49 - "useRichTextEditor"
Cohesion: 0.14
Nodes (9): clearTimer(), keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom(), splitForEditor() (+1 more)

### Community 50 - "dependencies"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "Button"
Cohesion: 0.07
Nodes (75): checkUsernameAvailability(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, OnboardingPage(), SetPasswordPage() (+67 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "processor.ts"
Cohesion: 0.13
Nodes (19): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime(), MediaRejectedError (+11 more)

### Community 55 - "integration-tests"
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
Cohesion: 0.03
Nodes (109): PostScreen(), PostWithComments(), SORTS, CommentBar(), ComposerMode, PostCard, PostEvent(), showsBodyInCard() (+101 more)

### Community 62 - "ref_react"
Cohesion: 0.05
Nodes (49): SettingsLayout(), MOCK, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+41 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (71): rsvpEventAction(), UserMenu(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread() (+63 more)

### Community 64 - "api-v1.test.ts"
Cohesion: 0.17
Nodes (14): POST, GET, GET, getHomeFeedPage(), getMe(), LONG, register(), signUp() (+6 more)

### Community 65 - "editor-preview.tsx"
Cohesion: 0.09
Nodes (28): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, rich(), Section(), HiddenPhotos() (+20 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.22
Nodes (7): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SuggestParams

### Community 67 - "sample-content.ts"
Cohesion: 0.11
Nodes (24): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+16 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "password-strength.ts"
Cohesion: 0.15
Nodes (11): loadStrength(), PasswordStrengthState, StrengthModule, loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength (+3 more)

### Community 70 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (16): @tiptap/core@3.34.0, @tiptap/extension-heading@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, SpoilerMark, @tiptap/core (+8 more)

### Community 71 - "validations/media.ts"
Cohesion: 0.10
Nodes (28): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), userId(), save(), run() (+20 more)

### Community 72 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "zip.ts"
Cohesion: 0.18
Nodes (5): CentralEntry, deflate, dosDateTime(), ZipTooLargeError, ZipWriter

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.10
Nodes (37): POST, POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId() (+29 more)

### Community 76 - "readableForeground"
Cohesion: 0.20
Nodes (11): contrast(), luminance(), channelToLinear(), colorFromString(), hashString(), readableForeground(), relativeLuminance(), baseColors() (+3 more)

### Community 77 - "link-previews.test.ts"
Cohesion: 0.14
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 78 - "community-page-client.tsx"
Cohesion: 0.04
Nodes (70): useDemoVideoUrl(), EvidencePreview(), ago(), record(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview() (+62 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (37): expo-secure-store@~58.0.4, AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, OPTIONS, deviceName() (+29 more)

### Community 80 - "services/communities.ts"
Cohesion: 0.05
Nodes (61): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+53 more)

### Community 81 - "@auth/prisma-adapter"
Cohesion: 0.24
Nodes (13): byte(), clamp01(), hexToOklab(), mixOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex() (+5 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.20
Nodes (7): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.14
Nodes (14): exports, ./api, ./client, ./comments, ./composer, ./design, ./format, ./password-strength (+6 more)

### Community 84 - "storage.ts"
Cohesion: 0.20
Nodes (22): getMediaConfig(), MediaStorageConfig, UPLOAD_URL_TTL_SECONDS, bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+14 more)

### Community 85 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (19): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+11 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (24): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, typedRoutes (+16 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 90 - "markdown.ts"
Cohesion: 0.25
Nodes (7): blocks(), inline(), markdownToDoc(), paragraph(), RichTextBlock, RichTextListItem, RichTextTableRow

### Community 91 - "CreateEventFormProps"
Cohesion: 0.22
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 92 - "html.ts"
Cohesion: 0.08
Nodes (33): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+25 more)

### Community 94 - "auth"
Cohesion: 0.05
Nodes (66): chooseUsernameAction(), blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), CommentActionResult, createCommentAction(), deleteCommentAction() (+58 more)

### Community 97 - "micromark-extension-gfm"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 98 - "privacy/page.tsx"
Cohesion: 0.14
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 99 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 100 - "search-page-client.tsx"
Cohesion: 0.11
Nodes (25): getEvidenceLogAction(), EditableRule, RulesSettingsClient(), RulesSettingsClientProps, AccessLog(), more(), ACTION_LABEL, count() (+17 more)

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "username-rules.test.ts"
Cohesion: 0.50
Nodes (4): message(), parse(), RESERVED_USERNAMES, usernameSchema

### Community 103 - "with-api.ts"
Cohesion: 0.07
Nodes (65): POST, POST, GET, POST, POST, PUT, GET, GET (+57 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.17
Nodes (12): InlinePart, InlineRun, inlineRuns(), LinkMark, MARK_ORDER, sameLink(), sortMarks(), spoilerLink() (+4 more)

### Community 106 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.06
Nodes (51): GET, POST, GET, POST, GET, POST, DELETE, create() (+43 more)

### Community 109 - "tailwind.config.ts"
Cohesion: 0.20
Nodes (4): colors, roles, TINT_ROLES, WEB_NAME

### Community 110 - "post.ts"
Cohesion: 0.21
Nodes (15): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), PostMediaInput, BodyFields (+7 more)

### Community 113 - "prisma/seed.ts"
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

### Community 122 - "users.ts"
Cohesion: 0.07
Nodes (48): getSavedCommentsAction(), getSavedPostsAction(), SIGNED_OUT, GET, GET, GET, GET, GET (+40 more)

### Community 124 - "security-headers.ts"
Cohesion: 0.15
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 135 - "categories.ts"
Cohesion: 0.21
Nodes (7): CategoryDefinition, categoryDefinition(), describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey

### Community 136 - "services/posts.ts"
Cohesion: 0.06
Nodes (51): applyProfileImagesAction(), Result, SIGNED_OUT, metadata, Params, PostRedirectPage(), publicMediaUrl(), displayUrl() (+43 more)

### Community 139 - "apiOk"
Cohesion: 0.24
Nodes (12): dynamic, findPost, generateMetadata(), Params, PostPage(), blocksOf(), commentSelect(), getComment() (+4 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1073 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `sidebar.tsx`, `components/app-shell.tsx`, `dependencies`, `services/posts.ts`, `apiOk`, `services/reports.ts`, `services/evidence.ts`, `app/layout.tsx`, `GovernanceTab`, `services/notifications.ts`, `suggest.ts`, `validations/auth.ts`, `notifications-client.tsx`, `ref_react`, `community-page-client.tsx`, `sample-content.ts`, `app/layout.tsx`, `community-page-client.tsx`, `services/communities.ts`, `auth`, `privacy/page.tsx`, `search-page-client.tsx`, `[...missing]/page.tsx`, `users.ts`, `security-headers.ts`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.051700208188757805 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `community-page-client.tsx` to `Chip`, `editor-preview.tsx`, `QuickSearch`, `components/app-shell.tsx`, `services/saved.ts`, `search-page-client.tsx`, `app/layout.tsx`, `notifications-client.tsx`, `Mobile sign-in sessions`, `community-page-client.tsx`, `pages-preview.tsx`, `Button`, `app/layout.tsx`, `ref_react`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0289395070948469 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `app/layout.tsx` to `Chip`, `editor-preview.tsx`, `components/app-shell.tsx`, `search-page-client.tsx`, `services/saved.ts`, `dependencies`, `notifications-client.tsx`, `Mobile sign-in sessions`, `community-page-client.tsx`, `Button`, `users.ts`, `ref_react`, `community-page-client.tsx`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `sidebar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.031444099378881984 - nodes in this community are weakly interconnected._