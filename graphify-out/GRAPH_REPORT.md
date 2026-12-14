# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 603 files · ~276,313 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3782 nodes · 13643 edges · 145 communities (123 shown, 22 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 127 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6bc56e6c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- EmptyState
- dependencies
- web/package.json
- services/result.ts
- components/app-shell.tsx
- media-draft-editor.tsx
- services/evidence.ts
- dependencies
- integration/media.test.ts
- devDependencies
- schema.ts
- env
- ui/index.ts
- users
- with
- ok
- communities
- Text
- users
- page-skeletons.tsx
- scripts
- useTheme
- services/search.ts
- utils.ts
- web/src/components/ui/toast.tsx
- graphify skill (/graphify trigger)
- styleguide-client.tsx
- post-draft.ts
- data-export.ts
- editor.test.tsx
- media-setup.ts
- actions/moderation.ts
- safe-fetch.ts
- Button
- web/src/components/ui/toast.tsx
- categories.ts
- search
- api-v1.test.ts
- suggest.ts
- loginHref
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- lucide-react-native
- e2e-tests
- catalog
- session.tsx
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
- app/_layout.tsx
- app/layout.tsx
- community-page-client.tsx
- media-worker.ts
- account.ts
- validations/search.ts
- sample-content.ts
- scripts
- not-found-view.tsx
- useTheme
- actions/media.ts
- src/api.ts
- Media uploads (#31, #100)
- next
- services/mobile-auth.ts
- theme.ts
- services/comments.ts
- cn
- client.test.ts
- auth
- toActionState
- shared/eslint.config.mjs
- exports
- link-preview-store.ts
- html.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- services/media.ts
- URL
- password-reset.ts
- postcss.config.mjs
- { GET, POST }
- post.ts
- privacy/page.tsx
- use-comments.ts
- api-posts.test.ts
- search/query.ts
- data-export.ts
- validations/api.ts
- password-strength.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- withApi
- mobile/package.json
- devDependencies
- rate-limit.ts
- categories.ts
- src/auth.ts
- Session
- scripts
- search.test.ts
- mobile/tsconfig.json
- readableForeground
- jest
- prisma/seed.ts
- mobile/AGENTS.md
- loginHref
- markdown.ts
- security-headers.ts
- env.d.ts
- comment-bar.tsx
- ioredis
- QuickSearch
- Media uploads (#31, #100)
- metro.config.js
- sidebar.tsx
- enriched-html.tsx
- eslint.config.js
- expo-font@~58.0.12
- @expo-google-fonts/figtree
- @expo-google-fonts/geist-mono
- expo-linking@~58.0.17
- react-native-css-interop@0.2.7
- react-native-screens@~4.31.0
- rate-limiter-flexible
- @tiptap/react
- micromark-extension-gfm

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 100 edges
4. `fail()` - 96 edges
5. `Text()` - 95 edges
6. `lucide-react` - 88 edges
7. `auth` - 86 edges
8. `guard()` - 75 edges
9. `useTheme()` - 74 edges
10. `next` - 74 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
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

## Communities (145 total, 22 thin omitted)

### Community 0 - "EmptyState"
Cohesion: 0.05
Nodes (96): dynamic, GlobalModerationPage(), metadata, InviteUserForm(), handleSubmit(), InviteUserFormProps, EditableRule, Comment (+88 more)

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (26): dependencies, expo-device@~58.0.5, expo-haptics@~58.0.8, expo-image@~58.0.19, expo-router@~58.1.0, expo-splash-screen@~58.0.15, expo-status-bar@~58.0.6, expo-system-ui@~58.0.7 (+18 more)

### Community 2 - "web/package.json"
Cohesion: 0.06
Nodes (30): @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, bullmq@^6.7.13, file-type@^22.3.0, react@^19.3.1, remark-gfm@^4.0.1, shadcn@^4.1.1, @tiptap/core@3.34.0 (+22 more)

### Community 3 - "services/result.ts"
Cohesion: 0.07
Nodes (37): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), EventActionResult, dynamic, findUser, generateMetadata() (+29 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.09
Nodes (39): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+31 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.19
Nodes (15): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+7 more)

### Community 6 - "services/evidence.ts"
Cohesion: 0.07
Nodes (56): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+48 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (39): dependencies, @aresocial/shared@workspace:*, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1, jose@^6.3.1, lucide-react@^1.7.0 (+31 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.07
Nodes (67): PUT, PUT, adapter, globalForPrisma, pool, prisma, createCommunity(), reportComment() (+59 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.08
Nodes (31): readBody(), autolinkDoc(), linkify(), visit(), blocksText(), blockText(), fromPlainText(), inlineText() (+23 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "ui/index.ts"
Cohesion: 0.08
Nodes (38): MONTH, TIME, WEEKDAY, tapFeedback(), VoteButton(), press(), SIZES, ButtonProps (+30 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.12
Nodes (55): removalAccess(), requestMediaRelocation(), restrictMedia(), isMediaConfigured(), createComment(), findReachableComment(), setCommentSaved(), setCommentVote() (+47 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.06
Nodes (63): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+55 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "useTheme"
Cohesion: 0.07
Nodes (45): AppLayout(), DismissButton(), Home(), TabsLayout(), Notifications(), Profile(), AuthLayout(), unstable_settings (+37 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (30): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+22 more)

### Community 23 - "utils.ts"
Cohesion: 0.11
Nodes (22): SettingsLayout(), MOCK, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+14 more)

### Community 24 - "web/src/components/ui/toast.tsx"
Cohesion: 0.10
Nodes (24): dynamic, findPost, generateMetadata(), Params, PostPage(), BlockButton(), BlockedNotice(), close() (+16 more)

### Community 26 - "styleguide-client.tsx"
Cohesion: 0.06
Nodes (50): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), ModPreview(), u() (+42 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.16
Nodes (20): createPostAction(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+12 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (28): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+20 more)

### Community 29 - "editor.test.tsx"
Cohesion: 0.09
Nodes (22): EditorSpike(), View_, EditorLayout(), EditorToolbar(), LinkSheet(), Separator(), ToolButton(), RichTextEditor() (+14 more)

### Community 30 - "media-setup.ts"
Cohesion: 0.10
Nodes (33): { config, s3 }, origins, env(), envNumber(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError (+25 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.10
Nodes (42): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+34 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "Button"
Cohesion: 0.15
Nodes (37): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+29 more)

### Community 34 - "web/src/components/ui/toast.tsx"
Cohesion: 0.12
Nodes (21): dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, failLinkPreview(), DataExportJob (+13 more)

### Community 35 - "categories.ts"
Cohesion: 0.11
Nodes (25): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, createReport(), getReportOptions() (+17 more)

### Community 36 - "search"
Cohesion: 0.11
Nodes (26): completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction() (+18 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.14
Nodes (27): POST, POST, GET, GET, LONG, register(), signUp(), create() (+19 more)

### Community 38 - "suggest.ts"
Cohesion: 0.17
Nodes (17): useSuggestions(), go(), submit(), canSuggest(), communityFromPath(), normalizeQuery(), plain(), searchHref() (+9 more)

### Community 39 - "loginHref"
Cohesion: 0.19
Nodes (11): passwordSchema(), AddRuleSchema, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, ChangePasswordSchema, EmailChangeSchema, PreferencesSchema (+3 more)

### Community 41 - "with-api.ts"
Cohesion: 0.10
Nodes (45): POST, POST, GET, DELETE, PATCH, POST, POST, GET (+37 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.09
Nodes (31): applyProfileImagesAction(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+23 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.07
Nodes (45): CreatePostState, PostActionResult, updatePostAction(), votePostAction(), dynamic, HomePage(), metadata, metadata (+37 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "lucide-react-native"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "session.tsx"
Cohesion: 0.05
Nodes (82): CreateCommunityScreen(), PostScreen(), CommunitiesScreen(), OnboardingStart(), useToast(), asDeleted(), bumpCommentCount(), commentKeys (+74 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.12
Nodes (15): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+7 more)

### Community 50 - "shared/package.json"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "ref_react"
Cohesion: 0.06
Nodes (83): checkUsernameAvailability(), chooseUsernameAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, OnboardingPage() (+75 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (31): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+23 more)

### Community 54 - "link-preview-fetcher.ts"
Cohesion: 0.11
Nodes (29): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, renditionKey() (+21 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "devDependencies"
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

### Community 61 - "app/_layout.tsx"
Cohesion: 0.14
Nodes (13): RootLayout(), RootNavigator(), ToastProvider(), screenAccess(), SessionStatus, ThemeProvider(), wrap(), wrap() (+5 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (71): rsvpEventAction(), BrandPanel(), SHOWCASE, AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient() (+63 more)

### Community 64 - "media-worker.ts"
Cohesion: 0.22
Nodes (16): DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), useCreateEvent(), addHours(), combine() (+8 more)

### Community 65 - "account.ts"
Cohesion: 0.12
Nodes (22): metadata, StatusCard(), VerifyPage(), registerRateLimit, BCRYPT_ROUNDS, completeOnboarding(), registerUser(), sameUsername() (+14 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.22
Nodes (7): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SuggestParams

### Community 67 - "sample-content.ts"
Cohesion: 0.11
Nodes (24): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+16 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.19
Nodes (12): Error(), PostNotFound(), CommunityNotFound(), Error(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound() (+4 more)

### Community 70 - "useTheme"
Cohesion: 0.09
Nodes (38): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+30 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.08
Nodes (40): apply(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+32 more)

### Community 72 - "src/api.ts"
Cohesion: 0.08
Nodes (38): GET, POST, PUT, rsvp(), Reference, ApiErrorCode, CommunitiesResponse, CommunityEvent (+30 more)

### Community 73 - "Media uploads (#31, #100)"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "next"
Cohesion: 0.11
Nodes (22): AuthPrompt(), Logo(), LogoMark(), CommunitiesPageClient(), CommunityItem, SORTERS, View, toCommunityName() (+14 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.07
Nodes (47): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+39 more)

### Community 76 - "theme.ts"
Cohesion: 0.13
Nodes (17): css, dark, light, NOT_SHARED, primitives, baseCache, LAYOUT, TintRole (+9 more)

### Community 77 - "services/comments.ts"
Cohesion: 0.17
Nodes (20): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), voteCommentAction(), submit(), isBlockedBetween() (+12 more)

### Community 78 - "cn"
Cohesion: 0.07
Nodes (45): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+37 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (38): expo-secure-store@~58.0.4, AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, OPTIONS, secureTokens (+30 more)

### Community 80 - "auth"
Cohesion: 0.04
Nodes (73): saveCommentAction(), addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction() (+65 more)

### Community 81 - "toActionState"
Cohesion: 0.11
Nodes (37): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+29 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "link-preview-store.ts"
Cohesion: 0.09
Nodes (27): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, sourceKey() (+19 more)

### Community 85 - "html.ts"
Cohesion: 0.10
Nodes (28): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+20 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "services/media.ts"
Cohesion: 0.11
Nodes (28): mediaQuota(), variantKeys(), BucketKind, expireDataExports(), archiveEvidence(), canSee(), checkUploadQuota(), cleanupMedia() (+20 more)

### Community 94 - "password-reset.ts"
Cohesion: 0.12
Nodes (24): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), emailRateLimit, passwordResetRateLimit (+16 more)

### Community 97 - "post.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 98 - "privacy/page.tsx"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 99 - "use-comments.ts"
Cohesion: 0.17
Nodes (9): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+1 more)

### Community 100 - "api-posts.test.ts"
Cohesion: 0.17
Nodes (17): GET, POST, DELETE, GET, PATCH, POST, getPost(), patchJson() (+9 more)

### Community 101 - "search/query.ts"
Cohesion: 0.35
Nodes (9): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext() (+1 more)

### Community 102 - "data-export.ts"
Cohesion: 0.14
Nodes (17): dynamic, GET(), PRIVATE, dynamic, metadata, PrivacySettingsPage(), formatBytes(), listBlockedUsers() (+9 more)

### Community 103 - "validations/api.ts"
Cohesion: 0.09
Nodes (24): PUT, GET, POST, POST, PUT, getCommunityId(), getBlockedPostAuthor(), membership() (+16 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (20): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), Spoiler() (+12 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "withApi"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 109 - "mobile/package.json"
Cohesion: 0.11
Nodes (18): @aresocial/shared@workspace:*, expo-constants@~58.0.16, expo-dev-client@~58.0.23, @expo-google-fonts/bricolage-grotesque@^0.4.2, expo-web-browser@~58.1.0, react@19.3.0, zod@catalog:, @aresocial/shared (+10 more)

### Community 110 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 111 - "rate-limit.ts"
Cohesion: 0.14
Nodes (21): checkRateLimit(), clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce() (+13 more)

### Community 112 - "categories.ts"
Cohesion: 0.20
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

### Community 113 - "src/auth.ts"
Cohesion: 0.18
Nodes (14): AccountRateLimited, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, checkSessionToken(), issueSessionProof(), JwtEvent (+6 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "readableForeground"
Cohesion: 0.30
Nodes (11): communityThemeStyle(), contrast(), luminance(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, hashString(), isHexColor() (+3 more)

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "loginHref"
Cohesion: 0.24
Nodes (8): LoginPage(), metadata, dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 123 - "markdown.ts"
Cohesion: 0.29
Nodes (6): blocks(), inline(), markdownToDoc(), paragraph(), RichTextListItem, RichTextTableRow

### Community 124 - "security-headers.ts"
Cohesion: 0.15
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 126 - "comment-bar.tsx"
Cohesion: 0.28
Nodes (6): CommentBar(), send(), failed(), ComposerMode, useAddComment(), useEditComment()

### Community 127 - "ioredis"
Cohesion: 0.19
Nodes (16): byte(), clamp01(), hexToOklab(), mixOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex() (+8 more)

### Community 128 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 129 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 130 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 133 - "sidebar.tsx"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

### Community 134 - "enriched-html.tsx"
Cohesion: 0.33
Nodes (4): react-native-keyboard-controller@1.22.7, EnrichedTextInput, METHODS, react-native-keyboard-controller

### Community 135 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 991 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `lucide-react` connect `not-found-view.tsx` to `EmptyState`, `account.ts`, `web/package.json`, `services/result.ts`, `components/app-shell.tsx`, `media-draft-editor.tsx`, `services/evidence.ts`, `dependencies`, `rich-text-content.tsx`, `next`, `post-editor.tsx`, `cn`, `ref_react`, `utils.ts`, `web/src/components/ui/toast.tsx`, `styleguide-client.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `EmptyState` be split into smaller, more focused modules?**
  _Cohesion score 0.049935483870967745 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `EmptyState`, `web/package.json`, `services/result.ts`, `components/app-shell.tsx`, `services/evidence.ts`, `dependencies`, `utils.ts`, `web/src/components/ui/toast.tsx`, `actions/moderation.ts`, `categories.ts`, `search`, `suggest.ts`, `services/posts.ts`, `ref_react`, `app/layout.tsx`, `community-page-client.tsx`, `account.ts`, `sample-content.ts`, `not-found-view.tsx`, `actions/media.ts`, `services/comments.ts`, `cn`, `auth`, `toActionState`, `[...missing]/page.tsx`, `post.ts`, `privacy/page.tsx`, `search.test.ts`, `loginHref`, `security-headers.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07692307692307693 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `EmptyState`, `QuickSearch`, `components/app-shell.tsx`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `next`, `post-editor.tsx`, `ref_react`, `page-skeletons.tsx`, `utils.ts`, `web/src/components/ui/toast.tsx`, `styleguide-client.tsx`, `actions/moderation.ts`, `app/layout.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._