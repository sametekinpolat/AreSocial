# Graph Report - arel_social-174  (2026-12-14)

## Corpus Check
- 552 files · ~254,422 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .toml 1, .prisma 1)

## Summary
- 3479 nodes · 12249 edges · 143 communities (120 shown, 23 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 107 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `86f9b220`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lucide-react
- dependencies
- web/package.json
- ok
- cn
- link-popover.tsx
- services/evidence.ts
- dependencies
- prisma.ts
- devDependencies
- schema.ts
- env
- react-native
- users
- with
- actions/moderation.ts
- communities
- Text
- users
- page-skeletons.tsx
- scripts
- health.ts
- services/search.ts
- profile-settings.tsx
- [username]/page.tsx
- graphify skill (/graphify trigger)
- comment-thread.tsx
- post-editor.tsx
- unit/data-export.test.ts
- services/settings.ts
- services/media.ts
- sample-content.ts
- link-previews.test.ts
- session.tsx
- devDependencies
- ref_zod
- suggest/route.ts
- api-v1.test.ts
- quick-search.tsx
- services/notifications.ts
- with-api.ts
- validations/media.ts
- services/posts.ts
- components.json
- link-metadata.ts
- e2e-tests
- catalog
- comments.test.tsx
- mobile/package.json
- dependencies
- Button
- compilerOptions
- e2e/fixtures.ts
- link-preview-fetcher.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- password-strength.ts
- app/layout.tsx
- community-page-client.tsx
- media-worker.ts
- validations/auth.ts
- validations/search.ts
- styleguide-client.tsx
- scripts
- not-found-view.tsx
- rich-text.tsx
- post-card.ts
- [name].tsx
- src/auth.ts
- collect.ts
- services/mobile-auth.ts
- theme.ts
- sanitizeRichText
- ref_react
- client.test.ts
- services/communities.ts
- auth
- shared/eslint.config.mjs
- exports
- actions/media.ts
- useTheme
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- (main)/layout.tsx
- URL
- services/reports.ts
- postcss.config.mjs
- { GET, POST }
- metro.config.js
- loadSettings
- use-comments.ts
- dotenv
- search/query.ts
- [slug]/page.tsx
- eslint.config.js
- search.test.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- src/api.ts
- register-form.tsx
- data-export.ts
- ioredis
- actions/settings.ts
- account.ts
- Session
- scripts
- expo-constants@~58.0.16
- mobile/tsconfig.json
- onboarding-form.tsx
- jest
- expo-video
- mobile/AGENTS.md
- actions/auth.ts
- post.ts
- security-headers.ts
- env.d.ts
- zod@catalog:
- color.ts
- session-version.ts
- Media uploads (#31, #100)
- micromark-extension-gfm
- tailwind.config.ts
- design-tokens.test.ts
- next.config.ts
- media-setup.ts
- @expo-google-fonts/figtree
- expo-haptics
- expo-splash-screen
- expo-status-bar
- react-native-screens@~4.31.0
- react@^19.3.1

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 98 edges
4. `fail()` - 94 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `next` - 74 edges
8. `guard()` - 73 edges
9. `Text()` - 71 edges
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

## Communities (143 total, 23 thin omitted)

### Community 0 - "lucide-react"
Cohesion: 0.06
Nodes (95): dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps, AccessLog(), ACTION_LABEL (+87 more)

### Community 1 - "dependencies"
Cohesion: 0.09
Nodes (23): dependencies, @aresocial/shared@workspace:*, expo-device@~58.0.5, expo-image@~58.0.19, expo-linking@~58.0.17, expo-router@~58.1.0, expo-web-browser@~58.1.0, lucide-react-native@^1.90.0 (+15 more)

### Community 2 - "web/package.json"
Cohesion: 0.06
Nodes (30): @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, nodemailer@^10.6.5, @prisma/adapter-pg@^7.6.0, @prisma/client@^7.6.0, tailwind-merge@^3.5.0, @tiptap/extension-superscript@3.34.0 (+22 more)

### Community 3 - "ok"
Cohesion: 0.12
Nodes (58): removalAccess(), completeOnboarding(), registerUser(), sameUsername(), blockUser(), createComment(), setCommentSaved(), addRule() (+50 more)

### Community 4 - "cn"
Cohesion: 0.07
Nodes (55): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+47 more)

### Community 5 - "link-popover.tsx"
Cohesion: 0.27
Nodes (8): LinkPopover(), apply(), Popover(), PopoverContent(), PopoverTrigger(), ToolbarButton(), normalizeHref(), PostMediaInputSchema

### Community 6 - "services/evidence.ts"
Cohesion: 0.06
Nodes (48): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+40 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (40): dependencies, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, jose@^6.3.1, lucide-react@^1.7.0 (+32 more)

### Community 8 - "prisma.ts"
Cohesion: 0.09
Nodes (48): adapter, globalForPrisma, pool, prisma, getHomeFeed(), getPost(), reportComment(), findProfileUser() (+40 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (31): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks() (+23 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.09
Nodes (33): LEVELS, TEXT_TONE, altOf(), PhotoCarousel(), photoSources(), PhotoViewer(), ViewerBody(), VoteButton() (+25 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (41): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+33 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.09
Nodes (47): About(), CommunityHeader(), Stat(), PostWithComments(), SORTS, Kit(), Styleguide(), TONES (+39 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "health.ts"
Cohesion: 0.15
Nodes (8): pool, prisma, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "profile-settings.tsx"
Cohesion: 0.09
Nodes (27): MOCK, BlockButton(), BlockedNotice(), AccountSettings(), DevicesCard(), EmailCard(), LinkedAccountsCard(), PasswordCard() (+19 more)

### Community 24 - "[username]/page.tsx"
Cohesion: 0.31
Nodes (9): dynamic, findUser, generateMetadata(), Params, UserProfilePage(), hasBlocked(), isBlockedBy(), getJoinedAmong() (+1 more)

### Community 26 - "comment-thread.tsx"
Cohesion: 0.08
Nodes (43): CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+35 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.10
Nodes (31): BodyRead, Field, PostEditorHandle, PostEditorProps, handleEditSubmit(), supportsFieldSizing(), useAutoHeight(), Status (+23 more)

### Community 28 - "unit/data-export.test.ts"
Cohesion: 0.13
Nodes (9): EXPORT_FILES, ExportFileName, exportReadme(), MEDIA_FOLDER, CentralEntry, deflate, dosDateTime(), ZipTooLargeError (+1 more)

### Community 29 - "services/settings.ts"
Cohesion: 0.18
Nodes (17): ConfirmEmailPage(), metadata, SessionRefresh(), sendEmailChangeEmail(), confirmEmailChange(), emailChangeIdentifier(), parseEmailChangeIdentifier(), requestEmailChange() (+9 more)

### Community 30 - "services/media.ts"
Cohesion: 0.06
Nodes (71): env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, mediaQuota() (+63 more)

### Community 31 - "sample-content.ts"
Cohesion: 0.12
Nodes (17): code, h(), i, inl(), Inline, MOCK_PHOTO_DRAFTS, ol(), p() (+9 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "session.tsx"
Cohesion: 0.21
Nodes (30): CheckEmail(), ForgotPassword(), SignIn(), Register(), Offline(), ChooseUsername(), OnboardingDetails(), OnboardingStart() (+22 more)

### Community 34 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 35 - "ref_zod"
Cohesion: 0.20
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 36 - "suggest/route.ts"
Cohesion: 0.22
Nodes (11): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, getRequestIp() (+3 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.12
Nodes (36): POST, DELETE, PUT, PUT, GET, GET, getHomeFeedPage(), LONG (+28 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.13
Nodes (29): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+21 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.15
Nodes (19): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), dynamic, MyProfilePage() (+11 more)

### Community 41 - "with-api.ts"
Cohesion: 0.07
Nodes (60): POST, POST, POST, GET, PATCH, GET, GET, POST (+52 more)

### Community 42 - "validations/media.ts"
Cohesion: 0.11
Nodes (23): applyProfileImagesAction(), addPhotos(), changeMedia(), setVideo(), toLocal(), ImagesCard(), pick(), save() (+15 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.07
Nodes (57): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+49 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-metadata.ts"
Cohesion: 0.23
Nodes (10): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_TEXT_LIMITS, LinkMetadata, NAMED (+2 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "comments.test.tsx"
Cohesion: 0.05
Nodes (41): expo-secure-store@~58.0.4, RootLayout(), RootNavigator(), ToastProvider(), commentKeys, postKeys, screenAccess(), OPTIONS (+33 more)

### Community 49 - "mobile/package.json"
Cohesion: 0.12
Nodes (16): expo-font@~58.0.12, @expo-google-fonts/bricolage-grotesque@^0.4.2, @expo-google-fonts/geist-mono@^0.4.3, expo-system-ui@~58.0.7, react-native-css-interop@0.2.7, react-native-svg@15.16.0, main, name (+8 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "Button"
Cohesion: 0.06
Nodes (55): requestPasswordResetAction(), resendVerificationEmailAction(), Error(), ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata (+47 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "link-preview-fetcher.ts"
Cohesion: 0.10
Nodes (28): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, renditionKey() (+20 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.13
Nodes (20): description, devDependencies, eslint@catalog:, @types/mdast@^4.0.4, @types/node@catalog:, typescript@catalog:, typescript-eslint@^8, vitest@catalog: (+12 more)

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

### Community 61 - "password-strength.ts"
Cohesion: 0.17
Nodes (9): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+1 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.14
Nodes (12): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+4 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (67): rsvpEventAction(), AuthPrompt(), BrandPanel(), SHOWCASE, AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo (+59 more)

### Community 64 - "media-worker.ts"
Cohesion: 0.21
Nodes (15): failLinkPreview(), DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+7 more)

### Community 65 - "validations/auth.ts"
Cohesion: 0.13
Nodes (15): message(), parse(), ChooseUsernameSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES (+7 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.15
Nodes (11): go(), submit(), searchHref(), queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema (+3 more)

### Community 67 - "styleguide-client.tsx"
Cohesion: 0.06
Nodes (53): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), ModPreview(), u() (+45 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "rich-text.tsx"
Cohesion: 0.14
Nodes (26): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), Block(), Blocks(), Inline(), InlineLink() (+18 more)

### Community 71 - "post-card.ts"
Cohesion: 0.12
Nodes (28): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, srcSet(), ensureLinkPreview() (+20 more)

### Community 72 - "[name].tsx"
Cohesion: 0.09
Nodes (39): CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, TIME, DismissButton(), FeedHeader(), Home() (+31 more)

### Community 73 - "src/auth.ts"
Cohesion: 0.18
Nodes (12): authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config, next-auth, next-auth/jwt (+4 more)

### Community 74 - "collect.ts"
Cohesion: 0.25
Nodes (9): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+1 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.08
Nodes (45): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+37 more)

### Community 76 - "theme.ts"
Cohesion: 0.18
Nodes (14): baseCache, baseColors(), LAYOUT, resolve(), TintRole, BaseRole, ColorScheme, FONTS (+6 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "ref_react"
Cohesion: 0.06
Nodes (48): InviteUserForm(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, ACTIONS, DAY (+40 more)

### Community 79 - "client.test.ts"
Cohesion: 0.06
Nodes (34): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+26 more)

### Community 80 - "services/communities.ts"
Cohesion: 0.07
Nodes (34): CommunityModerationPage(), dynamic, generateMetadata(), Params, dynamic, generateMetadata(), Params, SearchParams (+26 more)

### Community 81 - "auth"
Cohesion: 0.06
Nodes (52): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction() (+44 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.17
Nodes (12): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+4 more)

### Community 84 - "actions/media.ts"
Cohesion: 0.12
Nodes (24): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+16 more)

### Community 85 - "useTheme"
Cohesion: 0.10
Nodes (29): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, MONTH, TIME, WEEKDAY (+21 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "(main)/layout.tsx"
Cohesion: 0.29
Nodes (8): updateThemeAction(), MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), getThemePreference()

### Community 94 - "services/reports.ts"
Cohesion: 0.10
Nodes (28): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, createReport(), getReportOptions() (+20 more)

### Community 97 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 98 - "loadSettings"
Cohesion: 0.17
Nodes (13): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+5 more)

### Community 99 - "use-comments.ts"
Cohesion: 0.08
Nodes (34): CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext, MenuItem(), useToast() (+26 more)

### Community 100 - "dotenv"
Cohesion: 0.40
Nodes (4): dotenv@^17.2.3, prisma@^7.6.0, dotenv, prisma

### Community 101 - "search/query.ts"
Cohesion: 0.35
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 102 - "[slug]/page.tsx"
Cohesion: 0.19
Nodes (15): PUT, dynamic, findPost, generateMetadata(), Params, PostPage(), blocksOf(), commentSelect() (+7 more)

### Community 103 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

### Community 104 - "search.test.ts"
Cohesion: 0.33
Nodes (8): SearchResults, communityNames(), ip(), post(), postTitles(), run(), usernames(), Viewer

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (22): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+14 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.07
Nodes (35): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+27 more)

### Community 109 - "register-form.tsx"
Cohesion: 0.20
Nodes (18): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), metadata, RegisterPage(), LEVELS, PasswordInput() (+10 more)

### Community 110 - "data-export.ts"
Cohesion: 0.16
Nodes (19): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), sendDataExportReadyEmail(), enqueueDataExport(), buildDataExport(), checkTime() (+11 more)

### Community 112 - "actions/settings.ts"
Cohesion: 0.18
Nodes (17): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+9 more)

### Community 113 - "account.ts"
Cohesion: 0.06
Nodes (53): deliver(), escapeHtml(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), apiRateLimit, clearRateLimit(), emailRateLimit (+45 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "onboarding-form.tsx"
Cohesion: 0.28
Nodes (13): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), metadata, OnboardingPage(), ChooseUsernamePage(), handleSubmit(), OnboardingForm() (+5 more)

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "actions/auth.ts"
Cohesion: 0.17
Nodes (14): FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), toVerificationForm(), AccountRateLimited, signIn (+6 more)

### Community 123 - "post.ts"
Cohesion: 0.26
Nodes (13): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, CreatePostSchema (+5 more)

### Community 124 - "security-headers.ts"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 127 - "color.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 128 - "session-version.ts"
Cohesion: 0.31
Nodes (9): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign(), later(), makePasswordUser() (+1 more)

### Community 129 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+1 more)

### Community 133 - "tailwind.config.ts"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

### Community 134 - "design-tokens.test.ts"
Cohesion: 0.25
Nodes (5): css, dark, light, NOT_SHARED, primitives

### Community 135 - "next.config.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

### Community 136 - "media-setup.ts"
Cohesion: 0.29
Nodes (4): @aws-sdk/client-s3@^3.1188.0, { config, s3 }, origins, @aws-sdk/client-s3

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 933 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lucide-react` connect `lucide-react` to `web/package.json`, `cn`, `link-popover.tsx`, `services/evidence.ts`, `dependencies`, `profile-settings.tsx`, `[username]/page.tsx`, `comment-thread.tsx`, `post-editor.tsx`, `services/settings.ts`, `quick-search.tsx`, `Button`, `community-page-client.tsx`, `styleguide-client.tsx`, `not-found-view.tsx`, `ref_react`, `rich-text-content.tsx`, `register-form.tsx`, `onboarding-form.tsx`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `lucide-react` be split into smaller, more focused modules?**
  _Cohesion score 0.05523809523809524 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `lucide-react`, `web/package.json`, `cn`, `services/evidence.ts`, `dependencies`, `next.config.ts`, `actions/moderation.ts`, `Text`, `profile-settings.tsx`, `[username]/page.tsx`, `comment-thread.tsx`, `services/settings.ts`, `suggest/route.ts`, `quick-search.tsx`, `services/notifications.ts`, `services/posts.ts`, `app/layout.tsx`, `community-page-client.tsx`, `styleguide-client.tsx`, `not-found-view.tsx`, `ref_react`, `services/communities.ts`, `auth`, `actions/media.ts`, `[...missing]/page.tsx`, `(main)/layout.tsx`, `services/reports.ts`, `loadSettings`, `[slug]/page.tsx`, `register-form.tsx`, `actions/settings.ts`, `onboarding-form.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `lucide-react`, `styleguide-client.tsx`, `cn`, `comment-thread.tsx`, `not-found-view.tsx`, `link-popover.tsx`, `quick-search.tsx`, `validations/media.ts`, `register-form.tsx`, `ref_react`, `actions/moderation.ts`, `onboarding-form.tsx`, `profile-settings.tsx`, `actions/auth.ts`, `post-editor.tsx`, `services/settings.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._