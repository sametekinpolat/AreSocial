# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 583 files · ~269,841 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3680 nodes · 13143 edges · 147 communities (125 shown, 22 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 121 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a15f59f7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- dependencies
- web/package.json
- data-export.ts
- post.ts
- password-strength.ts
- services/evidence.ts
- dependencies
- integration/media.test.ts
- devDependencies
- schema.ts
- env
- Text
- users
- with
- actions/moderation.ts
- communities
- theme/theme-provider.tsx
- users
- page-skeletons.tsx
- scripts
- session-version.ts
- services/search.ts
- account-settings.tsx
- next
- graphify skill (/graphify trigger)
- cn
- post-draft.ts
- data-export.ts
- rich-text.tsx
- storage.ts
- actions/auth.ts
- safe-fetch.ts
- Button
- services/settings.ts
- categories.ts
- validations/search.ts
- api-v1.test.ts
- quick-search.tsx
- postPath
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- link-metadata.ts
- e2e-tests
- catalog
- session.tsx
- html.ts
- dependencies
- ref_react
- compilerOptions
- e2e/fixtures.ts
- media-processing.test.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- use-rich-text-editor.ts
- app/layout.tsx
- web/src/components/post/post-card.tsx
- services/reports.ts
- validations/api.ts
- loginHref
- sample-content.ts
- scripts
- not-found-view.tsx
- useTheme
- pages-preview.tsx
- src/api.ts
- next-auth.d.ts
- keys.ts
- services/mobile-auth.ts
- theme.ts
- mobile/package.json
- cn
- client.test.ts
- auth
- actions/settings.ts
- eslint.config.js
- exports
- services/media.ts
- [name].tsx
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- web/src/components/ui/toast.tsx
- URL
- devDependencies
- postcss.config.mjs
- { GET, POST }
- api-posts.test.ts
- services/blocks.ts
- [id].tsx
- password-strength.ts
- search/query.ts
- validations/auth.ts
- [id]/comments/route.ts
- link-metadata.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- Conventions
- processor.ts
- link-previews.test.ts
- ioredis
- link-preview-fetcher.ts
- password-reset.ts
- Session
- scripts
- sanitizeRichText
- mobile/tsconfig.json
- loginHref
- jest
- link-preview-store.ts
- mobile/AGENTS.md
- design-tokens.test.ts
- Media uploads (#31, #100)
- security-headers.ts
- env.d.ts
- metro.config.js
- color.ts
- permissions.ts
- next.config.ts
- ioredis
- enriched-html.tsx
- fields
- web/eslint.config.mjs
- dotenv
- shared/eslint.config.mjs
- @aresocial/shared@workspace:*
- @expo-google-fonts/bricolage-grotesque
- @expo-google-fonts/figtree
- expo-status-bar
- @shopify/flash-list
- nodemailer
- react-dom@^19.3.1
- @tiptap/core
- @zxcvbn-ts/language-en@^4.1.2

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 102 edges
4. `fail()` - 98 edges
5. `lucide-react` - 88 edges
6. `Text()` - 87 edges
7. `auth` - 86 edges
8. `next` - 74 edges
9. `guard()` - 73 edges
10. `useTheme()` - 69 edges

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

## Communities (147 total, 22 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (94): dynamic, GlobalModerationPage(), metadata, InviteUserForm(), handleSubmit(), InviteUserFormProps, Comment, CommentsTab() (+86 more)

### Community 1 - "dependencies"
Cohesion: 0.07
Nodes (27): dependencies, expo-constants@~58.0.16, expo-dev-client@~58.0.23, expo-image@~58.0.19, expo-router@~58.1.0, expo-video@~58.0.14, expo-web-browser@~58.1.0, lucide-react-native@^1.90.0 (+19 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (28): @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, pg@^8.20.0, rate-limiter-flexible@^10.0.1, shadcn@^4.1.1, tailwind-merge@^3.5.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0 (+20 more)

### Community 3 - "data-export.ts"
Cohesion: 0.09
Nodes (35): dynamic, GET(), PRIVATE, dynamic, metadata, PrivacySettingsPage(), DATA_EXPORT_LIMITS, dataExportJobLimits() (+27 more)

### Community 4 - "post.ts"
Cohesion: 0.06
Nodes (53): SettingsLayout(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+45 more)

### Community 5 - "password-strength.ts"
Cohesion: 0.28
Nodes (12): CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), Popover() (+4 more)

### Community 6 - "services/evidence.ts"
Cohesion: 0.07
Nodes (51): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+43 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (37): dependencies, @aresocial/shared@workspace:*, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, jose@^6.3.1 (+29 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.09
Nodes (54): adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), getPlatformModerationOverview(), reportComment() (+46 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (40): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, toPostCardData(), autolinkDoc(), linkify(), visit() (+32 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "Text"
Cohesion: 0.08
Nodes (58): About(), CommunityHeader(), Stat(), PostWithComments(), ProfileScreen(), Kit(), Styleguide(), TONES (+50 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "actions/moderation.ts"
Cohesion: 0.08
Nodes (83): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+75 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "theme/theme-provider.tsx"
Cohesion: 0.11
Nodes (28): EventTicket(), MONTH, TIME, WEEKDAY, tapFeedback(), VoteButton(), VoteControl(), press() (+20 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "session-version.ts"
Cohesion: 0.16
Nodes (10): pool, prisma, checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign() (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.10
Nodes (38): searchRateLimit, searchSuggestRateLimit, communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll() (+30 more)

### Community 23 - "account-settings.tsx"
Cohesion: 0.15
Nodes (20): MOCK, AccountSettings(), DevicesCard(), EmailCard(), LinkedAccountsCard(), PasswordCard(), PLATFORM_LABEL, Props (+12 more)

### Community 24 - "next"
Cohesion: 0.09
Nodes (26): ConfirmEmailPage(), metadata, Error(), ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata (+18 more)

### Community 26 - "cn"
Cohesion: 0.07
Nodes (43): useDemoVideoUrl(), EvidencePreview(), ago(), record(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview() (+35 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.16
Nodes (20): createPostAction(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+12 more)

### Community 28 - "data-export.ts"
Cohesion: 0.15
Nodes (5): CentralEntry, deflate, dosDateTime(), ZipTooLargeError, ZipWriter

### Community 29 - "rich-text.tsx"
Cohesion: 0.07
Nodes (40): EditorSpike(), View_, EditorLayout(), EditorToolbar(), LinkSheet(), Separator(), ToolButton(), RichTextEditor() (+32 more)

### Community 30 - "storage.ts"
Cohesion: 0.29
Nodes (4): @aws-sdk/client-s3@^3.1188.0, { config, s3 }, origins, @aws-sdk/client-s3

### Community 31 - "actions/auth.ts"
Cohesion: 0.10
Nodes (35): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction() (+27 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.16
Nodes (14): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+6 more)

### Community 33 - "Button"
Cohesion: 0.14
Nodes (47): EditProfileScreen(), save(), CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit() (+39 more)

### Community 34 - "services/settings.ts"
Cohesion: 0.12
Nodes (25): updateThemeAction(), PATCH, MainLayout(), ThemePreferenceSync(), asTheme(), confirmEmailChange(), emailChangeIdentifier(), getThemePreference() (+17 more)

### Community 35 - "categories.ts"
Cohesion: 0.20
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

### Community 36 - "validations/search.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.10
Nodes (46): POST, POST, DELETE, PUT, PUT, GET, PUT, GET (+38 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.13
Nodes (27): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+19 more)

### Community 39 - "postPath"
Cohesion: 0.14
Nodes (20): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), metadata, Params (+12 more)

### Community 41 - "with-api.ts"
Cohesion: 0.10
Nodes (39): POST, POST, GET, POST, GET, POST, GET, PATCH (+31 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.09
Nodes (29): applyProfileImagesAction(), LinkPopover(), apply(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia() (+21 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.05
Nodes (75): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+67 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-metadata.ts"
Cohesion: 0.25
Nodes (7): mdast-util-from-markdown@^2.1.0, blocks(), inline(), markdownToDoc(), paragraph(), RichTextTableRow, mdast-util-from-markdown

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "session.tsx"
Cohesion: 0.07
Nodes (39): PostScreen(), RootLayout(), RootNavigator(), ToastProvider(), commentKeys, postKeys, onSignedOut(), screenAccess() (+31 more)

### Community 49 - "html.ts"
Cohesion: 0.10
Nodes (28): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+20 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "ref_react"
Cohesion: 0.08
Nodes (63): checkUsernameAvailability(), chooseUsernameAction(), SetPasswordPage(), ChooseUsernamePage(), handleSubmit(), metadata, VerifyEmailPage(), ForgotPasswordForm() (+55 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "media-processing.test.ts"
Cohesion: 0.16
Nodes (9): sharp@^0.35.6, detectMime(), ProcessedImage, ProcessedRendition, pngBomb(), MEDIA_RULES, MediaRule, RenditionSpec (+1 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.14
Nodes (18): description, devDependencies, eslint@catalog:, @types/mdast@^4.0.4, @types/node@catalog:, typescript@catalog:, vitest@catalog:, @vitest/coverage-v8@catalog: (+10 more)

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

### Community 61 - "use-rich-text-editor.ts"
Cohesion: 0.12
Nodes (14): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+6 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (95): rsvpEventAction(), UserMenu(), AuthPrompt(), BlockedNotice(), CommentBody(), CommentItem(), CommentThread(), Ctx (+87 more)

### Community 64 - "services/reports.ts"
Cohesion: 0.11
Nodes (24): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, createReport(), getReportOptions() (+16 more)

### Community 65 - "validations/api.ts"
Cohesion: 0.13
Nodes (16): GET, GET, getCommunityId(), getCommunityPostsPage(), checkUsername(), UsernameAvailability, API_LIMITS, COMMUNITY_POST_SORTS (+8 more)

### Community 66 - "loginHref"
Cohesion: 0.13
Nodes (13): GET(), PRIVATE, STATUS, SearchSuggestions, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams (+5 more)

### Community 67 - "sample-content.ts"
Cohesion: 0.09
Nodes (36): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+28 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "useTheme"
Cohesion: 0.11
Nodes (25): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, LinkEmbed(), Player(), PostMediaView() (+17 more)

### Community 71 - "pages-preview.tsx"
Cohesion: 0.07
Nodes (45): apply(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+37 more)

### Community 72 - "src/api.ts"
Cohesion: 0.08
Nodes (28): POST, signOutMobileSession(), Reference, ApiError, ApiErrorCode, CommunityEvent, CommunityModerator, CommunityRule (+20 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "keys.ts"
Cohesion: 0.16
Nodes (19): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+11 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.07
Nodes (47): POST, POST, POST, readJson(), escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken() (+39 more)

### Community 76 - "theme.ts"
Cohesion: 0.12
Nodes (20): colors, roles, TINT_ROLES, WEB_NAME, baseCache, baseColors(), BRAND, ColorRole (+12 more)

### Community 77 - "mobile/package.json"
Cohesion: 0.10
Nodes (20): expo-device@~58.0.5, expo-font@~58.0.12, @expo-google-fonts/geist-mono@^0.4.3, expo-haptics@~58.0.8, expo-linking@~58.0.17, expo-splash-screen@~58.0.15, expo-system-ui@~58.0.7, react-native-screens@~4.31.0 (+12 more)

### Community 78 - "cn"
Cohesion: 0.07
Nodes (36): components, previewComponents, HiddenPhotos(), State, PhotoLightbox(), PhotoViewerPost, ViewerArrow(), CarouselArrow() (+28 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (38): expo-secure-store@~58.0.4, AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, OPTIONS, secureTokens (+30 more)

### Community 80 - "auth"
Cohesion: 0.04
Nodes (101): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction() (+93 more)

### Community 81 - "actions/settings.ts"
Cohesion: 0.17
Nodes (18): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+10 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.05
Nodes (81): dynamic, GET(), sameToken(), env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), isMediaConfigured() (+73 more)

### Community 85 - "[name].tsx"
Cohesion: 0.11
Nodes (28): CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, TIME, DismissButton(), FeedHeader(), Home() (+20 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "web/src/components/ui/toast.tsx"
Cohesion: 0.13
Nodes (16): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+8 more)

### Community 94 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 97 - "api-posts.test.ts"
Cohesion: 0.19
Nodes (12): GET, POST, GET, POST, DELETE, POST, create(), remove() (+4 more)

### Community 98 - "services/blocks.ts"
Cohesion: 0.18
Nodes (12): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+4 more)

### Community 99 - "[id].tsx"
Cohesion: 0.06
Nodes (57): SORTS, CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext, MenuItem() (+49 more)

### Community 100 - "password-strength.ts"
Cohesion: 0.17
Nodes (9): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+1 more)

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "validations/auth.ts"
Cohesion: 0.16
Nodes (13): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), PLACEHOLDER_USERNAME (+5 more)

### Community 103 - "[id]/comments/route.ts"
Cohesion: 0.12
Nodes (17): PATCH, GET, POST, blocksOf(), commentSelect(), getComment(), getPostComments(), toCommentData() (+9 more)

### Community 104 - "link-metadata.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (22): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+14 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Conventions"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 109 - "processor.ts"
Cohesion: 0.31
Nodes (10): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia(), processMedia() (+2 more)

### Community 110 - "link-previews.test.ts"
Cohesion: 0.15
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 111 - "ioredis"
Cohesion: 0.14
Nodes (20): clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, recordRateLimitHit() (+12 more)

### Community 112 - "link-preview-fetcher.ts"
Cohesion: 0.24
Nodes (9): linkPreviewKey(), fetchLinkPreview(), LinkPreviewDeps, markFailed(), PAGE_TYPES, MediaRejectedError, processImage(), SafeFetchOptions (+1 more)

### Community 113 - "password-reset.ts"
Cohesion: 0.13
Nodes (23): resetPasswordAction(), handleSubmit(), deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), emailRateLimit, endAllMobileSessionsArgs() (+15 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "loginHref"
Cohesion: 0.31
Nodes (6): dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "link-preview-store.ts"
Cohesion: 0.25
Nodes (6): ensureLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, queueFetch(), Row, LINK_PREVIEW_IMAGE_RULE

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "design-tokens.test.ts"
Cohesion: 0.22
Nodes (6): css, dark, light, NOT_SHARED, primitives, RADII_CSS

### Community 123 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout, LinkPreview

### Community 124 - "security-headers.ts"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 126 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 127 - "color.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 128 - "permissions.ts"
Cohesion: 0.29
Nodes (5): getModeratorScope(), ModerationContext, db, NO_FLAGS, Setup

### Community 129 - "next.config.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

### Community 133 - "enriched-html.tsx"
Cohesion: 0.33
Nodes (4): react-native-keyboard-controller@1.22.7, EnrichedTextInput, METHODS, react-native-keyboard-controller

### Community 134 - "fields"
Cohesion: 0.50
Nodes (5): api(), fields(), focus(), nativeState(), type()

### Community 135 - "web/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): eslintConfig, eslint-config-next@^16.5.1, eslint-config-next

### Community 136 - "dotenv"
Cohesion: 0.40
Nodes (4): dotenv@^17.2.3, prisma@^7.6.0, dotenv, prisma

### Community 137 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 972 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button()` connect `ref_react` to `Chip`, `sample-content.ts`, `post.ts`, `not-found-view.tsx`, `password-strength.ts`, `post-editor.tsx`, `cn`, `account-settings.tsx`, `next`, `cn`, `web/src/components/ui/toast.tsx`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.05399449035812672 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `Chip`, `next.config.ts`, `web/package.json`, `post.ts`, `services/evidence.ts`, `dependencies`, `actions/moderation.ts`, `account-settings.tsx`, `actions/auth.ts`, `validations/search.ts`, `quick-search.tsx`, `postPath`, `services/posts.ts`, `ref_react`, `app/layout.tsx`, `web/src/components/post/post-card.tsx`, `services/reports.ts`, `loginHref`, `sample-content.ts`, `not-found-view.tsx`, `pages-preview.tsx`, `cn`, `auth`, `actions/settings.ts`, `[...missing]/page.tsx`, `web/src/components/ui/toast.tsx`, `services/blocks.ts`, `loginHref`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `ref_react` to `Chip`, `web/package.json`, `sample-content.ts`, `post.ts`, `not-found-view.tsx`, `password-strength.ts`, `dependencies`, `rich-text-content.tsx`, `post-editor.tsx`, `services/posts.ts`, `cn`, `account-settings.tsx`, `next`, `cn`, `web/src/components/ui/toast.tsx`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._