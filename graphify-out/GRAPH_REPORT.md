# Graph Report - 108-saved-posts  (2026-12-15)

## Corpus Check
- 630 files · ~287,617 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .toml 1, .prisma 1)

## Summary
- 3887 nodes · 14384 edges · 124 communities (109 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 139 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `61b0ce70`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- sidebar.tsx
- media.tsx
- components/app-shell.tsx
- services/saved.ts
- editor.test.tsx
- dependencies
- prisma.ts
- web/package.json
- markdown.ts
- env
- ui/index.ts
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
- useTheme
- editor-extensions.ts
- graphify skill (/graphify trigger)
- app/layout.tsx
- cn
- unit/data-export.test.ts
- theme.ts
- search.test.ts
- GovernanceTab
- link-previews.test.ts
- Text
- media-worker.ts
- client.test.ts
- collect.ts
- api-communities.test.ts
- suggest.ts
- validations/auth.ts
- sanitizeRichText
- Mobile sign-in sessions
- services/comments.ts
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
- session.tsx
- web/src/components/ui/toast.tsx
- community-page-client.tsx
- Conventions
- ref_react
- validations/search.ts
- sample-content.ts
- scripts
- not-found-view.tsx
- theme/theme-provider.tsx
- validations/media.ts
- mobile/src/components/post/post-card.tsx
- next-auth.d.ts
- services/mobile-auth.ts
- secure-tokens.ts
- AreSocial mobile
- styleguide-client.tsx
- createApiClient
- auth
- @auth/prisma-adapter
- eslint.config.js
- exports
- storage.ts
- link-preview-fetcher.ts
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- html.ts
- URL
- services/result.ts
- postcss.config.mjs
- { GET, POST }
- micromark-extension-gfm
- services/posts.ts
- search/query.ts
- with-api.ts
- ioredis
- rich-text-content.tsx
- scripts
- src/api.ts
- post.ts
- services/settings.ts
- prisma/seed.ts
- Session
- scripts
- membership/route.ts
- mobile/tsconfig.json
- data-export.ts
- jest
- mobile/AGENTS.md
- users.ts
- env.d.ts
- evidence-search.tsx
- api-v1.test.ts
- categories.ts
- services/media.ts
- apiOk

## God Nodes (most connected - your core abstractions)
1. `cn()` - 176 edges
2. `Button()` - 152 edges
3. `Text()` - 108 edges
4. `ok()` - 108 edges
5. `fail()` - 105 edges
6. `auth` - 93 edges
7. `lucide-react` - 89 edges
8. `useTheme()` - 82 edges
9. `guard()` - 77 edges
10. `next` - 76 edges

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

## Communities (124 total, 15 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.04
Nodes (135): pinPostAction(), removeCommentAction(), revokeRestrictionAction(), markAllReadAction(), reviewPlatformReportAction(), requestDataExportAction(), dynamic, GlobalModerationPage() (+127 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (90): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+82 more)

### Community 2 - "sidebar.tsx"
Cohesion: 0.09
Nodes (32): react-native-svg@15.16.0, AppLayout(), DismissButton(), Home(), TabsLayout(), Notifications(), Profile(), Logo() (+24 more)

### Community 3 - "media.tsx"
Cohesion: 0.16
Nodes (18): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+10 more)

### Community 4 - "components/app-shell.tsx"
Cohesion: 0.09
Nodes (44): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+36 more)

### Community 5 - "services/saved.ts"
Cohesion: 0.18
Nodes (19): getSavedCommentsAction(), getSavedPostsAction(), setCommentSavedAction(), SIGNED_OUT, dynamic, metadata, SavedPage(), Cursor (+11 more)

### Community 6 - "editor.test.tsx"
Cohesion: 0.15
Nodes (12): api(), baseState, fields(), focus(), metrics, Mocked, nativeState(), off (+4 more)

### Community 7 - "dependencies"
Cohesion: 0.04
Nodes (47): dependencies, @aresocial/shared@workspace:*, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1 (+39 more)

### Community 8 - "prisma.ts"
Cohesion: 0.07
Nodes (62): getMediaHealth(), HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, isBlockedBetween() (+54 more)

### Community 9 - "web/package.json"
Cohesion: 0.08
Nodes (34): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+26 more)

### Community 10 - "markdown.ts"
Cohesion: 0.29
Nodes (6): blocks(), inline(), markdownToDoc(), paragraph(), RichTextListItem, RichTextTableRow

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "ui/index.ts"
Cohesion: 0.09
Nodes (35): LEVELS, TEXT_TONE, MONTH, TIME, WEEKDAY, tapFeedback(), VoteButton(), VoteControl() (+27 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.09
Nodes (69): ModerationResult, NOT_SIGNED_IN, removalAccess(), requestMediaRelocation(), restrictMedia(), setCommentSaved(), setMembership(), requestDataExport() (+61 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "rich-text.tsx"
Cohesion: 0.11
Nodes (30): react-native-enriched-html@^1.3.0, EditorSpike(), View_, EditorLayout(), EditorToolbar(), Separator(), ToolButton(), RichTextEditor() (+22 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "pages-preview.tsx"
Cohesion: 0.15
Nodes (26): getRemovedPostMediaAction(), COMMUNITIES, SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading() (+18 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.15
Nodes (26): dynamic, EvidencePage(), metadata, BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, evidenceRetentionDays() (+18 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (37): GET(), communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities() (+29 more)

### Community 23 - "useTheme"
Cohesion: 0.09
Nodes (48): PostScreen(), PostWithComments(), SORTS, SavedComments(), SavedScreen(), Tab, ProfileScreen(), AuthLayout() (+40 more)

### Community 24 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (16): @tiptap/core@3.34.0, @tiptap/extension-heading@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, SpoilerMark, @tiptap/core (+8 more)

### Community 26 - "app/layout.tsx"
Cohesion: 0.15
Nodes (9): next-themes@^0.4.6, body, code, display, metadata, viewport, SessionProvider(), ThemeProvider() (+1 more)

### Community 27 - "cn"
Cohesion: 0.05
Nodes (75): apply(), components, MarkdownContent(), previewComponents, LinkPopover(), apply(), BodyRead, Field (+67 more)

### Community 28 - "unit/data-export.test.ts"
Cohesion: 0.09
Nodes (18): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry (+10 more)

### Community 29 - "theme.ts"
Cohesion: 0.07
Nodes (35): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+27 more)

### Community 30 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 31 - "GovernanceTab"
Cohesion: 0.16
Nodes (27): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), dismissReportAction(), muteUserAction(), refresh() (+19 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "Text"
Cohesion: 0.09
Nodes (67): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+59 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.14
Nodes (25): variantKeys(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+17 more)

### Community 35 - "client.test.ts"
Cohesion: 0.19
Nodes (9): FetchLike, client(), inMinutes(), NOW, refreshTo(), Reply, reply(), server() (+1 more)

### Community 36 - "collect.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 37 - "api-communities.test.ts"
Cohesion: 0.10
Nodes (46): DELETE, PATCH, PUT, PUT, POST, POST, GET, POST (+38 more)

### Community 38 - "suggest.ts"
Cohesion: 0.15
Nodes (23): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+15 more)

### Community 39 - "validations/auth.ts"
Cohesion: 0.06
Nodes (36): loadStrength(), PasswordStrengthState, StrengthModule, message(), parse(), estimatePasswordStrength(), PasswordStrength, SITE_WORDS (+28 more)

### Community 41 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 42 - "Mobile sign-in sessions"
Cohesion: 0.22
Nodes (9): deviceName(), Endpoints, Every request, How long sessions last, Keys and rotation, Mobile sign-in sessions, Shared password check, Threat model (+1 more)

### Community 43 - "services/comments.ts"
Cohesion: 0.12
Nodes (29): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), metadata (+21 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "schema.ts"
Cohesion: 0.12
Nodes (17): autolinkDoc(), linkify(), visit(), isRichTextEmpty(), isSafeHref(), MARK_TYPES, Obj, RICH_TEXT_LIMITS (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "schedule-event.tsx"
Cohesion: 0.19
Nodes (17): CreateCommunityScreen(), DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), EventTicket(), useCreateCommunity(), useCreateEvent() (+9 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.12
Nodes (15): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+7 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "Button"
Cohesion: 0.05
Nodes (105): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), logoutAction(), registerAction() (+97 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.06
Nodes (50): appRoot, nextConfig, workspaceRoot, vite@^8.4.2, { databaseUrl, redisUrl }, contentSecurityPolicy(), Env, Header (+42 more)

### Community 54 - "processor.ts"
Cohesion: 0.15
Nodes (19): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime() (+11 more)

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

### Community 61 - "session.tsx"
Cohesion: 0.06
Nodes (62): PostCard, showsBodyInCard(), directoryKey, setCachedMembership(), RsvpState, setCachedRsvp(), myCommunitiesKey, SIDEBAR_COMMUNITIES (+54 more)

### Community 62 - "web/src/components/ui/toast.tsx"
Cohesion: 0.05
Nodes (49): addRuleAction(), refreshRules(), reorderRulesAction(), deleteRuleAction(), RootLayout(), ModPreview(), u(), BlockButton() (+41 more)

### Community 63 - "community-page-client.tsx"
Cohesion: 0.04
Nodes (96): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), UserMenu(), AuthPrompt(), BrandPanel(), SHOWCASE, Logo() (+88 more)

### Community 64 - "Conventions"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 65 - "ref_react"
Cohesion: 0.06
Nodes (44): updateProfileAction(), SettingsLayout(), dynamic, metadata, PreferencesSettingsPage(), dynamic, metadata, ProfileSettingsPage() (+36 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.17
Nodes (10): PRIVATE, STATUS, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParamsSchema, SearchSort, SearchType (+2 more)

### Community 67 - "sample-content.ts"
Cohesion: 0.12
Nodes (22): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+14 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "theme/theme-provider.tsx"
Cohesion: 0.10
Nodes (30): CommunitiesScreen(), CommunityCard, useCommunities(), DirectoryView, SORTERS, toCommunityName(), visibleCommunities(), CommunityTheme() (+22 more)

### Community 71 - "validations/media.ts"
Cohesion: 0.06
Nodes (49): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+41 more)

### Community 72 - "mobile/src/components/post/post-card.tsx"
Cohesion: 0.06
Nodes (49): CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext, MenuItem(), ActionBar() (+41 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.09
Nodes (42): POST, POST, POST, readJson(), escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken() (+34 more)

### Community 76 - "secure-tokens.ts"
Cohesion: 0.29
Nodes (5): expo-secure-store@~58.0.4, OPTIONS, tokens, StoredTokens, expo-secure-store

### Community 77 - "AreSocial mobile"
Cohesion: 0.29
Nodes (5): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far

### Community 78 - "styleguide-client.tsx"
Cohesion: 0.07
Nodes (46): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview() (+38 more)

### Community 79 - "createApiClient"
Cohesion: 0.31
Nodes (9): createApiClient(), accessToken(), post(), read(), refresh(), request(), send(), signOutLocally() (+1 more)

### Community 80 - "auth"
Cohesion: 0.04
Nodes (76): CommunityActionResult, createCommunityAction(), respondToInviteAction(), sendInviteAction(), getNotificationsAction(), markReadAction(), createPostAction(), CreatePostState (+68 more)

### Community 81 - "@auth/prisma-adapter"
Cohesion: 0.20
Nodes (6): @auth/prisma-adapter@^2.11.1, @prisma/client@^7.6.0, zod@catalog:, zod, @auth/prisma-adapter, @prisma/client

### Community 82 - "eslint.config.js"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "storage.ts"
Cohesion: 0.15
Nodes (24): { config, s3 }, origins, getMediaConfig(), MediaStorageConfig, UPLOAD_URL_TTL_SECONDS, bucketName(), Clients, clients() (+16 more)

### Community 85 - "link-preview-fetcher.ts"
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

### Community 92 - "html.ts"
Cohesion: 0.11
Nodes (26): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), docToEditorHtml(), editorHtmlToBlocks(), endContainer() (+18 more)

### Community 94 - "services/result.ts"
Cohesion: 0.11
Nodes (20): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createEventAction(), EventActionResult, NO_USER, blockUser() (+12 more)

### Community 98 - "services/posts.ts"
Cohesion: 0.13
Nodes (24): dynamic, HomePage(), metadata, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages() (+16 more)

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 103 - "with-api.ts"
Cohesion: 0.07
Nodes (48): PUT, GET, POST, POST, GET, POST, API_STATUS, ApiResult (+40 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (21): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), Spoiler() (+13 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.08
Nodes (36): GET, GET, PUT, SAVED_PAGE_SIZE, vote(), savedComments(), savedPosts(), Reference (+28 more)

### Community 110 - "post.ts"
Cohesion: 0.23
Nodes (13): blocksText(), blockText(), fromPlainText(), inlineText(), RichTextBlock, BodyFields, CommentBodySchema, CreatePostSchema (+5 more)

### Community 111 - "services/settings.ts"
Cohesion: 0.04
Nodes (87): SIGNED_OUT, updateThemeAction(), MainLayout(), unstable_update, ThemePreferenceSync(), deliver(), sendDataExportReadyEmail(), sendEmailChangeEmail() (+79 more)

### Community 113 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "membership/route.ts"
Cohesion: 0.27
Nodes (8): PUT, GET, getCommunityId(), getCommunityPostsPage(), communityPage(), MembershipResponse, CommunityPostsQuerySchema, MembershipBodySchema

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "data-export.ts"
Cohesion: 0.12
Nodes (19): dynamic, GET(), PRIVATE, AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic (+11 more)

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "users.ts"
Cohesion: 0.11
Nodes (32): PATCH, GET, GET, GET, dynamic, findUser, generateMetadata(), Params (+24 more)

### Community 128 - "evidence-search.tsx"
Cohesion: 0.07
Nodes (49): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+41 more)

### Community 129 - "api-v1.test.ts"
Cohesion: 0.15
Nodes (20): POST, POST, GET, GET, checkUsername(), LONG, register(), signUp() (+12 more)

### Community 135 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 136 - "services/media.ts"
Cohesion: 0.05
Nodes (57): dynamic, GET(), sameToken(), RestrictedAccess, WEAKER, env(), envNumber(), isMediaConfigured() (+49 more)

### Community 139 - "apiOk"
Cohesion: 0.10
Nodes (34): POST, POST, GET, GET, POST, GET, POST, GET (+26 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1006 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `evidence-search.tsx`, `components/app-shell.tsx`, `services/saved.ts`, `dependencies`, `web/package.json`, `apiOk`, `ok`, `services/evidence.ts`, `app/layout.tsx`, `cn`, `search.test.ts`, `suggest.ts`, `services/comments.ts`, `e2e/fixtures.ts`, `web/src/components/ui/toast.tsx`, `community-page-client.tsx`, `ref_react`, `validations/search.ts`, `sample-content.ts`, `not-found-view.tsx`, `validations/media.ts`, `styleguide-client.tsx`, `auth`, `[...missing]/page.tsx`, `services/result.ts`, `services/posts.ts`, `services/settings.ts`, `data-export.ts`, `users.ts`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.03616077429762065 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `Chip`, `evidence-search.tsx`, `ref_react`, `components/app-shell.tsx`, `not-found-view.tsx`, `dependencies`, `web/package.json`, `rich-text-content.tsx`, `styleguide-client.tsx`, `users.ts`, `cn`, `web/src/components/ui/toast.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.030263157894736843 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `evidence-search.tsx`, `ref_react`, `components/app-shell.tsx`, `not-found-view.tsx`, `validations/media.ts`, `styleguide-client.tsx`, `auth`, `pages-preview.tsx`, `cn`, `GovernanceTab`, `web/src/components/ui/toast.tsx`, `community-page-client.tsx`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `sidebar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09082125603864734 - nodes in this community are weakly interconnected._