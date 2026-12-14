# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 601 files · ~279,433 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3813 nodes · 13583 edges · 149 communities (130 shown, 19 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 133 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7450a01f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- dependencies
- editor-extensions.ts
- actions/blocks.ts
- post.ts
- password-strength.ts
- validations/media.ts
- dependencies
- integration/media.test.ts
- devDependencies
- schema.ts
- env
- react-native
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
- [name].tsx
- next
- graphify skill (/graphify trigger)
- profile-settings.tsx
- post-draft.ts
- collect.ts
- theme/theme-provider.tsx
- storage.ts
- services/moderation.ts
- safe-fetch.ts
- Button
- services/settings.ts
- categories.ts
- src/auth.ts
- api-v1.test.ts
- quick-search.tsx
- postPath
- src/api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- link-metadata.ts
- e2e-tests
- catalog
- src/posts.ts
- html.ts
- dependencies
- ref_react
- compilerOptions
- e2e/fixtures.ts
- processor.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- client/index.ts
- app/layout.tsx
- web/src/components/post/post-card.tsx
- useTheme
- comment-thread.tsx
- loginHref
- sample-content.ts
- scripts
- not-found-view.tsx
- useTheme
- actions/media.ts
- [id].tsx
- next-auth.d.ts
- next
- services/mobile-auth.ts
- theme.ts
- mobile/package.json
- cn
- client.test.ts
- [name]/page.tsx
- services/notifications.ts
- shared/eslint.config.mjs
- exports
- services/media.ts
- [name].tsx
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- html.ts
- URL
- auth
- postcss.config.mjs
- { GET, POST }
- api-posts.test.ts
- services/blocks.ts
- with-api.ts
- password-strength.ts
- search/query.ts
- validations/auth.ts
- apiOk
- link-metadata.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- api-comments.test.ts
- processor.ts
- post.ts
- account.ts
- link-preview-fetcher.ts
- prisma/seed.ts
- Session
- scripts
- validations/api.ts
- mobile/tsconfig.json
- data-export.ts
- jest
- @aws-sdk/client-s3
- mobile/AGENTS.md
- api-profiles.test.ts
- mobile/package.json
- security-headers.ts
- env.d.ts
- post-list.tsx
- color.ts
- create-event-form.tsx
- api-auth-onboarding.test.ts
- devDependencies
- enriched-html.tsx
- api-communities.test.ts
- categories.ts
- link-preview-store.ts
- Media uploads (#31, #100)
- metro.config.js
- [slug]/page.tsx
- enriched-html.tsx
- eslint.config.js
- secure-tokens.test.ts
- expo-font@~58.0.12
- expo-splash-screen
- expo-video
- react@19.3.0
- react-native-screens@~4.31.0
- @aws-sdk/s3-request-presigner

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 104 edges
4. `fail()` - 100 edges
5. `lucide-react` - 88 edges
6. `auth` - 86 edges
7. `guard()` - 75 edges
8. `next` - 74 edges
9. `useTheme()` - 72 edges
10. `Text()` - 70 edges

## Surprising Connections (you probably didn't know these)
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Requests and responses` --references--> `withApi()`  [INFERRED]
  docs/api/README.md → apps/web/src/lib/api/with-api.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/services/posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (149 total, 19 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (98): reviewPlatformReportAction(), requestDataExportAction(), dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps (+90 more)

### Community 1 - "dependencies"
Cohesion: 0.07
Nodes (27): dependencies, @aresocial/shared@workspace:*, expo-constants@~58.0.16, expo-dev-client@~58.0.23, @expo-google-fonts/figtree@^0.4.1, expo-image@~58.0.19, expo-router@~58.1.0, expo-system-ui@~58.0.7 (+19 more)

### Community 2 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (16): @tiptap/core@3.34.0, @tiptap/extension-heading@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, SpoilerMark, @tiptap/core (+8 more)

### Community 3 - "actions/blocks.ts"
Cohesion: 0.36
Nodes (5): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run()

### Community 4 - "post.ts"
Cohesion: 0.08
Nodes (49): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+41 more)

### Community 5 - "password-strength.ts"
Cohesion: 0.17
Nodes (18): apply(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+10 more)

### Community 6 - "validations/media.ts"
Cohesion: 0.10
Nodes (21): pick(), BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, ApplyProfileImagesSchema, checkMediaFile(), CreateUploadInput (+13 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (44): dependencies, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, jose@^6.3.1, lucide-react@^1.7.0 (+36 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.09
Nodes (56): adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), getModerationPanel(), reportComment() (+48 more)

### Community 9 - "devDependencies"
Cohesion: 0.08
Nodes (34): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+26 more)

### Community 10 - "schema.ts"
Cohesion: 0.12
Nodes (17): blocks(), inline(), markdownToDoc(), paragraph(), MARK_TYPES, Obj, RichTextBlock, RichTextBlockquote (+9 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.12
Nodes (23): ButtonProps, ButtonVariant, SIZES, VARIANTS, SOLID_ICON, ICONS, FULL, RelativeTime() (+15 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "ok"
Cohesion: 0.07
Nodes (78): SIGNED_OUT, NO_USER, chooseUsername(), blockUser(), unblockUser(), CommentRow, deleteComment(), editComment() (+70 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.07
Nodes (50): EditorSpike(), View_, CommentBody(), CommentItem, MenuItem(), EditorLayout(), EditorToolbar(), LinkSheet() (+42 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "services/evidence.ts"
Cohesion: 0.07
Nodes (53): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+45 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (31): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+23 more)

### Community 23 - "[name].tsx"
Cohesion: 0.06
Nodes (44): About(), CommunityHeader(), CommunityScreen(), EventRow(), InviteCard(), JoinCallout(), MembershipButton(), SHORT_MONTH (+36 more)

### Community 24 - "next"
Cohesion: 0.13
Nodes (14): Error(), Error(), BlockButton(), BlockedNotice(), EditableRule, RulesEditor(), RulesSettingsClient(), RulesSettingsClientProps (+6 more)

### Community 26 - "profile-settings.tsx"
Cohesion: 0.11
Nodes (25): updateProfileAction(), SettingsLayout(), MOCK, SettingsPreview(), AboutColumn(), CommunityRule, CommunityRulesCard(), PreferencesSettings() (+17 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.18
Nodes (14): draftToFormData(), editToFormData(), MediaDraft, mediaPayload(), PostDraft, postMediaToDraft(), readyPhotos(), content (+6 more)

### Community 28 - "collect.ts"
Cohesion: 0.09
Nodes (18): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+10 more)

### Community 29 - "theme/theme-provider.tsx"
Cohesion: 0.10
Nodes (35): Kit(), Styleguide(), TONES, VARIANTS, Avatar(), SIZES, Card(), SectionCard() (+27 more)

### Community 30 - "storage.ts"
Cohesion: 0.18
Nodes (20): { config, s3 }, origins, bucketName(), clients(), deleteObjects(), globalForMedia, headUpload(), isNotFoundStatus() (+12 more)

### Community 31 - "services/moderation.ts"
Cohesion: 0.06
Nodes (80): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+72 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "Button"
Cohesion: 0.12
Nodes (46): CreateCommunityScreen(), CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register() (+38 more)

### Community 34 - "services/settings.ts"
Cohesion: 0.13
Nodes (27): variantKeys(), DataExportJob, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+19 more)

### Community 35 - "categories.ts"
Cohesion: 0.14
Nodes (24): reportRateLimit, communitySelect, createReport(), getPlatformReports(), getReportOptions(), isCommunityStaff(), itemWhere(), moderatedCommunity() (+16 more)

### Community 36 - "src/auth.ts"
Cohesion: 0.11
Nodes (18): logoutAction(), dynamic, GET(), PRIVATE, dynamic, findUser, generateMetadata(), Params (+10 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.18
Nodes (16): POST, setup(), setup(), Call, errorCode(), freshIp(), json(), makeAppUser() (+8 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.15
Nodes (23): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+15 more)

### Community 39 - "postPath"
Cohesion: 0.13
Nodes (21): sendEmailChangeEmail(), asTheme(), emailChangeIdentifier(), getAccountSettings(), getThemePreference(), parseEmailChangeIdentifier(), lastEmailToken(), makePasswordUser() (+13 more)

### Community 41 - "src/api.ts"
Cohesion: 0.09
Nodes (32): GET, POST, GET, POST, GET, POST, DELETE, create() (+24 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.12
Nodes (22): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+14 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.07
Nodes (52): HEALTH_LIMITS, MediaHealth, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), Cursor (+44 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-metadata.ts"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "src/posts.ts"
Cohesion: 0.09
Nodes (42): DAY, DURATIONS, ScheduleEventScreen(), FormScreen(), useToast(), asDeleted(), bumpCommentCount(), patchComment() (+34 more)

### Community 49 - "html.ts"
Cohesion: 0.11
Nodes (17): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+9 more)

### Community 50 - "dependencies"
Cohesion: 0.12
Nodes (22): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, micromark-extension-gfm@^3.0.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0 (+14 more)

### Community 51 - "ref_react"
Cohesion: 0.07
Nodes (78): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), FormResult, loginAction(), loginWithGithub(), registerAction(), requestPasswordResetAction() (+70 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.12
Nodes (30): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+22 more)

### Community 54 - "processor.ts"
Cohesion: 0.10
Nodes (33): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, publicMediaUrl(), displayUrl() (+25 more)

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

### Community 61 - "client/index.ts"
Cohesion: 0.05
Nodes (52): CommunitiesScreen(), RootLayout(), RootNavigator(), CommunityCard, ToastProvider(), directoryKey, setCachedMembership(), useCommunities() (+44 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.15
Nodes (9): next-themes@^0.4.6, body, code, display, metadata, viewport, SessionProvider(), ThemeProvider() (+1 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.05
Nodes (72): rsvpEventAction(), UserMenu(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost (+64 more)

### Community 64 - "useTheme"
Cohesion: 0.08
Nodes (32): AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, CommentBar(), send(), failed() (+24 more)

### Community 65 - "comment-thread.tsx"
Cohesion: 0.05
Nodes (37): saveCommentAction(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+29 more)

### Community 66 - "loginHref"
Cohesion: 0.15
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, parseSearchParams(), queryField, SEARCH_SORTS, SEARCH_TYPES (+5 more)

### Community 67 - "sample-content.ts"
Cohesion: 0.12
Nodes (23): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+15 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "useTheme"
Cohesion: 0.15
Nodes (19): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+11 more)

### Community 71 - "actions/media.ts"
Cohesion: 0.13
Nodes (24): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+16 more)

### Community 72 - "[id].tsx"
Cohesion: 0.08
Nodes (28): PostScreen(), PostWithComments(), SORTS, CommentThreadContext, EmptyState(), Skeleton(), commentKeys, useComments() (+20 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "next"
Cohesion: 0.06
Nodes (33): ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata, OnboardingPage() (+25 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.07
Nodes (47): escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError, newRefreshToken(), newSession() (+39 more)

### Community 76 - "theme.ts"
Cohesion: 0.18
Nodes (14): baseCache, baseColors(), LAYOUT, resolve(), TintRole, BaseRole, ColorScheme, FONTS (+6 more)

### Community 77 - "mobile/package.json"
Cohesion: 0.20
Nodes (13): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), voteCommentAction(), metadata, Params (+5 more)

### Community 78 - "cn"
Cohesion: 0.05
Nodes (82): RootLayout(), BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), COMMUNITIES (+74 more)

### Community 79 - "client.test.ts"
Cohesion: 0.05
Nodes (41): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Adding an endpoint, Authentication (+33 more)

### Community 80 - "[name]/page.tsx"
Cohesion: 0.17
Nodes (14): generateMetadata(), CommunityPage(), dynamic, generateMetadata(), Params, SearchParams, CommunitySettingsPage(), dynamic (+6 more)

### Community 81 - "services/notifications.ts"
Cohesion: 0.14
Nodes (23): getNotificationsAction(), markAllReadAction(), markReadAction(), updateThemeAction(), MainLayout(), dynamic, generateMetadata(), NotificationsPage() (+15 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.20
Nodes (6): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, typescript-eslint@^8, eslint-config-next, typescript-eslint

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.09
Nodes (28): dynamic, GET(), sameToken(), env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), isMediaConfigured() (+20 more)

### Community 85 - "[name].tsx"
Cohesion: 0.13
Nodes (20): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+12 more)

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
Cohesion: 0.12
Nodes (25): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), editorHtmlToBlocks(), endContainer(), endLine() (+17 more)

### Community 94 - "auth"
Cohesion: 0.15
Nodes (25): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+17 more)

### Community 97 - "api-posts.test.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 98 - "services/blocks.ts"
Cohesion: 0.14
Nodes (17): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+9 more)

### Community 99 - "with-api.ts"
Cohesion: 0.12
Nodes (21): POST, POST, POST, API_STATUS, NO_STORE, readJson(), respond(), ApiContext (+13 more)

### Community 100 - "password-strength.ts"
Cohesion: 0.25
Nodes (5): css, dark, light, NOT_SHARED, primitives

### Community 101 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "validations/auth.ts"
Cohesion: 0.29
Nodes (3): appRoot, nextConfig, workspaceRoot

### Community 103 - "apiOk"
Cohesion: 0.19
Nodes (23): POST, POST, POST, GET, POST, GET, POST, GET (+15 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.14
Nodes (20): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), Spoiler() (+12 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "api-comments.test.ts"
Cohesion: 0.14
Nodes (22): DELETE, PATCH, PUT, PUT, GET, POST, blocksOf(), commentSelect() (+14 more)

### Community 109 - "processor.ts"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 110 - "post.ts"
Cohesion: 0.13
Nodes (19): autolinkDoc(), linkify(), visit(), blocksText(), blockText(), fromPlainText(), inlineText(), isSafeHref() (+11 more)

### Community 111 - "account.ts"
Cohesion: 0.05
Nodes (76): deliver(), sendPasswordResetEmail(), sendVerificationEmail(), checkRateLimit(), clearRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage() (+68 more)

### Community 112 - "link-preview-fetcher.ts"
Cohesion: 0.50
Nodes (4): dynamic, HomePage(), metadata, getUserCommunities()

### Community 113 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "validations/api.ts"
Cohesion: 0.17
Nodes (12): GET, getCommunityId(), API_LIMITS, COMMUNITY_POST_SORTS, CommunityPostsQuerySchema, cursor, EventParamsSchema, InviteBodySchema (+4 more)

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "data-export.ts"
Cohesion: 0.14
Nodes (20): DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), sendDataExportReadyEmail(), enqueueDataExport(), buildDataExport(), checkTime() (+12 more)

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "@aws-sdk/client-s3"
Cohesion: 0.20
Nodes (6): @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aresocial/shared, @auth/prisma-adapter, @aws-sdk/client-s3

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "api-profiles.test.ts"
Cohesion: 0.17
Nodes (19): PATCH, GET, GET, GET, edit(), list(), remove(), ctx() (+11 more)

### Community 123 - "mobile/package.json"
Cohesion: 0.10
Nodes (20): expo-device@~58.0.5, @expo-google-fonts/bricolage-grotesque@^0.4.2, @expo-google-fonts/geist-mono@^0.4.3, expo-haptics@~58.0.8, expo-linking@~58.0.17, expo-status-bar@~58.0.6, react-native-worklets@0.13.0, @shopify/flash-list@~2.3.3 (+12 more)

### Community 124 - "security-headers.ts"
Cohesion: 0.26
Nodes (8): contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS, origin(), securityHeaders(), storageOrigins()

### Community 126 - "post-list.tsx"
Cohesion: 0.18
Nodes (17): CommunitiesButton(), DismissButton(), FeedHeader(), Home(), ListFooter(), LoadingCards(), PostList(), Sheet() (+9 more)

### Community 127 - "color.ts"
Cohesion: 0.30
Nodes (11): byte(), clamp01(), hexToOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex(), parseOklch() (+3 more)

### Community 128 - "create-event-form.tsx"
Cohesion: 0.18
Nodes (14): createEventAction(), EventActionResult, EvidencePreview(), ago(), record(), ModPreview(), u(), addHours() (+6 more)

### Community 129 - "api-auth-onboarding.test.ts"
Cohesion: 0.18
Nodes (13): POST, POST, GET, GET, POST, signOutMobileSession(), LONG, register() (+5 more)

### Community 130 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 133 - "enriched-html.tsx"
Cohesion: 0.22
Nodes (7): colors, roles, TINT_ROLES, WEB_NAME, BRAND, ColorRole, RADII

### Community 134 - "api-communities.test.ts"
Cohesion: 0.20
Nodes (16): PUT, GET, POST, PUT, create(), eventBody(), invite(), list() (+8 more)

### Community 135 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 136 - "link-preview-store.ts"
Cohesion: 0.22
Nodes (12): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, queueFetch(), Row, toLinkPreviewState(), linkPreviewRateLimit (+4 more)

### Community 137 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout, LinkPreview

### Community 138 - "metro.config.js"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 139 - "[slug]/page.tsx"
Cohesion: 0.39
Nodes (7): dynamic, findPost, generateMetadata(), Params, PostPage(), getCommunitySummary(), getViewerHandle()

### Community 140 - "enriched-html.tsx"
Cohesion: 0.33
Nodes (4): react-native-keyboard-controller@1.22.7, EnrichedTextInput, METHODS, react-native-keyboard-controller

### Community 141 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

### Community 142 - "secure-tokens.test.ts"
Cohesion: 0.50
Nodes (3): expo-secure-store@~58.0.4, tokens, expo-secure-store

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 997 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `create-event-form.tsx`, `Chip`, `actions/blocks.ts`, `post.ts`, `dependencies`, `devDependencies`, `[slug]/page.tsx`, `ok`, `services/evidence.ts`, `next`, `profile-settings.tsx`, `services/moderation.ts`, `categories.ts`, `src/auth.ts`, `quick-search.tsx`, `ref_react`, `app/layout.tsx`, `web/src/components/post/post-card.tsx`, `comment-thread.tsx`, `loginHref`, `sample-content.ts`, `not-found-view.tsx`, `actions/media.ts`, `mobile/package.json`, `cn`, `[name]/page.tsx`, `services/notifications.ts`, `[...missing]/page.tsx`, `auth`, `api-posts.test.ts`, `services/blocks.ts`, `validations/auth.ts`, `link-preview-fetcher.ts`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.046744156980377455 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `ref_react` to `Chip`, `comment-thread.tsx`, `create-event-form.tsx`, `src/auth.ts`, `not-found-view.tsx`, `post.ts`, `dependencies`, `password-strength.ts`, `devDependencies`, `next`, `post-editor.tsx`, `rich-text-content.tsx`, `cn`, `services/evidence.ts`, `next`, `profile-settings.tsx`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `post.ts` to `Chip`, `comment-thread.tsx`, `create-event-form.tsx`, `not-found-view.tsx`, `password-strength.ts`, `next`, `post-editor.tsx`, `cn`, `services/notifications.ts`, `ref_react`, `services/evidence.ts`, `next`, `profile-settings.tsx`, `services/moderation.ts`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `editor-extensions.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._