# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 615 files · ~282,320 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3867 nodes · 14036 edges · 130 communities (117 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 133 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `519c5324`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- EmptyState
- mobile/package.json
- password-reset.ts
- actions/auth.ts
- components/app-shell.tsx
- media-draft-editor.tsx
- account.ts
- dependencies
- integration/media.test.ts
- devDependencies
- markdown.ts
- env
- useTheme
- users
- with
- ok
- communities
- Text
- users
- page-skeletons.tsx
- scripts
- services/evidence.ts
- services/search.ts
- utils.ts
- RulesEditor
- graphify skill (/graphify trigger)
- styleguide-client.tsx
- web/src/components/post/post-card.tsx
- data-export.ts
- theme.ts
- media-setup.ts
- actions/moderation.ts
- safe-fetch.ts
- Button
- web/src/components/ui/toast.tsx
- categories.ts
- loginHref
- api-v1.test.ts
- suggest.ts
- loginHref
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- schema.ts
- e2e-tests
- catalog
- schedule-event.tsx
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
- useSession
- web/src/components/ui/toast.tsx
- comment-thread.tsx
- db.ts
- ref_react
- validations/search.ts
- editor-preview.tsx
- scripts
- not-found-view.tsx
- communities.tsx
- actions/media.ts
- [id].tsx
- Media uploads (#31, #100)
- community-page-client.tsx
- services/mobile-auth.ts
- governance-tab.tsx
- password-strength.ts
- cn
- client.test.ts
- [name]/page.tsx
- toActionState
- web/eslint.config.mjs
- exports
- services/media.ts
- html.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- validations/mobile-auth.ts
- services/media.ts
- URL
- auth
- postcss.config.mjs
- { GET, POST }
- post.ts
- services/settings.ts
- QuickSearch
- error-view.tsx
- search/query.ts
- shared/eslint.config.mjs
- with-api.ts
- password-strength.ts
- rich-text-content.tsx
- scripts
- src/api.ts
- post.ts
- rate-limit.ts
- session-version.ts
- Session
- scripts
- membership/route.ts
- mobile/tsconfig.json
- data-export.ts
- jest
- mobile/AGENTS.md
- users.ts
- api-docs.test.ts
- env.d.ts
- access-log.tsx
- username-available/route.ts
- metro.config.js
- eslint.config.js
- post-card.ts
- health.ts
- expo-linking@~58.0.17

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `Text()` - 105 edges
4. `ok()` - 104 edges
5. `fail()` - 100 edges
6. `lucide-react` - 88 edges
7. `auth` - 86 edges
8. `useTheme()` - 79 edges
9. `guard()` - 75 edges
10. `next` - 74 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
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

## Communities (130 total, 13 thin omitted)

### Community 0 - "EmptyState"
Cohesion: 0.05
Nodes (90): searchEvidenceAction(), removeCommentAction(), dynamic, GlobalModerationPage(), metadata, BlockButton(), BlockedNotice(), Comment (+82 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.04
Nodes (66): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+58 more)

### Community 2 - "password-reset.ts"
Cohesion: 0.12
Nodes (25): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), emailRateLimit (+17 more)

### Community 3 - "actions/auth.ts"
Cohesion: 0.12
Nodes (25): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction() (+17 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.09
Nodes (41): reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+33 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.17
Nodes (18): apply(), draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+10 more)

### Community 6 - "account.ts"
Cohesion: 0.14
Nodes (18): completeOnboarding(), registerUser(), sameUsername(), sendFreshVerificationEmail(), verifyEmailToken(), generateVerificationToken(), ip(), register() (+10 more)

### Community 7 - "dependencies"
Cohesion: 0.03
Nodes (79): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1 (+71 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.07
Nodes (65): adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), reportComment(), setup() (+57 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (27): devDependencies, eslint@catalog:, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog:, @types/nodemailer@^8.0.2 (+19 more)

### Community 10 - "markdown.ts"
Cohesion: 0.25
Nodes (7): blocks(), inline(), markdownToDoc(), paragraph(), RichTextBlock, RichTextListItem, RichTextTableRow

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.05
Nodes (78): AppLayout(), TabsLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, LEVELS, TEXT_TONE (+70 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.10
Nodes (61): removalAccess(), restrictMedia(), getModerationContext(), NO_USER, chooseUsername(), setCommentSaved(), addRule(), canEditRules() (+53 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.05
Nodes (52): expo-web-browser@~58.1.0, react-native-enriched-html@^1.3.0, EditorSpike(), View_, EditorLayout(), EditorToolbar(), LinkSheet(), Separator() (+44 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.17
Nodes (22): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+14 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.09
Nodes (40): blockFileAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), setLegalHoldAction(), unblockFileAction(), dynamic (+32 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (31): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+23 more)

### Community 23 - "utils.ts"
Cohesion: 0.07
Nodes (63): About(), CommunityHeader(), CommunityScreen(), EventRow(), JoinCallout(), MembershipButton(), SHORT_MONTH, SORTS (+55 more)

### Community 24 - "RulesEditor"
Cohesion: 0.24
Nodes (8): EditableRule, RulesEditor(), handleAdd(), move(), RulesSettingsClient(), RulesSettingsClientProps, SettingsTab(), SettingsTabProps

### Community 26 - "styleguide-client.tsx"
Cohesion: 0.12
Nodes (26): applyProfileImagesAction(), requestDataExportAction(), updateProfileAction(), MOCK, SettingsPreview(), PreferencesSettings(), DataExportCard(), request() (+18 more)

### Community 27 - "web/src/components/post/post-card.tsx"
Cohesion: 0.10
Nodes (31): handleRsvp(), PostEditorHandle, announceRsvp(), PostBody(), PostCard(), handleDelete(), handleEditSubmit(), handleRsvp() (+23 more)

### Community 28 - "data-export.ts"
Cohesion: 0.09
Nodes (18): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry (+10 more)

### Community 29 - "theme.ts"
Cohesion: 0.06
Nodes (51): colors, roles, TINT_ROLES, WEB_NAME, communityThemeStyle(), contrast(), luminance(), css (+43 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (39): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+31 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "Button"
Cohesion: 0.15
Nodes (38): InviteCard(), CreateCommunityScreen(), EditProfileScreen(), save(), CheckEmail(), resend(), ForgotPassword(), submit() (+30 more)

### Community 34 - "web/src/components/ui/toast.tsx"
Cohesion: 0.13
Nodes (27): bullmq@^6.7.13, variantKeys(), DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+19 more)

### Community 35 - "categories.ts"
Cohesion: 0.10
Nodes (30): getReportOptionsAction(), reviewPlatformReportAction(), decide(), requestMediaRelocation(), RestrictedAccess, WEAKER, communitySelect, createReport() (+22 more)

### Community 36 - "loginHref"
Cohesion: 0.31
Nodes (6): dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 37 - "api-v1.test.ts"
Cohesion: 0.09
Nodes (53): POST, POST, DELETE, PUT, PUT, GET, POST, PUT (+45 more)

### Community 38 - "suggest.ts"
Cohesion: 0.16
Nodes (20): Fetched, GROUPS, QuickSearchProps, Suggestions, useSuggestions(), canSuggest(), communityFromPath(), normalizeQuery() (+12 more)

### Community 39 - "loginHref"
Cohesion: 0.17
Nodes (13): passwordSchema(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, CommentBodySchema, ChangePasswordSchema (+5 more)

### Community 41 - "with-api.ts"
Cohesion: 0.11
Nodes (23): GET, POST, POST, GET, POST, DELETE, create(), remove() (+15 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.09
Nodes (32): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+24 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.09
Nodes (41): metadata, Params, PostRedirectPage(), attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages() (+33 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "schema.ts"
Cohesion: 0.10
Nodes (34): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), BODY_HEADING_LEVEL (+26 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "schedule-event.tsx"
Cohesion: 0.25
Nodes (14): DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), useCreateEvent(), addHours(), combine() (+6 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.12
Nodes (15): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+7 more)

### Community 50 - "shared/package.json"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "ref_react"
Cohesion: 0.06
Nodes (82): checkUsernameAvailability(), chooseUsernameAction(), resetPasswordAction(), cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction() (+74 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.26
Nodes (16): COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey, USERS, WELCOME_POST (+8 more)

### Community 54 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (22): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, mediaIdOfKey(), renditionKey() (+14 more)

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

### Community 61 - "useSession"
Cohesion: 0.04
Nodes (83): PostScreen(), DismissButton(), Home(), RootLayout(), RootNavigator(), OnboardingStart(), PostCard, PostEvent() (+75 more)

### Community 62 - "web/src/components/ui/toast.tsx"
Cohesion: 0.09
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 63 - "comment-thread.tsx"
Cohesion: 0.07
Nodes (36): UserMenu(), CommentComposer(), submit(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT (+28 more)

### Community 64 - "db.ts"
Cohesion: 0.13
Nodes (17): pg@^8.20.0, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, { databaseUrl }, pool, verificationTokenFor(), E2E (+9 more)

### Community 65 - "ref_react"
Cohesion: 0.07
Nodes (42): SettingsLayout(), SHOWCASE, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+34 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.15
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+5 more)

### Community 67 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (44): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+36 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "communities.tsx"
Cohesion: 0.25
Nodes (11): CommunitiesScreen(), Notifications(), Profile(), TabScreen(), TopBar(), EmptyState(), useCommunities(), DirectoryView (+3 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.12
Nodes (28): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+20 more)

### Community 72 - "[id].tsx"
Cohesion: 0.07
Nodes (43): SORTS, CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext, MenuItem() (+35 more)

### Community 73 - "Media uploads (#31, #100)"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (33): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, BrandPanel(), AboutColumn(), CommunityEvent (+25 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.09
Nodes (39): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+31 more)

### Community 76 - "governance-tab.tsx"
Cohesion: 0.18
Nodes (12): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+4 more)

### Community 77 - "password-strength.ts"
Cohesion: 0.17
Nodes (9): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+1 more)

### Community 78 - "cn"
Cohesion: 0.06
Nodes (60): createEventAction(), useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago() (+52 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (37): expo-secure-store@~58.0.4, AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, OPTIONS, deviceName() (+29 more)

### Community 80 - "[name]/page.tsx"
Cohesion: 0.09
Nodes (24): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+16 more)

### Community 81 - "toActionState"
Cohesion: 0.24
Nodes (13): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), countUnreadNotifications() (+5 more)

### Community 82 - "web/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): eslintConfig, eslint-config-next@^16.5.1, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.09
Nodes (45): env(), envNumber(), evidenceRetentionDays(), formatBytes(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError (+37 more)

### Community 85 - "html.ts"
Cohesion: 0.12
Nodes (21): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+13 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 91 - "validations/mobile-auth.ts"
Cohesion: 0.27
Nodes (8): LoginSchema, deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 92 - "services/media.ts"
Cohesion: 0.10
Nodes (28): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+20 more)

### Community 94 - "auth"
Cohesion: 0.09
Nodes (46): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction() (+38 more)

### Community 97 - "post.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 98 - "services/settings.ts"
Cohesion: 0.07
Nodes (41): SIGNED_OUT, updateThemeAction(), CommunitiesPage(), dynamic, metadata, MainLayout(), dynamic, HomePage() (+33 more)

### Community 99 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 100 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 101 - "search/query.ts"
Cohesion: 0.44
Nodes (7): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 102 - "shared/eslint.config.mjs"
Cohesion: 0.40
Nodes (3): nodeBuiltins, typescript-eslint@^8, typescript-eslint

### Community 103 - "with-api.ts"
Cohesion: 0.10
Nodes (47): POST, POST, PATCH, POST, POST, GET, GET, POST (+39 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (21): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+13 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.06
Nodes (45): POST, signOutMobileSession(), Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll) (+37 more)

### Community 110 - "post.ts"
Cohesion: 0.26
Nodes (13): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, CreatePostSchema (+5 more)

### Community 111 - "rate-limit.ts"
Cohesion: 0.12
Nodes (24): checkRateLimit(), clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce() (+16 more)

### Community 113 - "session-version.ts"
Cohesion: 0.16
Nodes (10): pool, prisma, checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign() (+2 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "membership/route.ts"
Cohesion: 0.31
Nodes (7): PUT, GET, getCommunityId(), getCommunityPostsPage(), MembershipResponse, CommunityPostsQuerySchema, MembershipBodySchema

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "data-export.ts"
Cohesion: 0.14
Nodes (17): dynamic, GET(), PRIVATE, dynamic, metadata, PrivacySettingsPage(), enqueueDataExport(), listBlockedUsers() (+9 more)

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "users.ts"
Cohesion: 0.10
Nodes (34): GET, GET, GET, dynamic, findUser, generateMetadata(), Params, UserProfilePage() (+26 more)

### Community 124 - "api-docs.test.ts"
Cohesion: 0.09
Nodes (20): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+12 more)

### Community 128 - "access-log.tsx"
Cohesion: 0.10
Nodes (25): getEvidenceLogAction(), EvidencePreview(), ago(), record(), AccessLog(), more(), ACTION_LABEL, count() (+17 more)

### Community 129 - "username-available/route.ts"
Cohesion: 0.50
Nodes (4): GET, checkUsername(), UsernameAvailability, UsernameQuerySchema

### Community 130 - "metro.config.js"
Cohesion: 0.09
Nodes (22): { defineConfig }, expoConfig, devDependencies, eslint@catalog:, eslint-config-expo@^58.0.4, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2 (+14 more)

### Community 135 - "eslint.config.js"
Cohesion: 0.20
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

### Community 136 - "post-card.ts"
Cohesion: 0.10
Nodes (29): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+21 more)

### Community 137 - "health.ts"
Cohesion: 0.11
Nodes (15): dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, Health and alerts (#102) (+7 more)

### Community 139 - "expo-linking@~58.0.17"
Cohesion: 0.24
Nodes (12): dynamic, findPost, generateMetadata(), Params, PostPage(), blocksOf(), commentSelect(), getComment() (+4 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1008 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `ref_react` to `EmptyState`, `actions/auth.ts`, `components/app-shell.tsx`, `dependencies`, `expo-linking@~58.0.17`, `services/evidence.ts`, `RulesEditor`, `styleguide-client.tsx`, `web/src/components/post/post-card.tsx`, `actions/moderation.ts`, `categories.ts`, `loginHref`, `suggest.ts`, `services/posts.ts`, `web/src/components/ui/toast.tsx`, `comment-thread.tsx`, `ref_react`, `validations/search.ts`, `editor-preview.tsx`, `not-found-view.tsx`, `actions/media.ts`, `community-page-client.tsx`, `governance-tab.tsx`, `cn`, `[name]/page.tsx`, `toActionState`, `[...missing]/page.tsx`, `auth`, `post.ts`, `services/settings.ts`, `error-view.tsx`, `users.ts`, `api-docs.test.ts`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `EmptyState` be split into smaller, more focused modules?**
  _Cohesion score 0.05251232840197254 - nodes in this community are weakly interconnected._
- **Why does `ioredis` connect `password-strength.ts` to `password-reset.ts`, `api-v1.test.ts`, `dependencies`, `services/mobile-auth.ts`, `rate-limit.ts`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.04134697357203751 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `ref_react` to `EmptyState`, `access-log.tsx`, `components/app-shell.tsx`, `media-draft-editor.tsx`, `dependencies`, `RulesEditor`, `styleguide-client.tsx`, `web/src/components/post/post-card.tsx`, `suggest.ts`, `post-editor.tsx`, `web/src/components/ui/toast.tsx`, `comment-thread.tsx`, `ref_react`, `editor-preview.tsx`, `not-found-view.tsx`, `community-page-client.tsx`, `governance-tab.tsx`, `cn`, `error-view.tsx`, `rich-text-content.tsx`, `users.ts`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `password-reset.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11931818181818182 - nodes in this community are weakly interconnected._