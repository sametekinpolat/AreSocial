# Graph Report - arel_social-109  (2026-12-15)

## Corpus Check
- 629 files · ~292,262 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .toml 1, .prisma 1)

## Summary
- 3942 nodes · 14463 edges · 131 communities (118 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 141 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `eb512d14`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- notifications-client.tsx
- mobile/package.json
- services/settings.ts
- src/auth.ts
- components/app-shell.tsx
- sidebar.tsx
- theme/theme-provider.tsx
- web/package.json
- prisma.ts
- devDependencies
- markdown.ts
- env
- react-native
- users
- with
- ok
- communities
- rich-text.tsx
- users
- pages-preview.tsx
- scripts
- services/evidence.ts
- services/search.ts
- Text
- settings-preview.tsx
- graphify skill (/graphify trigger)
- actions/settings.ts
- post-editor.tsx
- data-export.ts
- theme.ts
- storage.ts
- actions/moderation.ts
- link-previews.test.ts
- Button
- media-worker.ts
- services/reports.ts
- loginHref
- api-v1.test.ts
- suggest.ts
- media.tsx
- validations/api.ts
- validations/media.ts
- services/posts.ts
- components.json
- schema.ts
- e2e-tests
- catalog
- schedule-event.tsx
- RichTextDoc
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
- mobile/src/components/post/post-card.tsx
- app/layout.tsx
- comment-thread.tsx
- test-env.ts
- ref_react
- validations/search.ts
- editor-preview.tsx
- scripts
- lucide-react
- lib/uploads.ts
- actions/media.ts
- comment-item.tsx
- next-auth.d.ts
- web/src/components/post/post-card.tsx
- services/mobile-auth.ts
- with-api.ts
- postPath
- cn
- Mobile sign-in sessions
- [name]/page.tsx
- auth
- eslint.config.js
- exports
- services/media.ts
- link-preview-fetcher.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- createApiClient
- client.test.ts
- html.ts
- globals.d.ts
- toActionState
- postcss.config.mjs
- { GET, POST }
- suggest/route.ts
- loadSettings
- QuickSearch
- (main)/layout.tsx
- search/query.ts
- api-docs.test.ts
- apiOk
- metro.config.js
- rich-text-content.tsx
- secure-tokens.ts
- scripts
- src/api.ts
- actions/blocks.ts
- post.ts
- rate-limit.ts
- UploadTransport
- completeUpload
- Session
- scripts
- onboarding/route.ts
- mobile/tsconfig.json
- CreateEventFormProps
- jest
- zod@catalog:
- mobile/AGENTS.md
- [username]/page.tsx
- security-headers.ts
- env.d.ts
- evidence-search.tsx
- devDependencies
- link-preview-store.ts
- ref_node_crypto

## God Nodes (most connected - your core abstractions)
1. `cn()` - 174 edges
2. `Button()` - 149 edges
3. `Text()` - 119 edges
4. `ok()` - 104 edges
5. `fail()` - 100 edges
6. `useTheme()` - 92 edges
7. `lucide-react` - 89 edges
8. `auth` - 86 edges
9. `Button()` - 77 edges
10. `react-native` - 75 edges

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

## Communities (131 total, 13 thin omitted)

### Community 0 - "notifications-client.tsx"
Cohesion: 0.04
Nodes (112): reviewPlatformReportAction(), dynamic, metadata, BlockButton(), BlockedNotice(), InviteUserForm(), handleSubmit(), InviteUserFormProps (+104 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.05
Nodes (56): dependencies, @aresocial/shared@workspace:*, expo-constants@~58.0.16, expo-dev-client@~58.0.23, expo-device@~58.0.5, expo-font@~58.0.12, @expo-google-fonts/bricolage-grotesque@^0.4.2, @expo-google-fonts/figtree@^0.4.1 (+48 more)

### Community 2 - "services/settings.ts"
Cohesion: 0.04
Nodes (106): loadStrength(), PasswordStrengthState, StrengthModule, PATCH, deliver(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendPasswordResetEmail() (+98 more)

### Community 3 - "src/auth.ts"
Cohesion: 0.18
Nodes (11): logoutAction(), CommunitiesPage(), dynamic, metadata, AccountRateLimited, githubIPv4Fetch(), handlers, installGithubFetchPatch() (+3 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.09
Nodes (43): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+35 more)

### Community 5 - "sidebar.tsx"
Cohesion: 0.08
Nodes (35): AppLayout(), TabsLayout(), Logo(), LogoMark(), AppShell(), ShellContext, NAV_ITEMS, NavItem (+27 more)

### Community 6 - "theme/theme-provider.tsx"
Cohesion: 0.07
Nodes (31): AuthLayout(), unstable_settings, RootLayout(), RootNavigator(), OnboardingLayout(), unstable_settings, Burst, DOUBLE_TAP_MS (+23 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (77): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1 (+69 more)

### Community 8 - "prisma.ts"
Cohesion: 0.07
Nodes (67): HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment() (+59 more)

### Community 9 - "devDependencies"
Cohesion: 0.06
Nodes (31): devDependencies, dotenv@^17.2.3, eslint@catalog:, prisma@^7.6.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6 (+23 more)

### Community 10 - "markdown.ts"
Cohesion: 0.25
Nodes (7): blocks(), inline(), markdownToDoc(), paragraph(), RichTextBlock, RichTextListItem, RichTextTableRow

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.11
Nodes (23): ButtonProps, ButtonVariant, SIZES, VARIANTS, SOLID_ICON, ICONS, FULL, TextVariant (+15 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.07
Nodes (79): CommunityModerationPage(), dynamic, Params, removalAccess(), requestMediaRelocation(), getModerationContext(), getModeratorScope(), ModerationContext (+71 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "rich-text.tsx"
Cohesion: 0.07
Nodes (42): EditorSpike(), View_, EditorLayout(), EditorToolbar(), LinkSheet(), Separator(), ToolButton(), RichTextEditor() (+34 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "pages-preview.tsx"
Cohesion: 0.14
Nodes (25): COMMUNITIES, NotificationsPreview(), ago(), n(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+17 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.11
Nodes (30): dynamic, EvidencePage(), metadata, BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, accountIds() (+22 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (31): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+23 more)

### Community 23 - "Text"
Cohesion: 0.07
Nodes (85): About(), CommunityHeader(), CommunityScreen(), EventRow(), JoinCallout(), MembershipButton(), SHORT_MONTH, SORTS (+77 more)

### Community 24 - "settings-preview.tsx"
Cohesion: 0.19
Nodes (10): SettingsLayout(), MOCK, EditableRule, RulesSettingsClientProps, RoutedSettingsShell(), SETTINGS_SECTIONS, SettingsSection, SettingsShell() (+2 more)

### Community 26 - "actions/settings.ts"
Cohesion: 0.18
Nodes (17): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+9 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.10
Nodes (31): createPostAction(), BodyRead, Field, PostEditorHandle, PostEditorProps, supportsFieldSizing(), useAutoHeight(), Status (+23 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (34): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+26 more)

### Community 29 - "theme.ts"
Cohesion: 0.07
Nodes (35): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+27 more)

### Community 30 - "storage.ts"
Cohesion: 0.17
Nodes (22): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+14 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.10
Nodes (42): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+34 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.09
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "Button"
Cohesion: 0.09
Nodes (60): InviteCard(), CreateCommunityScreen(), EditProfileScreen(), save(), CommunitiesScreen(), Notifications(), Profile(), CheckEmail() (+52 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.13
Nodes (27): variantKeys(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+19 more)

### Community 35 - "services/reports.ts"
Cohesion: 0.09
Nodes (23): communitySelect, createReport(), isCommunityStaff(), itemWhere(), moderatedCommunity(), NOUN, OPEN, PlatformReport (+15 more)

### Community 36 - "loginHref"
Cohesion: 0.31
Nodes (6): dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 37 - "api-v1.test.ts"
Cohesion: 0.07
Nodes (70): POST, POST, DELETE, PUT, PUT, PUT, GET, POST (+62 more)

### Community 38 - "suggest.ts"
Cohesion: 0.17
Nodes (17): useSuggestions(), go(), submit(), canSuggest(), communityFromPath(), normalizeQuery(), plain(), searchHref() (+9 more)

### Community 39 - "media.tsx"
Cohesion: 0.13
Nodes (21): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+13 more)

### Community 41 - "validations/api.ts"
Cohesion: 0.11
Nodes (22): GET, ApiResult, checkUsername(), LinkPreviewState, RsvpResponse, SaveResponse, UsernameAvailability, VoteResponse (+14 more)

### Community 42 - "validations/media.ts"
Cohesion: 0.11
Nodes (22): apply(), GET, POST, draftMedia(), findLinkPreview(), toLinkPreviewState(), linkPreviewRateLimit, getLinkPreviewState() (+14 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.04
Nodes (93): GET, GET, GET, dynamic, findPost, generateMetadata(), Params, PostPage() (+85 more)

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
Cohesion: 0.19
Nodes (17): DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), MONTH, TIME, WEEKDAY (+9 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.12
Nodes (13): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+5 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "Button"
Cohesion: 0.06
Nodes (86): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), registerAction(), requestPasswordResetAction() (+78 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.20
Nodes (20): COMMUNITY, E2E_PASSWORD, PHOTO_POST, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey, USERS (+12 more)

### Community 54 - "processor.ts"
Cohesion: 0.11
Nodes (26): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, MediaVariants, PUBLIC_DIR (+18 more)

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

### Community 61 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.04
Nodes (96): PostScreen(), SORTS, ComposerMode, Context, PostCard, PostEvent(), showsBodyInCard(), commentKeys (+88 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.14
Nodes (12): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+4 more)

### Community 63 - "comment-thread.tsx"
Cohesion: 0.06
Nodes (46): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+38 more)

### Community 64 - "test-env.ts"
Cohesion: 0.16
Nodes (12): @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, E2E, INTEGRATION, resolveTestEnv(), swapDatabase(), TestTarget (+4 more)

### Community 65 - "ref_react"
Cohesion: 0.08
Nodes (35): SHOWCASE, Logo(), LogoMark(), HiddenPhotos(), State, ACTIONS, DAY, FALLBACK (+27 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.16
Nodes (12): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+4 more)

### Community 67 - "editor-preview.tsx"
Cohesion: 0.09
Nodes (33): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), PostPreview() (+25 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "lucide-react"
Cohesion: 0.14
Nodes (14): Error(), PostNotFound(), CommunityNotFound(), Error(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound() (+6 more)

### Community 70 - "lib/uploads.ts"
Cohesion: 0.13
Nodes (18): expo-image-picker@~58.0.10, addPhotos(), newId(), loadPicker(), pickPhotos(), PickResult, toPicked(), TYPES_BY_EXTENSION (+10 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.11
Nodes (30): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+22 more)

### Community 72 - "comment-item.tsx"
Cohesion: 0.07
Nodes (37): CommentBody(), CommentThreadContext, MetaRow(), useToast(), openProfile(), UserName(), asDeleted(), bumpCommentCount() (+29 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.25
Nodes (7): Media, next-auth, next-auth/jwt, JWT, Session, User, Evidence and retention

### Community 74 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (90): rsvpEventAction(), applyProfileImagesAction(), GlobalModerationPage(), AuthPrompt(), BrandPanel(), AboutColumn(), CommunityComposer(), CommunityEvent (+82 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.09
Nodes (37): POST, POST, POST, readJson(), escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken() (+29 more)

### Community 76 - "with-api.ts"
Cohesion: 0.15
Nodes (16): GET, ApiContext, ApiOptions, AuthMode, firstIssue(), HandlerResult, queryObject(), RouteContext (+8 more)

### Community 77 - "postPath"
Cohesion: 0.14
Nodes (15): createEventAction(), EventActionResult, CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), metadata (+7 more)

### Community 78 - "cn"
Cohesion: 0.05
Nodes (72): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), Section(), SettingsPreview() (+64 more)

### Community 79 - "Mobile sign-in sessions"
Cohesion: 0.08
Nodes (23): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+15 more)

### Community 80 - "[name]/page.tsx"
Cohesion: 0.18
Nodes (12): generateMetadata(), CommunityPage(), dynamic, generateMetadata(), Params, SearchParams, CommunitySettingsPage(), dynamic (+4 more)

### Community 81 - "auth"
Cohesion: 0.12
Nodes (24): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), getNotificationsAction() (+16 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.14
Nodes (14): exports, ./api, ./client, ./comments, ./composer, ./design, ./format, ./password-strength (+6 more)

### Community 84 - "services/media.ts"
Cohesion: 0.08
Nodes (28): dynamic, metadata, PrivacySettingsPage(), env(), envNumber(), evidenceRetentionDays(), formatBytes(), MAX_IN_FLIGHT_UPLOADS (+20 more)

### Community 85 - "link-preview-fetcher.ts"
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

### Community 90 - "createApiClient"
Cohesion: 0.31
Nodes (9): createApiClient(), accessToken(), post(), read(), refresh(), request(), send(), signOutLocally() (+1 more)

### Community 91 - "client.test.ts"
Cohesion: 0.19
Nodes (9): FetchLike, client(), inMinutes(), NOW, refreshTo(), Reply, reply(), server() (+1 more)

### Community 92 - "html.ts"
Cohesion: 0.09
Nodes (30): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+22 more)

### Community 94 - "toActionState"
Cohesion: 0.21
Nodes (15): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+7 more)

### Community 97 - "suggest/route.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 98 - "loadSettings"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 99 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 100 - "(main)/layout.tsx"
Cohesion: 0.27
Nodes (8): updateThemeAction(), MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), ThemePreference

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 103 - "apiOk"
Cohesion: 0.14
Nodes (26): POST, POST, PATCH, POST, POST, GET, POST, POST (+18 more)

### Community 104 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (21): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+13 more)

### Community 106 - "secure-tokens.ts"
Cohesion: 0.29
Nodes (5): expo-secure-store@~58.0.4, OPTIONS, tokens, StoredTokens, expo-secure-store

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.08
Nodes (33): GET, GET, Reference, ApiError, ApiErrorCode, CommunitiesResponse, CommunityEvent, CommunityModerator (+25 more)

### Community 109 - "actions/blocks.ts"
Cohesion: 0.36
Nodes (5): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run()

### Community 110 - "post.ts"
Cohesion: 0.26
Nodes (13): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, CreatePostSchema (+5 more)

### Community 111 - "rate-limit.ts"
Cohesion: 0.10
Nodes (21): apiRateLimit, clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit (+13 more)

### Community 113 - "completeUpload"
Cohesion: 0.40
Nodes (6): POST, GET, completeUpload(), getUploadStatuses(), markFailed(), toStatus()

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "onboarding/route.ts"
Cohesion: 0.67
Nodes (3): POST, signOutMobileSession(), VerificationSentResponse

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "[username]/page.tsx"
Cohesion: 0.47
Nodes (5): dynamic, findUser, generateMetadata(), Params, UserProfilePage()

### Community 124 - "security-headers.ts"
Cohesion: 0.17
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 128 - "evidence-search.tsx"
Cohesion: 0.11
Nodes (31): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+23 more)

### Community 130 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 136 - "link-preview-store.ts"
Cohesion: 0.19
Nodes (13): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), srcSet(), ensureLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect (+5 more)

### Community 137 - "ref_node_crypto"
Cohesion: 0.10
Nodes (15): pool, prisma, dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), Health and alerts (#102) (+7 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1034 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `notifications-client.tsx`, `evidence-search.tsx`, `components/app-shell.tsx`, `web/package.json`, `ok`, `services/evidence.ts`, `settings-preview.tsx`, `actions/settings.ts`, `actions/moderation.ts`, `loginHref`, `suggest.ts`, `services/posts.ts`, `app/layout.tsx`, `comment-thread.tsx`, `ref_react`, `validations/search.ts`, `editor-preview.tsx`, `lucide-react`, `actions/media.ts`, `web/src/components/post/post-card.tsx`, `with-api.ts`, `postPath`, `[name]/page.tsx`, `auth`, `toActionState`, `suggest/route.ts`, `loadSettings`, `(main)/layout.tsx`, `actions/blocks.ts`, `[username]/page.tsx`, `security-headers.ts`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `notifications-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.04105960264900662 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `lucide-react` to `notifications-client.tsx`, `evidence-search.tsx`, `ref_react`, `editor-preview.tsx`, `components/app-shell.tsx`, `web/package.json`, `rich-text-content.tsx`, `web/src/components/post/post-card.tsx`, `cn`, `Button`, `settings-preview.tsx`, `[username]/page.tsx`, `post-editor.tsx`, `comment-thread.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.046992481203007516 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `notifications-client.tsx`, `evidence-search.tsx`, `ref_react`, `editor-preview.tsx`, `components/app-shell.tsx`, `lucide-react`, `web/src/components/post/post-card.tsx`, `cn`, `pages-preview.tsx`, `settings-preview.tsx`, `post-editor.tsx`, `actions/moderation.ts`, `comment-thread.tsx`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `services/settings.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0353590071899931 - nodes in this community are weakly interconnected._