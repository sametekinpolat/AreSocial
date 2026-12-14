# Graph Report - arel_social  (2026-12-15)

## Corpus Check
- 631 files · ~291,524 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3943 nodes · 14501 edges · 134 communities (120 shown, 14 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 139 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `f28d7d99`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- notifications-client.tsx
- mobile/package.json
- services/settings.ts
- compose.tsx
- app-shell.tsx
- media-draft-editor.tsx
- sidebar.tsx
- web/package.json
- factories.ts
- devDependencies
- [id].tsx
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
- community-page-client.tsx
- actions/evidence.ts
- Graphify Skill
- lucide-react
- draft.ts
- data-export.ts
- theme/theme-provider.tsx
- media-setup.ts
- GovernanceTab
- safe-fetch.ts
- register.tsx
- post-card.ts
- theme.ts
- notifications-client.tsx
- src/api.ts
- suggest.ts
- search.test.ts
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- media-worker.ts
- e2e-tests
- catalog
- comments.test.tsx
- dependencies
- dependencies
- InlineAlert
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
- utils.ts
- link-metadata.ts
- editor-preview.tsx
- scripts
- blockMediaHash
- useSession
- actions/media.ts
- use-comments.ts
- next-auth
- createApiClient
- Mobile sign-in sessions
- client.test.ts
- collect.ts
- ref_react
- Mobile sign-in sessions
- [name]/page.tsx
- color.ts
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
- toActionState
- postcss.config.mjs
- { GET, POST }
- Conventions
- auth
- markdown.ts
- Button
- error-view.tsx
- metro.config.js
- auth
- communities/page.tsx
- design-tokens.test.ts
- secure-tokens.ts
- scripts
- [id]/page.tsx
- tailwind.config.ts
- @aws-sdk/s3-request-presigner
- design-tokens.test.ts
- UploadTransport
- prisma/seed.ts
- Session
- scripts
- rate-limiter-flexible
- mobile/tsconfig.json
- next.config.ts
- jest
- enriched-html.tsx
- mobile/AGENTS.md
- @tiptap/extension-superscript
- zod@catalog:
- security-headers.ts
- env.d.ts
- ref_react
- devDependencies
- categories.ts
- link-preview-store.ts
- isMediaConfigured
- [slug]/page.tsx

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 151 edges
3. `Text()` - 120 edges
4. `ok()` - 104 edges
5. `fail()` - 100 edges
6. `useTheme()` - 93 edges
7. `lucide-react` - 88 edges
8. `auth` - 86 edges
9. `Button()` - 78 edges
10. `react-native` - 77 edges

## Surprising Connections (you probably didn't know these)
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → packages/shared/src/posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (134 total, 14 thin omitted)

### Community 0 - "notifications-client.tsx"
Cohesion: 0.05
Nodes (85): EditableRule, Comment, CommentsTab(), CommentsTabProps, ACTIONS, DAY, FALLBACK, Group (+77 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.05
Nodes (56): dependencies, @aresocial/shared@workspace:*, expo-constants@~58.0.16, expo-dev-client@~58.0.23, expo-device@~58.0.5, expo-font@~58.0.12, @expo-google-fonts/bricolage-grotesque@^0.4.2, @expo-google-fonts/figtree@^0.4.1 (+48 more)

### Community 2 - "services/settings.ts"
Cohesion: 0.03
Nodes (103): MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), deliver(), escapeHtml(), sendDataExportReadyEmail() (+95 more)

### Community 3 - "compose.tsx"
Cohesion: 0.06
Nodes (47): expo-image-picker@~58.0.10, CloseBar(), Composer(), ComposerSkeleton(), ComposeScreen(), EditPost(), NewPost(), TitleInput() (+39 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.11
Nodes (38): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+30 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.16
Nodes (19): apply(), draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+11 more)

### Community 6 - "sidebar.tsx"
Cohesion: 0.11
Nodes (26): AppLayout(), TabsLayout(), Logo(), LogoMark(), AppShell(), ShellContext, NAV_ITEMS, NavItem (+18 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (73): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1 (+65 more)

### Community 8 - "factories.ts"
Cohesion: 0.06
Nodes (65): HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment() (+57 more)

### Community 9 - "devDependencies"
Cohesion: 0.06
Nodes (31): devDependencies, dotenv@^17.2.3, eslint@catalog:, prisma@^7.6.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6 (+23 more)

### Community 10 - "[id].tsx"
Cohesion: 0.11
Nodes (15): SORTS, ComposerMode, CommentThreadContext, useComments(), CommentRow, commentRows(), walk(), MAX_INDENT (+7 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.12
Nodes (23): LEVELS, TEXT_TONE, ButtonProps, ButtonVariant, SIZES, VARIANTS, SOLID_ICON, ICONS (+15 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.06
Nodes (98): CommunityActionResult, createCommunityAction(), respondToInviteAction(), sendInviteAction(), getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), handleSubmit() (+90 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "src/posts.ts"
Cohesion: 0.09
Nodes (39): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+31 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "services/settings.ts"
Cohesion: 0.12
Nodes (28): COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c(), SKELETONS (+20 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.13
Nodes (17): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, BlockedFile, Db, EvidenceLogEntry, EvidenceLogPage (+9 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (93): About(), CommunityHeader(), CommunityScreen(), EventRow(), JoinCallout(), MembershipButton(), SHORT_MONTH, SORTS (+85 more)

### Community 24 - "actions/evidence.ts"
Cohesion: 0.18
Nodes (17): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+9 more)

### Community 26 - "lucide-react"
Cohesion: 0.10
Nodes (25): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), MOCK, SettingsPreview() (+17 more)

### Community 27 - "draft.ts"
Cohesion: 0.12
Nodes (28): snapshot(), submit(), createPostAction(), Status, usePostComposer(), reset(), submit(), draftToFormData() (+20 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (33): dynamic, GET(), PRIVATE, DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES (+25 more)

### Community 29 - "theme/theme-provider.tsx"
Cohesion: 0.11
Nodes (23): OnboardingLayout(), unstable_settings, SIZES, cssVars(), Theme, ThemeContext, ThemeProvider(), ThemeScope() (+15 more)

### Community 31 - "GovernanceTab"
Cohesion: 0.10
Nodes (42): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+34 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "register.tsx"
Cohesion: 0.14
Nodes (42): InviteCard(), EditProfileScreen(), save(), CheckEmail(), resend(), ForgotPassword(), submit(), SignIn() (+34 more)

### Community 34 - "post-card.ts"
Cohesion: 0.14
Nodes (26): variantKeys(), DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+18 more)

### Community 35 - "theme.ts"
Cohesion: 0.20
Nodes (13): baseCache, baseColors(), resolve(), TintRole, BaseRole, ColorScheme, FONTS, LAYOUT_CSS (+5 more)

### Community 36 - "notifications-client.tsx"
Cohesion: 0.31
Nodes (6): dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 37 - "src/api.ts"
Cohesion: 0.09
Nodes (50): POST, POST, DELETE, PATCH, PUT, PUT, PATCH, GET (+42 more)

### Community 38 - "suggest.ts"
Cohesion: 0.17
Nodes (19): Fetched, GROUPS, QuickSearchProps, Suggestions, useSuggestions(), canSuggest(), communityFromPath(), normalizeQuery() (+11 more)

### Community 39 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 41 - "with-api.ts"
Cohesion: 0.15
Nodes (15): GET, POST, POST, GET, POST, DELETE, create(), remove() (+7 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.11
Nodes (24): addPhotos(), newId(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+16 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.07
Nodes (50): RestrictedAccess, restrictMedia(), WEAKER, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages() (+42 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "media-worker.ts"
Cohesion: 0.07
Nodes (29): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocks() (+21 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "comments.test.tsx"
Cohesion: 0.13
Nodes (23): DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), MONTH, TIME, WEEKDAY (+15 more)

### Community 49 - "dependencies"
Cohesion: 0.07
Nodes (28): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+20 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "InlineAlert"
Cohesion: 0.11
Nodes (43): checkUsernameAvailability(), SetPasswordPage(), ChooseUsernamePage(), handleSubmit(), ForgotPasswordForm(), LoginForm(), GithubIcon(), OAuthButtons() (+35 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.26
Nodes (16): COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey, USERS, WELCOME_POST (+8 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.09
Nodes (33): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, mediaIdOfKey(), MediaVariants (+25 more)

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
Nodes (63): CreateCommunityScreen(), CommunitiesScreen(), CommunityCard, PostList(), commentKeys, directoryKey, setCachedMembership(), useCommunities() (+55 more)

### Community 62 - "security-headers.ts"
Cohesion: 0.09
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.04
Nodes (105): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), deletePostAction(), updatePostAction(), dynamic, GlobalModerationPage(), metadata (+97 more)

### Community 64 - "services/communities.ts"
Cohesion: 0.15
Nodes (15): @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, { databaseUrl }, pool, verificationTokenFor(), E2E, INTEGRATION (+7 more)

### Community 65 - "utils.ts"
Cohesion: 0.09
Nodes (24): CreatePostState, PostActionResult, votePostAction(), metadata, Params, PostRedirectPage(), HiddenPhotos(), State (+16 more)

### Community 66 - "link-metadata.ts"
Cohesion: 0.15
Nodes (11): go(), submit(), searchHref(), queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema (+3 more)

### Community 67 - "editor-preview.tsx"
Cohesion: 0.09
Nodes (34): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+26 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "blockMediaHash"
Cohesion: 0.30
Nodes (13): dynamic, EvidencePage(), metadata, blockMediaHash(), getEvidenceLog(), listBlockedFiles(), NOT_FOUND(), openEvidenceFile() (+5 more)

### Community 70 - "useSession"
Cohesion: 0.09
Nodes (34): DismissButton(), Home(), Notifications(), Profile(), RootLayout(), RootNavigator(), Offline(), OnboardingStart() (+26 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.09
Nodes (37): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+29 more)

### Community 72 - "use-comments.ts"
Cohesion: 0.18
Nodes (21): useToast(), asDeleted(), bumpCommentCount(), patchComment(), useAddComment(), useDeleteComment(), useSaveComment(), set() (+13 more)

### Community 73 - "next-auth"
Cohesion: 0.18
Nodes (10): Media, accountIds(), findMediaEvidence(), resolveLookup(), next-auth, next-auth/jwt, JWT, Session (+2 more)

### Community 74 - "createApiClient"
Cohesion: 0.31
Nodes (9): createApiClient(), accessToken(), post(), read(), refresh(), request(), send(), signOutLocally() (+1 more)

### Community 75 - "Mobile sign-in sessions"
Cohesion: 0.10
Nodes (37): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+29 more)

### Community 76 - "client.test.ts"
Cohesion: 0.19
Nodes (9): FetchLike, client(), inMinutes(), NOW, refreshTo(), Reply, reply(), server() (+1 more)

### Community 77 - "collect.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 78 - "ref_react"
Cohesion: 0.07
Nodes (46): useDemoVideoUrl(), EvidencePreview(), ago(), record(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview() (+38 more)

### Community 79 - "Mobile sign-in sessions"
Cohesion: 0.12
Nodes (14): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+6 more)

### Community 80 - "[name]/page.tsx"
Cohesion: 0.09
Nodes (23): CommunityModerationPage(), dynamic, generateMetadata(), Params, dynamic, generateMetadata(), Params, SearchParams (+15 more)

### Community 81 - "color.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.14
Nodes (14): exports, ./api, ./client, ./comments, ./composer, ./design, ./format, ./password-strength (+6 more)

### Community 84 - "services/media.ts"
Cohesion: 0.08
Nodes (45): env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, mediaQuota() (+37 more)

### Community 85 - "useTheme"
Cohesion: 0.15
Nodes (19): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+11 more)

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
Cohesion: 0.11
Nodes (26): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), editorHtmlToBlocks(), endContainer(), endLine() (+18 more)

### Community 94 - "toActionState"
Cohesion: 0.09
Nodes (36): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), refreshRules(), reorderRulesAction(), createEventAction() (+28 more)

### Community 97 - "Conventions"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 98 - "auth"
Cohesion: 0.04
Nodes (76): chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction() (+68 more)

### Community 99 - "markdown.ts"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 100 - "Button"
Cohesion: 0.05
Nodes (53): ConfirmEmailPage(), metadata, Error(), ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata (+45 more)

### Community 101 - "error-view.tsx"
Cohesion: 0.44
Nodes (7): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 102 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 103 - "auth"
Cohesion: 0.09
Nodes (50): POST, POST, GET, POST, POST, GET, POST, POST (+42 more)

### Community 105 - "design-tokens.test.ts"
Cohesion: 0.13
Nodes (21): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+13 more)

### Community 106 - "secure-tokens.ts"
Cohesion: 0.29
Nodes (5): expo-secure-store@~58.0.4, OPTIONS, tokens, StoredTokens, expo-secure-store

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "[id]/page.tsx"
Cohesion: 0.07
Nodes (52): GET, GET, POST, PUT, GET, CommunityPage(), getCommunityOverview(), isMember() (+44 more)

### Community 109 - "tailwind.config.ts"
Cohesion: 0.25
Nodes (6): colors, roles, TINT_ROLES, WEB_NAME, ColorRole, RADII

### Community 110 - "@aws-sdk/s3-request-presigner"
Cohesion: 0.26
Nodes (13): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, CreatePostSchema (+5 more)

### Community 111 - "design-tokens.test.ts"
Cohesion: 0.25
Nodes (5): css, dark, light, NOT_SHARED, primitives

### Community 113 - "prisma/seed.ts"
Cohesion: 0.22
Nodes (6): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, pool, prisma, pg, @prisma/adapter-pg

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "rate-limiter-flexible"
Cohesion: 0.36
Nodes (7): PUT, GET, getCommunityId(), getCommunityPosts(), getCommunityPostsPage(), communityPage(), CommunityPostsQuerySchema

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "next.config.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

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
Nodes (38): GET, GET, GET, GET, dynamic, findUser, generateMetadata(), Params (+30 more)

### Community 124 - "security-headers.ts"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 128 - "ref_react"
Cohesion: 0.09
Nodes (34): InviteUserForm(), handleSubmit(), InviteUserFormProps, AccessLog(), ACTION_LABEL, count(), describe(), LogFilter (+26 more)

### Community 130 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 135 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 136 - "link-preview-store.ts"
Cohesion: 0.14
Nodes (20): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), srcSet(), ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL (+12 more)

### Community 137 - "isMediaConfigured"
Cohesion: 0.15
Nodes (13): dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), Health and alerts (#102), Link previews (#104), Media uploads (#31, #100) (+5 more)

### Community 139 - "[slug]/page.tsx"
Cohesion: 0.21
Nodes (14): dynamic, findPost, generateMetadata(), Params, PostPage(), blocksOf(), commentSelect(), getComment() (+6 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1038 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `notifications-client.tsx`, `ref_react`, `services/settings.ts`, `app-shell.tsx`, `web/package.json`, `[slug]/page.tsx`, `ok`, `lucide-react`, `GovernanceTab`, `notifications-client.tsx`, `suggest.ts`, `search.test.ts`, `InlineAlert`, `security-headers.ts`, `web/src/components/post/post-card.tsx`, `utils.ts`, `editor-preview.tsx`, `blockMediaHash`, `actions/media.ts`, `[name]/page.tsx`, `toActionState`, `auth`, `next.config.ts`, `@tiptap/extension-superscript`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `notifications-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05382485289027345 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `ref_react`, `notifications-client.tsx`, `utils.ts`, `editor-preview.tsx`, `Button`, `app-shell.tsx`, `media-draft-editor.tsx`, `web/package.json`, `suggest.ts`, `design-tokens.test.ts`, `post-editor.tsx`, `ref_react`, `InlineAlert`, `@tiptap/extension-superscript`, `security-headers.ts`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.047619047619047616 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `web/package.json`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `services/settings.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.030485186775440102 - nodes in this community are weakly interconnected._