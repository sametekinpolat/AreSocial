# Graph Report - arel_social  (2026-12-14)

## Corpus Check
- 572 files · ~263,881 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3615 nodes · 12728 edges · 115 communities (102 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 116 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `8a9cd89b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- editor-extensions.ts
- services/blocks.ts
- app-shell.tsx
- media-draft-editor.tsx
- validations/media.ts
- web/package.json
- factories.ts
- devDependencies
- schema.ts
- env
- useTheme
- ER: Content & Interactions
- with
- ok
- ER: Communities & Moderation
- Text
- ER: Auth & User Profiles
- services/settings.ts
- scripts
- validations/api.ts
- services/search.ts
- community-page-client.tsx
- Button
- Graphify Skill
- ref_react
- post-editor.tsx
- data-export.ts
- actions/evidence.ts
- media-setup.ts
- GovernanceTab
- safe-fetch.ts
- register.tsx
- governance-tab.tsx
- web/package.json
- search.test.ts
- src/api.ts
- suggest.ts
- services/notifications.ts
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- markdown.ts
- e2e-tests
- catalog
- comments.test.tsx
- dependencies
- dependencies
- error-view.tsx
- compilerOptions
- e2e/fixtures.ts
- validations/media.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- secure-tokens.ts
- security-headers.ts
- web/src/components/post/post-card.tsx
- QuickSearch
- micromark-extension-gfm
- validations/search.ts
- editor-preview.tsx
- scripts
- Button
- media.tsx
- actions/media.ts
- src/api.ts
- next-auth
- app/_layout.tsx
- Mobile sign-in sessions
- theme.ts
- ref_react
- client.test.ts
- services/communities.ts
- toActionState
- shared/eslint.config.mjs
- exports
- services/media.ts
- community-theme.ts
- [...path]/route.ts
- expo
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- URL
- postcss.config.mjs
- { GET, POST }
- RichTextDoc
- markdown.ts
- prisma/seed.ts
- auth
- design-tokens.test.ts
- next.config.ts
- scripts
- Conventions
- rate-limit.ts
- prisma.ts
- Session
- scripts
- mobile/tsconfig.json
- jest
- mobile/AGENTS.md
- security-headers.ts
- env.d.ts
- search/query.ts
- tailwind.config.ts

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

## Communities (115 total, 13 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.07
Nodes (78): dynamic, GlobalModerationPage(), metadata, HomePageClient(), UpcomingEvents(), Comment, CommentsTab(), CommentsTabProps (+70 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (94): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+86 more)

### Community 2 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (16): @tiptap/core@3.34.0, @tiptap/extension-heading@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, SpoilerMark, @tiptap/core (+8 more)

### Community 3 - "services/blocks.ts"
Cohesion: 0.15
Nodes (19): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), dynamic, findUser, generateMetadata(), Params (+11 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.10
Nodes (40): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+32 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.27
Nodes (12): CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), Popover() (+4 more)

### Community 6 - "validations/media.ts"
Cohesion: 0.09
Nodes (46): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+38 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (61): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1 (+53 more)

### Community 8 - "factories.ts"
Cohesion: 0.10
Nodes (49): dataExportKey(), isBlockedBetween(), createComment(), createCommunity(), getPlatformModerationOverview(), reportComment(), reportPost(), findProfileUser() (+41 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.08
Nodes (43): autolinkDoc(), linkify(), visit(), blocksText(), blockText(), fromPlainText(), inlineText(), children() (+35 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.07
Nodes (35): LEVELS, TEXT_TONE, SIZES, ButtonProps, ButtonVariant, SIZES, VARIANTS, SOLID_ICON (+27 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.07
Nodes (78): deleteCommunityAction(), getRemovedPostMediaAction(), ModerationResult, NOT_SIGNED_IN, getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), HiddenPhotos() (+70 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.09
Nodes (54): About(), CommunityHeader(), CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, Stat(), TIME (+46 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "services/settings.ts"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "validations/api.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.10
Nodes (38): searchRateLimit, searchSuggestRateLimit, communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll() (+30 more)

### Community 23 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (41): CommentThread(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClientProps, CommunityPost, ComposerHandle (+33 more)

### Community 24 - "Button"
Cohesion: 0.11
Nodes (23): ConfirmEmailPage(), metadata, Error(), metadata, StatusCard(), VerifyPage(), Error(), BlockButton() (+15 more)

### Community 26 - "ref_react"
Cohesion: 0.08
Nodes (48): useDemoVideoUrl(), EvidencePreview(), ago(), record(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview() (+40 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.13
Nodes (24): apply(), draftMedia(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit() (+16 more)

### Community 28 - "data-export.ts"
Cohesion: 0.12
Nodes (10): EXPORT_FILES, ExportFileName, exportReadme(), MEDIA_FOLDER, CentralEntry, deflate, dosDateTime(), ZipTooLargeError (+2 more)

### Community 29 - "actions/evidence.ts"
Cohesion: 0.10
Nodes (25): react-native-enriched-html@^1.3.0, EditorSpike(), View_, EditorLayout(), EditorToolbar(), LinkSheet(), Separator(), ToolButton() (+17 more)

### Community 30 - "media-setup.ts"
Cohesion: 0.29
Nodes (4): @aws-sdk/client-s3@^3.1188.0, { config, s3 }, origins, @aws-sdk/client-s3

### Community 31 - "GovernanceTab"
Cohesion: 0.11
Nodes (34): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteRuleAction(), dismissReportAction(), muteUserAction(), pinPostAction() (+26 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.06
Nodes (41): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+33 more)

### Community 33 - "register.tsx"
Cohesion: 0.12
Nodes (49): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+41 more)

### Community 34 - "governance-tab.tsx"
Cohesion: 0.18
Nodes (12): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+4 more)

### Community 35 - "web/package.json"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 36 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 37 - "src/api.ts"
Cohesion: 0.09
Nodes (49): POST, POST, DELETE, PATCH, PUT, PUT, GET, POST (+41 more)

### Community 38 - "suggest.ts"
Cohesion: 0.14
Nodes (23): Fetched, GROUPS, QuickSearchProps, Suggestions, useSuggestions(), go(), submit(), canSuggest() (+15 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.10
Nodes (29): getNotificationsAction(), markAllReadAction(), markReadAction(), MainLayout(), dynamic, generateMetadata(), NotificationsPage(), dynamic (+21 more)

### Community 41 - "with-api.ts"
Cohesion: 0.07
Nodes (66): POST, POST, GET, GET, GET, GET, POST, GET (+58 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.10
Nodes (26): LinkPopover(), apply(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+18 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.06
Nodes (51): createPostAction(), CreatePostState, PostActionResult, updatePostAction(), votePostAction(), RestrictedAccess, WEAKER, publicMediaUrl() (+43 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "markdown.ts"
Cohesion: 0.29
Nodes (6): blocks(), inline(), markdownToDoc(), paragraph(), RichTextListItem, RichTextTableRow

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "comments.test.tsx"
Cohesion: 0.06
Nodes (42): ToastProvider(), commentKeys, communityKeys, findLoadedPost(), flattenPages(), nextCursor(), postKeys, useCommunityPosts() (+34 more)

### Community 49 - "dependencies"
Cohesion: 0.06
Nodes (42): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+34 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "error-view.tsx"
Cohesion: 0.06
Nodes (78): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction() (+70 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (31): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+23 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.07
Nodes (35): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer() (+27 more)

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

### Community 61 - "secure-tokens.ts"
Cohesion: 0.28
Nodes (6): expo-secure-store@~58.0.4, OPTIONS, secureTokens, tokens, StoredTokens, expo-secure-store

### Community 62 - "security-headers.ts"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (77): UserMenu(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread(), MembershipActions() (+69 more)

### Community 64 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.14
Nodes (12): GET(), PRIVATE, STATUS, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema (+4 more)

### Community 67 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (42): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+34 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "Button"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "media.tsx"
Cohesion: 0.10
Nodes (33): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+25 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.09
Nodes (31): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+23 more)

### Community 72 - "src/api.ts"
Cohesion: 0.08
Nodes (31): POST, GET, POST, Reference, CommunityEvent, CommunityModerator, CommunityResponse, CommunityRule (+23 more)

### Community 73 - "next-auth"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "app/_layout.tsx"
Cohesion: 0.25
Nodes (9): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+1 more)

### Community 75 - "Mobile sign-in sessions"
Cohesion: 0.07
Nodes (46): POST, POST, POST, readJson(), escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken() (+38 more)

### Community 76 - "theme.ts"
Cohesion: 0.12
Nodes (19): css, dark, light, NOT_SHARED, primitives, baseCache, baseColors(), LAYOUT (+11 more)

### Community 78 - "ref_react"
Cohesion: 0.05
Nodes (55): SettingsLayout(), MOCK, SettingsPreview(), SHOWCASE, components, previewComponents, ACTIONS, DAY (+47 more)

### Community 79 - "client.test.ts"
Cohesion: 0.07
Nodes (32): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+24 more)

### Community 80 - "services/communities.ts"
Cohesion: 0.04
Nodes (56): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+48 more)

### Community 81 - "toActionState"
Cohesion: 0.08
Nodes (45): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+37 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.03
Nodes (125): applyProfileImagesAction(), dynamic, GET(), PRIVATE, dynamic, GET(), sameToken(), dynamic (+117 more)

### Community 85 - "community-theme.ts"
Cohesion: 0.11
Nodes (23): DismissButton(), FeedHeader(), Home(), AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings (+15 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (24): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, typedRoutes (+16 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 98 - "RichTextDoc"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 99 - "markdown.ts"
Cohesion: 0.11
Nodes (29): CommentBody(), CommentThreadContext, MenuItem(), tapFeedback(), VoteButton(), VoteControl(), press(), useToast() (+21 more)

### Community 101 - "prisma/seed.ts"
Cohesion: 0.35
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 103 - "auth"
Cohesion: 0.07
Nodes (49): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), createEventAction() (+41 more)

### Community 105 - "design-tokens.test.ts"
Cohesion: 0.13
Nodes (22): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+14 more)

### Community 106 - "next.config.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Conventions"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 111 - "rate-limit.ts"
Cohesion: 0.12
Nodes (18): apiRateLimit, clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit (+10 more)

### Community 113 - "prisma.ts"
Cohesion: 0.05
Nodes (80): deliver(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), adapter, globalForPrisma, pool (+72 more)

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
Cohesion: 0.15
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 127 - "search/query.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 133 - "tailwind.config.ts"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 964 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `error-view.tsx` to `Chip`, `services/blocks.ts`, `app-shell.tsx`, `validations/media.ts`, `web/package.json`, `ok`, `community-page-client.tsx`, `Button`, `governance-tab.tsx`, `search.test.ts`, `suggest.ts`, `services/notifications.ts`, `with-api.ts`, `services/posts.ts`, `security-headers.ts`, `web/src/components/post/post-card.tsx`, `validations/search.ts`, `editor-preview.tsx`, `Button`, `actions/media.ts`, `ref_react`, `services/communities.ts`, `toActionState`, `[...missing]/page.tsx`, `RichTextDoc`, `auth`, `security-headers.ts`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.06565656565656566 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `error-view.tsx` to `Chip`, `governance-tab.tsx`, `services/blocks.ts`, `editor-preview.tsx`, `Button`, `app-shell.tsx`, `web/package.json`, `media-draft-editor.tsx`, `design-tokens.test.ts`, `post-editor.tsx`, `suggest.ts`, `ref_react`, `community-page-client.tsx`, `Button`, `ref_react`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0299009900990099 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `governance-tab.tsx`, `editor-preview.tsx`, `app-shell.tsx`, `Button`, `media-draft-editor.tsx`, `services/notifications.ts`, `suggest.ts`, `post-editor.tsx`, `ref_react`, `error-view.tsx`, `community-page-client.tsx`, `ref_react`, `GovernanceTab`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `editor-extensions.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._