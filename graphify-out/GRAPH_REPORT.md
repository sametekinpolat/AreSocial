# Graph Report - arel_social  (2026-12-15)

## Corpus Check
- 633 files · ~293,166 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3966 nodes · 14547 edges · 137 communities (122 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 142 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `639cb143`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- notifications-client.tsx
- mobile/package.json
- account.ts
- compose.tsx
- app-shell.tsx
- cn
- useTheme
- web/package.json
- factories.ts
- devDependencies
- community-page-client.tsx
- env
- react-native
- ER: Content & Interactions
- with
- ok
- ER: Communities & Moderation
- src/posts.ts
- ER: Auth & User Profiles
- services/settings.ts
- scripts
- services/evidence.ts
- services/search.ts
- Text
- AUTH_LIMITS
- Graphify Skill
- not-found-view.tsx
- draft.ts
- data-export.ts
- validations/auth.ts
- Input
- GovernanceTab
- safe-fetch.ts
- register.tsx
- post-card.ts
- theme.ts
- next
- src/api.ts
- suggest.ts
- search/page.tsx
- editor-toolbar.tsx
- post-editor.tsx
- services/posts.ts
- components.json
- media-worker.ts
- e2e-tests
- catalog
- comments.test.tsx
- dependencies
- dependencies
- actions/auth.ts
- compilerOptions
- e2e/fixtures.ts
- validations/media.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- use-posts.ts
- security-headers.ts
- web/src/components/post/post-card.tsx
- services/communities.ts
- notifications-client.tsx
- link-metadata.ts
- editor-preview.tsx
- scripts
- services/result.ts
- integration/mobile-auth.test.ts
- actions/media.ts
- mobile/src/components/post/post-card.tsx
- src/auth.ts
- createApiClient
- Mobile sign-in sessions
- client.test.ts
- collect.ts
- ref_react
- Mobile sign-in sessions
- auth
- account-settings.tsx
- eslint.config.js
- exports
- services/media.ts
- useTheme
- [...path]/route.ts
- expo
- Repository layout
- AGENTS.md
- sanitizeRichText
- api-docs.test.ts
- actions/blocks.ts
- URL
- services/settings.ts
- postcss.config.mjs
- { GET, POST }
- Conventions
- services/comments.ts
- markdown.ts
- lucide-react
- error-view.tsx
- metro.config.js
- auth
- communities/page.tsx
- design-tokens.test.ts
- secure-tokens.ts
- scripts
- ApiClientOptions
- AuthShell
- @aws-sdk/s3-request-presigner
- login-form.tsx
- InlineAlert
- loadSettings
- Session
- scripts
- session-version.ts
- mobile/tsconfig.json
- validations/mobile-auth.ts
- jest
- enriched-html.tsx
- mobile/AGENTS.md
- @tiptap/extension-superscript
- zod@catalog:
- security-headers.ts
- env.d.ts
- eslint.config.js
- sendNewSignInEmail
- mobileLogoutEverywhere
- CreateEventFormProps
- devDependencies
- services/reports.ts
- link-preview-store.ts
- Media uploads (#31, #100)
- services/communities.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 151 edges
3. `Text()` - 115 edges
4. `ok()` - 104 edges
5. `fail()` - 100 edges
6. `useTheme()` - 93 edges
7. `lucide-react` - 88 edges
8. `auth` - 86 edges
9. `react-native` - 77 edges
10. `guard()` - 75 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Reference` --references--> `MobileLoginResponse`  [INFERRED]
  docs/api/README.md → packages/shared/src/api.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (137 total, 15 thin omitted)

### Community 0 - "notifications-client.tsx"
Cohesion: 0.07
Nodes (71): BlockButton(), BlockedNotice(), Comment, CommentsTab(), CommentsTabProps, BlockedFiles(), block(), run() (+63 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.05
Nodes (59): dependencies, @aresocial/shared@workspace:*, expo-constants@~58.0.16, expo-dev-client@~58.0.23, expo-device@~58.0.5, expo-font@~58.0.12, @expo-google-fonts/bricolage-grotesque@^0.4.2, @expo-google-fonts/figtree@^0.4.1 (+51 more)

### Community 2 - "account.ts"
Cohesion: 0.07
Nodes (58): deliver(), sendPasswordResetEmail(), sendVerificationEmail(), checkRateLimit(), clearRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage() (+50 more)

### Community 3 - "compose.tsx"
Cohesion: 0.08
Nodes (39): CloseBar(), Composer(), ComposerSkeleton(), ComposeScreen(), EditPost(), NewPost(), TitleInput(), EditorSpike() (+31 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.09
Nodes (46): getReportOptionsAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+38 more)

### Community 5 - "cn"
Cohesion: 0.08
Nodes (49): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview() (+41 more)

### Community 6 - "useTheme"
Cohesion: 0.06
Nodes (51): AppLayout(), DismissButton(), Home(), TabsLayout(), Notifications(), Profile(), AuthLayout(), unstable_settings (+43 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (77): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1 (+69 more)

### Community 8 - "factories.ts"
Cohesion: 0.07
Nodes (68): adapter, globalForPrisma, pool, prisma, blockUser(), createCommunity(), getModerationPanel(), countUnreadNotifications() (+60 more)

### Community 9 - "devDependencies"
Cohesion: 0.06
Nodes (31): devDependencies, dotenv@^17.2.3, eslint@catalog:, prisma@^7.6.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6 (+23 more)

### Community 10 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (51): rsvpEventAction(), dynamic, GlobalModerationPage(), metadata, ModPreview(), u(), BrandPanel(), SHOWCASE (+43 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.06
Nodes (53): MONTH, TIME, WEEKDAY, tapFeedback(), VoteButton(), VoteControl(), press(), PostBody() (+45 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.10
Nodes (50): Media, displayUrl(), displayVariant(), findLinkPreview(), toLinkPreviewState(), linkPreviewRateLimit, joinCommunity(), leaveCommunity() (+42 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "src/posts.ts"
Cohesion: 0.08
Nodes (41): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+33 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "services/settings.ts"
Cohesion: 0.16
Nodes (24): getRemovedPostMediaAction(), CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading() (+16 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.07
Nodes (46): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+38 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (37): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+29 more)

### Community 23 - "Text"
Cohesion: 0.10
Nodes (58): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+50 more)

### Community 24 - "AUTH_LIMITS"
Cohesion: 0.13
Nodes (20): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+12 more)

### Community 26 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 27 - "draft.ts"
Cohesion: 0.12
Nodes (29): snapshot(), submit(), createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit() (+21 more)

### Community 28 - "data-export.ts"
Cohesion: 0.08
Nodes (30): dynamic, metadata, PrivacySettingsPage(), DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES (+22 more)

### Community 29 - "validations/auth.ts"
Cohesion: 0.11
Nodes (18): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, PLACEHOLDER_USERNAME, RegisterSchema, RESERVED_USERNAMES (+10 more)

### Community 30 - "Input"
Cohesion: 0.22
Nodes (14): requestPasswordResetAction(), createCommunityAction(), ForgotPasswordPage(), metadata, ForgotPasswordForm(), handleSubmit(), CreateCommunityForm(), handleSubmit() (+6 more)

### Community 31 - "GovernanceTab"
Cohesion: 0.08
Nodes (67): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+59 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "register.tsx"
Cohesion: 0.15
Nodes (37): CreateCommunityScreen(), CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register() (+29 more)

### Community 34 - "post-card.ts"
Cohesion: 0.10
Nodes (31): getMediaHealth(), HEALTH_LIMITS, MediaHealth, variantKeys(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueProcessMedia() (+23 more)

### Community 35 - "theme.ts"
Cohesion: 0.07
Nodes (35): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+27 more)

### Community 36 - "next"
Cohesion: 0.15
Nodes (12): getNotificationsAction(), LoginPage(), metadata, metadata, dynamic, generateMetadata(), NotificationsPage(), dynamic (+4 more)

### Community 37 - "src/api.ts"
Cohesion: 0.06
Nodes (66): POST, DELETE, PATCH, PUT, PUT, POST, GET, POST (+58 more)

### Community 38 - "suggest.ts"
Cohesion: 0.16
Nodes (19): Fetched, GROUPS, LoadingRows(), QuickSearchProps, Suggestions, useSuggestions(), canSuggest(), communityFromPath() (+11 more)

### Community 39 - "search/page.tsx"
Cohesion: 0.47
Nodes (5): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams()

### Community 41 - "editor-toolbar.tsx"
Cohesion: 0.15
Nodes (9): EditorToolbar(), LinkSheet(), apply(), Separator(), RichTextEditorController, Harness(), normalizeLinkUrl(), normalizeHref() (+1 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.07
Nodes (37): addPhotos(), newId(), applyProfileImagesAction(), LinkPopover(), apply(), BodyRead, Field, PostEditor() (+29 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.09
Nodes (37): CreatePostState, PostActionResult, votePostAction(), GET, metadata, Params, PostRedirectPage(), attachPostImages() (+29 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "media-worker.ts"
Cohesion: 0.07
Nodes (33): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), EVERY_NODE (+25 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "comments.test.tsx"
Cohesion: 0.27
Nodes (14): DAY, DURATIONS, ScheduleEventScreen(), EventTicket(), useCreateEvent(), addHours(), combine(), eventWindow() (+6 more)

### Community 49 - "dependencies"
Cohesion: 0.07
Nodes (28): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+20 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "actions/auth.ts"
Cohesion: 0.15
Nodes (25): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), FormResult, logoutAction(), registerAction(), toVerificationForm(), metadata (+17 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.21
Nodes (19): COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey, USERS, WELCOME_POST (+11 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.08
Nodes (38): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, mediaIdOfKey(), MediaVariants (+30 more)

### Community 55 - "env"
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

### Community 61 - "use-posts.ts"
Cohesion: 0.04
Nodes (87): CommunitiesScreen(), CommunityCard, commentKeys, directoryKey, setCachedMembership(), useCommunities(), useMembership(), RsvpState (+79 more)

### Community 62 - "security-headers.ts"
Cohesion: 0.09
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (72): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread() (+64 more)

### Community 64 - "services/communities.ts"
Cohesion: 0.19
Nodes (12): @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, E2E, INTEGRATION, resolveTestEnv(), swapDatabase(), TestTarget (+4 more)

### Community 65 - "notifications-client.tsx"
Cohesion: 0.06
Nodes (44): markAllReadAction(), markReadAction(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+36 more)

### Community 66 - "link-metadata.ts"
Cohesion: 0.15
Nodes (11): GET(), PRIVATE, STATUS, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParamsSchema, SearchSort (+3 more)

### Community 67 - "editor-preview.tsx"
Cohesion: 0.12
Nodes (23): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+15 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "services/result.ts"
Cohesion: 0.18
Nodes (13): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createEventAction(), EventActionResult, handleSubmit(), unblockUser() (+5 more)

### Community 70 - "integration/mobile-auth.test.ts"
Cohesion: 0.17
Nodes (13): authenticateBearer(), guardConfig(), listMobileSessions(), mobileLogin(), onboardingOf(), authAs(), bearer(), ip() (+5 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.08
Nodes (28): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+20 more)

### Community 72 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (68): PostWithComments(), SORTS, CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext (+60 more)

### Community 73 - "src/auth.ts"
Cohesion: 0.16
Nodes (13): AccountRateLimited, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config, next-auth (+5 more)

### Community 74 - "createApiClient"
Cohesion: 0.27
Nodes (10): ApiRequestError, createApiClient(), accessToken(), post(), read(), refresh(), request(), send() (+2 more)

### Community 75 - "Mobile sign-in sessions"
Cohesion: 0.18
Nodes (20): AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError, newRefreshToken(), newSession(), refreshTokenMatches(), refreshTokenSession() (+12 more)

### Community 76 - "client.test.ts"
Cohesion: 0.19
Nodes (9): FetchLike, client(), inMinutes(), NOW, refreshTo(), Reply, reply(), server() (+1 more)

### Community 77 - "collect.ts"
Cohesion: 0.22
Nodes (11): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+3 more)

### Community 78 - "ref_react"
Cohesion: 0.07
Nodes (44): addHours(), combine(), CreateEventForm(), DURATIONS, pad(), toDateValue(), InviteUserForm(), handleSubmit() (+36 more)

### Community 79 - "Mobile sign-in sessions"
Cohesion: 0.25
Nodes (8): deviceName(), Endpoints, How long sessions last, Keys and rotation, Mobile sign-in sessions, Shared password check, Threat model, Tokens

### Community 80 - "auth"
Cohesion: 0.06
Nodes (43): addRuleAction(), CommunityActionResult, joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction(), sendInviteAction() (+35 more)

### Community 81 - "account-settings.tsx"
Cohesion: 0.18
Nodes (14): AccountSettingsPage(), dynamic, metadata, AccountSettings(), EmailCard(), cancel(), handleSubmit(), LinkedAccountsCard() (+6 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.14
Nodes (14): exports, ./api, ./client, ./comments, ./composer, ./design, ./format, ./password-strength (+6 more)

### Community 84 - "services/media.ts"
Cohesion: 0.09
Nodes (40): { config, s3 }, origins, env(), envNumber(), evidenceRetentionDays(), formatBytes(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS (+32 more)

### Community 85 - "useTheme"
Cohesion: 0.13
Nodes (20): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+12 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (24): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, typedRoutes (+16 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 90 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 91 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 92 - "actions/blocks.ts"
Cohesion: 0.12
Nodes (26): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+18 more)

### Community 94 - "services/settings.ts"
Cohesion: 0.11
Nodes (37): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+29 more)

### Community 97 - "Conventions"
Cohesion: 0.12
Nodes (14): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, Adding an endpoint, Authentication, Conventions (+6 more)

### Community 98 - "services/comments.ts"
Cohesion: 0.10
Nodes (37): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), GET (+29 more)

### Community 99 - "markdown.ts"
Cohesion: 0.50
Nodes (8): QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId(), renderOption()

### Community 100 - "lucide-react"
Cohesion: 0.11
Nodes (21): Error(), Error(), SettingsLayout(), MOCK, SettingsPreview(), RulesSettingsClient(), RulesSettingsClientProps, ErrorView() (+13 more)

### Community 101 - "error-view.tsx"
Cohesion: 0.32
Nodes (9): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext() (+1 more)

### Community 102 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 103 - "auth"
Cohesion: 0.06
Nodes (94): POST, POST, POST, POST, POST, GET, POST, POST (+86 more)

### Community 105 - "design-tokens.test.ts"
Cohesion: 0.14
Nodes (20): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), Spoiler() (+12 more)

### Community 106 - "secure-tokens.ts"
Cohesion: 0.29
Nodes (5): expo-secure-store@~58.0.4, OPTIONS, tokens, StoredTokens, expo-secure-store

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 109 - "AuthShell"
Cohesion: 0.23
Nodes (9): ConfirmEmailPage(), metadata, metadata, ResetPasswordPage(), metadata, StatusCard(), VerifyPage(), AuthShell() (+1 more)

### Community 110 - "@aws-sdk/s3-request-presigner"
Cohesion: 0.29
Nodes (12): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, CreatePostSchema, parseJsonField() (+4 more)

### Community 111 - "login-form.tsx"
Cohesion: 0.29
Nodes (9): loginAction(), loginWithGithub(), signIn, LoginForm(), handleSubmit(), GithubIcon(), OAuthButtons(), useFinishSignIn() (+1 more)

### Community 112 - "InlineAlert"
Cohesion: 0.29
Nodes (9): resendVerificationEmailAction(), reportAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), DetailsStep(), submit() (+1 more)

### Community 113 - "loadSettings"
Cohesion: 0.29
Nodes (7): loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic, metadata, ProfileSettingsPage()

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "session-version.ts"
Cohesion: 0.31
Nodes (8): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign(), later(), signedInToken()

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "validations/mobile-auth.ts"
Cohesion: 0.31
Nodes (7): deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "enriched-html.tsx"
Cohesion: 0.33
Nodes (4): react-native-keyboard-controller@1.22.7, EnrichedTextInput, METHODS, react-native-keyboard-controller

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "@tiptap/extension-superscript"
Cohesion: 0.09
Nodes (37): PATCH, GET, GET, GET, dynamic, findUser, generateMetadata(), Params (+29 more)

### Community 124 - "security-headers.ts"
Cohesion: 0.15
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 126 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

### Community 127 - "sendNewSignInEmail"
Cohesion: 0.40
Nodes (4): escapeHtml(), sendNewSignInEmail(), sendMail, SMTP

### Community 130 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 135 - "services/reports.ts"
Cohesion: 0.07
Nodes (31): reviewPlatformReportAction(), decide(), RestrictedAccess, WEAKER, communitySelect, createReport(), isCommunityStaff(), itemWhere() (+23 more)

### Community 136 - "link-preview-store.ts"
Cohesion: 0.11
Nodes (16): pool, prisma, dynamic, GET(), sameToken(), isMediaConfigured(), publicMediaUrl(), srcSet() (+8 more)

### Community 137 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 139 - "services/communities.ts"
Cohesion: 0.08
Nodes (32): GET, GET, dynamic, findPost, generateMetadata(), Params, PostPage(), CommunityPage() (+24 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1049 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `notifications-client.tsx`, `app-shell.tsx`, `cn`, `web/package.json`, `services/reports.ts`, `community-page-client.tsx`, `services/communities.ts`, `services/evidence.ts`, `AUTH_LIMITS`, `not-found-view.tsx`, `Input`, `GovernanceTab`, `suggest.ts`, `search/page.tsx`, `services/posts.ts`, `actions/auth.ts`, `security-headers.ts`, `web/src/components/post/post-card.tsx`, `notifications-client.tsx`, `link-metadata.ts`, `editor-preview.tsx`, `services/result.ts`, `actions/media.ts`, `ref_react`, `auth`, `account-settings.tsx`, `services/settings.ts`, `services/comments.ts`, `lucide-react`, `AuthShell`, `login-form.tsx`, `InlineAlert`, `loadSettings`, `@tiptap/extension-superscript`, `security-headers.ts`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `notifications-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06795707973911214 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `app-shell.tsx` to `notifications-client.tsx`, `notifications-client.tsx`, `lucide-react`, `cn`, `suggest.ts`, `community-page-client.tsx`, `post-editor.tsx`, `AuthShell`, `ref_react`, `login-form.tsx`, `InlineAlert`, `account-settings.tsx`, `actions/auth.ts`, `AUTH_LIMITS`, `not-found-view.tsx`, `GovernanceTab`, `Input`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.04519774011299435 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `notifications-client.tsx`, `app-shell.tsx`, `cn`, `web/package.json`, `community-page-client.tsx`, `services/evidence.ts`, `AUTH_LIMITS`, `not-found-view.tsx`, `Input`, `suggest.ts`, `post-editor.tsx`, `actions/auth.ts`, `security-headers.ts`, `web/src/components/post/post-card.tsx`, `notifications-client.tsx`, `ref_react`, `account-settings.tsx`, `design-tokens.test.ts`, `AuthShell`, `login-form.tsx`, `InlineAlert`, `@tiptap/extension-superscript`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `account.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06738245094409478 - nodes in this community are weakly interconnected._