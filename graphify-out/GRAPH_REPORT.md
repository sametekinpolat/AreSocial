# Graph Report - arel_social  (2026-12-14)

## Corpus Check
- 560 files · ~256,992 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3539 nodes · 12471 edges · 144 communities (128 shown, 16 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 111 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `e892e438`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- web/src/components/post/post-card.tsx
- services/result.ts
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
- page-skeletons.tsx
- ER: Communities & Moderation
- Text
- ER: Auth & User Profiles
- services/settings.ts
- scripts
- validations/api.ts
- services/search.ts
- ref_react
- ok
- Graphify Skill
- ref_react
- post-editor.tsx
- data-export.ts
- actions/evidence.ts
- storage.ts
- services/result.ts
- safe-fetch.ts
- register.tsx
- evidence-search.tsx
- web/package.json
- search
- src/api.ts
- suggest.ts
- services/notifications.ts
- api-auth-onboarding.test.ts
- post-editor.tsx
- post.ts
- components.json
- link-preview-fetcher.ts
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
- session.tsx
- security-headers.ts
- community-page-client.tsx
- media-worker.ts
- validations/auth.ts
- validations/search.ts
- editor-preview.tsx
- scripts
- Button
- media.tsx
- link-preview-store.ts
- respond.ts
- next-auth
- app/_layout.tsx
- Mobile sign-in sessions
- theme.ts
- sanitizeRichText
- cn
- client.test.ts
- services/communities.ts
- auth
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
- notifications-client.tsx
- URL
- services/evidence.ts
- postcss.config.mjs
- { GET, POST }
- resolveCommunityColor
- RichTextDoc
- markdown.ts
- db.ts
- prisma/seed.ts
- [slug]/page.tsx
- [slug]/page.tsx
- web/src/components/ui/toast.tsx
- design-tokens.test.ts
- next.config.ts
- scripts
- src/api.ts
- AuthShell
- services/media.ts
- @aws-sdk/client-s3
- new-sign-in-email.test.ts
- prisma.ts
- Session
- scripts
- rate-limit.ts
- mobile/tsconfig.json
- zod@catalog:
- jest
- src/auth.ts
- mobile/AGENTS.md
- actions/auth.ts
- post.ts
- security-headers.ts
- env.d.ts
- loginHref
- search/query.ts
- createApiClient
- with-api.ts
- micromark-extension-gfm
- tailwind.config.ts
- zoomable-image.tsx
- register-form.tsx
- suggest/route.ts
- @expo-google-fonts/figtree
- actions/comments.ts
- Mobile sign-in sessions
- AreSocial mobile
- design.test.ts
- communities/page.tsx
- login.test.ts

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
10. `Chip()` - 65 edges

## Surprising Connections (you probably didn't know these)
- `Pagination (infinite scroll)` --references--> `nextCursor()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/hooks/use-posts.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Reference` --references--> `deviceName()`  [INFERRED]
  docs/api/README.md → apps/mobile/src/providers/session.tsx
- `Flow` --references--> `createUpload()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (144 total, 16 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.05
Nodes (93): reviewPlatformReportAction(), dynamic, GlobalModerationPage(), metadata, EditableRule, Comment, CommentsTab(), CommentsTabProps (+85 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.09
Nodes (22): @aresocial/shared@workspace:*, expo-constants@~58.0.16, @expo-google-fonts/bricolage-grotesque@^0.4.2, expo-linking@~58.0.17, expo-status-bar@~58.0.6, expo-web-browser@~58.1.0, react@19.3.0, react-native-svg@15.16.0 (+14 more)

### Community 2 - "web/src/components/post/post-card.tsx"
Cohesion: 0.06
Nodes (68): UserMenu(), AuthPrompt(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread() (+60 more)

### Community 3 - "services/result.ts"
Cohesion: 0.13
Nodes (51): removalAccess(), requestMediaRelocation(), restrictMedia(), createComment(), setCommentSaved(), leaveCommunity(), respondToInvite(), getDataExportDownloadUrl() (+43 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.08
Nodes (50): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+42 more)

### Community 5 - "media-draft-editor.tsx"
Cohesion: 0.26
Nodes (8): draftMedia(), LinkPopover(), apply(), Popover(), PopoverContent(), PopoverTrigger(), normalizeHref(), PostMediaInputSchema

### Community 6 - "validations/media.ts"
Cohesion: 0.10
Nodes (34): dynamic, EvidencePage(), metadata, BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, evidenceRetentionDays() (+26 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (73): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1 (+65 more)

### Community 8 - "factories.ts"
Cohesion: 0.07
Nodes (59): hasBlocked(), isBlockedBy(), getHomeFeed(), reportComment(), findProfileUser(), getUserProfile(), readZip(), setup() (+51 more)

### Community 9 - "devDependencies"
Cohesion: 0.06
Nodes (31): devDependencies, dotenv@^17.2.3, eslint@catalog:, prisma@^7.6.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6 (+23 more)

### Community 10 - "schema.ts"
Cohesion: 0.08
Nodes (30): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, normalizeLinkUrl(), autolinkDoc(), linkify(), visit() (+22 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "useTheme"
Cohesion: 0.06
Nodes (42): LEVELS, TEXT_TONE, MONTH, TIME, WEEKDAY, tapFeedback(), VoteButton(), press() (+34 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "page-skeletons.tsx"
Cohesion: 0.10
Nodes (43): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+35 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.08
Nodes (53): About(), CommunityHeader(), CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, Stat(), TIME (+45 more)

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
Cohesion: 0.09
Nodes (26): GET, GET, withApi(), getCommunityId(), Adding an endpoint, Authentication, Conventions, Errors (+18 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (28): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+20 more)

### Community 23 - "ref_react"
Cohesion: 0.09
Nodes (33): SettingsLayout(), MOCK, RulesSettingsClient(), RulesSettingsClientProps, AccountSettings(), DevicesCard(), EmailCard(), LinkedAccountsCard() (+25 more)

### Community 24 - "ok"
Cohesion: 0.47
Nodes (5): dynamic, findUser, generateMetadata(), Params, UserProfilePage()

### Community 26 - "ref_react"
Cohesion: 0.07
Nodes (69): reportAction(), ForgotPasswordPage(), metadata, metadata, VerifyEmailPage(), ForgotPasswordForm(), ResendVerification(), BlockButton() (+61 more)

### Community 27 - "post-editor.tsx"
Cohesion: 0.16
Nodes (20): createPostAction(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+12 more)

### Community 28 - "data-export.ts"
Cohesion: 0.07
Nodes (28): dynamic, metadata, PrivacySettingsPage(), DATA_EXPORT_LIMITS, dataExportJobLimits(), dataExportKey(), envNumber(), EXPORT_FILES (+20 more)

### Community 29 - "actions/evidence.ts"
Cohesion: 0.12
Nodes (25): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+17 more)

### Community 30 - "storage.ts"
Cohesion: 0.11
Nodes (30): { config, s3 }, origins, env(), envNumber(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError (+22 more)

### Community 31 - "services/result.ts"
Cohesion: 0.11
Nodes (20): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createEventAction(), EventActionResult, CreatePostState, PostActionResult (+12 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "register.tsx"
Cohesion: 0.14
Nodes (42): CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit(), Register(), submit() (+34 more)

### Community 34 - "evidence-search.tsx"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@catalog:, jest@^30.5.2, jest-expo@^58.0.16, @react-native/jest-preset@^0.88.2, tailwindcss@^3.4.19, @testing-library/react-native@^14.1.1, @types/jest@^30.0.0 (+10 more)

### Community 35 - "web/package.json"
Cohesion: 0.20
Nodes (10): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+2 more)

### Community 36 - "search"
Cohesion: 0.31
Nodes (8): dynamic, generateMetadata(), SearchPage(), SearchParams, offsetFor(), pageCountFor(), search(), parseSearchParams()

### Community 37 - "src/api.ts"
Cohesion: 0.09
Nodes (43): POST, PUT, PUT, GET, DELETE, PUT, getBlockedPostAuthor(), create() (+35 more)

### Community 38 - "suggest.ts"
Cohesion: 0.21
Nodes (13): HighlightSegment, communityFromPath(), normalizeQuery(), plain(), searchHref(), SuggestGroup, SuggestOption, suggestOptions() (+5 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.19
Nodes (11): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), markRead() (+3 more)

### Community 41 - "api-auth-onboarding.test.ts"
Cohesion: 0.13
Nodes (25): POST, POST, POST, GET, POST, POST, GET, POST (+17 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.08
Nodes (34): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+26 more)

### Community 43 - "post.ts"
Cohesion: 0.05
Nodes (67): metadata, Params, PostRedirectPage(), RestrictedAccess, WEAKER, attachPostImages(), checkPostImages(), MediaAttachError (+59 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.13
Nodes (20): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+12 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "comments.test.tsx"
Cohesion: 0.09
Nodes (29): commentKeys, nextCursor(), postKeys, useFeed(), chain, post, renderPost(), signedIn() (+21 more)

### Community 49 - "dependencies"
Cohesion: 0.07
Nodes (28): dependencies, expo-device@~58.0.5, expo-font@~58.0.12, @expo-google-fonts/geist-mono@^0.4.3, expo-haptics@~58.0.8, expo-router@~58.1.0, expo-secure-store@~58.0.4, expo-splash-screen@~58.0.15 (+20 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.26
Nodes (16): COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey, USERS, WELCOME_POST (+8 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.12
Nodes (20): pool, prisma, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey() (+12 more)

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

### Community 61 - "session.tsx"
Cohesion: 0.17
Nodes (8): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn

### Community 62 - "security-headers.ts"
Cohesion: 0.19
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 63 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (59): rsvpEventAction(), useDemoVideoUrl(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview() (+51 more)

### Community 64 - "media-worker.ts"
Cohesion: 0.10
Nodes (25): bullmq@^6.7.13, sharp@^0.35.6, dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), HEALTH_LIMITS (+17 more)

### Community 65 - "validations/auth.ts"
Cohesion: 0.10
Nodes (23): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES (+15 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 67 - "editor-preview.tsx"
Cohesion: 0.06
Nodes (54): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+46 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "Button"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "media.tsx"
Cohesion: 0.11
Nodes (34): LinkEmbed(), Player(), PostMediaView(), PostVideoPlayer(), altOf(), PhotoCarousel(), photoSources(), PhotoViewer() (+26 more)

### Community 71 - "link-preview-store.ts"
Cohesion: 0.08
Nodes (27): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+19 more)

### Community 72 - "respond.ts"
Cohesion: 0.17
Nodes (22): DELETE, PATCH, GET, GET, POST, GET, PATCH, POST (+14 more)

### Community 73 - "next-auth"
Cohesion: 0.20
Nodes (9): ConfirmEmailPage(), metadata, SessionRefresh(), next-auth, next-auth/jwt, JWT, Session, User (+1 more)

### Community 74 - "app/_layout.tsx"
Cohesion: 0.11
Nodes (18): RootLayout(), RootNavigator(), ToastProvider(), onSignedOut(), screenAccess(), OPTIONS, secureTokens, SessionProvider() (+10 more)

### Community 75 - "Mobile sign-in sessions"
Cohesion: 0.09
Nodes (35): POST, POST, POST, readJson(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+27 more)

### Community 76 - "theme.ts"
Cohesion: 0.13
Nodes (18): css, dark, light, NOT_SHARED, primitives, baseCache, ColorRole, LAYOUT (+10 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "cn"
Cohesion: 0.08
Nodes (33): BrandPanel(), SHOWCASE, LEVELS, TEXT_TONE, Logo(), LogoMark(), components, previewComponents (+25 more)

### Community 79 - "client.test.ts"
Cohesion: 0.18
Nodes (10): FetchLike, StoredTokens, client(), inMinutes(), NOW, refreshTo(), Reply, reply() (+2 more)

### Community 80 - "services/communities.ts"
Cohesion: 0.08
Nodes (37): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+29 more)

### Community 81 - "auth"
Cohesion: 0.19
Nodes (20): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+12 more)

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.17
Nodes (12): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+4 more)

### Community 84 - "services/media.ts"
Cohesion: 0.10
Nodes (32): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+24 more)

### Community 85 - "community-theme.ts"
Cohesion: 0.30
Nodes (11): communityThemeStyle(), contrast(), luminance(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, hashString(), isHexColor() (+3 more)

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (24): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, package, predictiveBackGestureEnabled, typedRoutes (+16 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "notifications-client.tsx"
Cohesion: 0.31
Nodes (7): updateThemeAction(), MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities()

### Community 94 - "services/evidence.ts"
Cohesion: 0.13
Nodes (21): getReportOptionsAction(), communitySelect, createReport(), getReportOptions(), isCommunityStaff(), itemWhere(), moderatedCommunity(), NOUN (+13 more)

### Community 97 - "resolveCommunityColor"
Cohesion: 0.25
Nodes (7): config, { getDefaultConfig }, { withNativeWind }, expo@~58.1.3, nativewind@^4.2.7, expo, nativewind

### Community 98 - "RichTextDoc"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 99 - "markdown.ts"
Cohesion: 0.06
Nodes (42): SORTS, CommentBar(), send(), failed(), ComposerMode, CommentBody(), CommentThreadContext, MenuItem() (+34 more)

### Community 100 - "db.ts"
Cohesion: 0.13
Nodes (17): pg@^8.20.0, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, { databaseUrl }, pool, verificationTokenFor(), E2E (+9 more)

### Community 101 - "prisma/seed.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 102 - "[slug]/page.tsx"
Cohesion: 0.39
Nodes (7): dynamic, findPost, generateMetadata(), Params, PostPage(), getCommunitySummary(), getViewerHandle()

### Community 103 - "[slug]/page.tsx"
Cohesion: 0.40
Nodes (4): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslint-config-expo

### Community 104 - "web/src/components/ui/toast.tsx"
Cohesion: 0.13
Nodes (17): BlockedNotice(), close(), DURATION, emit(), EMPTY, ICON, items, listeners (+9 more)

### Community 105 - "design-tokens.test.ts"
Cohesion: 0.13
Nodes (22): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+14 more)

### Community 106 - "next.config.ts"
Cohesion: 0.24
Nodes (9): API_DIR, DOC, documented, exportedMethods(), METHODS, routeFiles(), routes, urlPath() (+1 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "src/api.ts"
Cohesion: 0.10
Nodes (22): POST, Reference, ApiErrorCode, CommunityEvent, CommunityModerator, CommunityResponse, CommunityRule, MeResponse (+14 more)

### Community 109 - "AuthShell"
Cohesion: 0.22
Nodes (15): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), metadata, ResetPasswordPage(), metadata, StatusCard() (+7 more)

### Community 110 - "services/media.ts"
Cohesion: 0.12
Nodes (27): POST, GET, mediaQuota(), variantKeys(), enqueueProcessMedia(), BucketKind, deleteObjects(), buildDataExport() (+19 more)

### Community 112 - "new-sign-in-email.test.ts"
Cohesion: 0.18
Nodes (17): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+9 more)

### Community 113 - "prisma.ts"
Cohesion: 0.06
Nodes (74): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), adapter (+66 more)

### Community 115 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, test, test:coverage, typecheck

### Community 116 - "rate-limit.ts"
Cohesion: 0.17
Nodes (18): clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, recordRateLimitHit() (+10 more)

### Community 117 - "mobile/tsconfig.json"
Cohesion: 0.25
Nodes (7): compilerOptions, paths, strict, types, extends, include, expo/tsconfig.base

### Community 118 - "zod@catalog:"
Cohesion: 0.28
Nodes (13): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), metadata, OnboardingPage(), ChooseUsernamePage(), handleSubmit(), OnboardingForm() (+5 more)

### Community 119 - "jest"
Cohesion: 0.25
Nodes (8): jest, moduleNameMapper, preset, setupFiles, testMatch, testTimeout, transformIgnorePatterns, ^lucide-react-native$

### Community 120 - "src/auth.ts"
Cohesion: 0.17
Nodes (11): dynamic, GET(), PRIVATE, CommunitySettingsPage(), dynamic, Params, AccountRateLimited, githubIPv4Fetch() (+3 more)

### Community 121 - "mobile/AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 122 - "actions/auth.ts"
Cohesion: 0.18
Nodes (16): FormResult, loginAction(), loginWithGithub(), logoutAction(), requestPasswordResetAction(), resendVerificationEmailAction(), signIn, signOut (+8 more)

### Community 123 - "post.ts"
Cohesion: 0.13
Nodes (18): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), isRichTextEmpty(), RichTextBlock (+10 more)

### Community 124 - "security-headers.ts"
Cohesion: 0.15
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 126 - "loginHref"
Cohesion: 0.24
Nodes (8): LoginPage(), metadata, dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config

### Community 127 - "search/query.ts"
Cohesion: 0.24
Nodes (13): byte(), clamp01(), hexToOklab(), mixOklab(), Oklab, oklabToHex(), oklabToRgb(), oklchToHex() (+5 more)

### Community 128 - "createApiClient"
Cohesion: 0.31
Nodes (9): createApiClient(), accessToken(), post(), read(), refresh(), request(), send(), signOutLocally() (+1 more)

### Community 129 - "with-api.ts"
Cohesion: 0.20
Nodes (11): ApiContext, ApiOptions, AuthMode, firstIssue(), HandlerResult, queryObject(), RouteContext, run() (+3 more)

### Community 133 - "tailwind.config.ts"
Cohesion: 0.20
Nodes (4): colors, roles, TINT_ROLES, WEB_NAME

### Community 134 - "zoomable-image.tsx"
Cohesion: 0.18
Nodes (7): expo-image@~58.0.19, react-native-gesture-handler@~3.3.0, react-native-worklets@0.13.0, ZoomableImage(), expo-image, react-native-gesture-handler, react-native-worklets

### Community 135 - "register-form.tsx"
Cohesion: 0.31
Nodes (8): registerAction(), toVerificationForm(), metadata, RegisterPage(), GithubIcon(), OAuthButtons(), RegisterForm(), handleSubmit()

### Community 136 - "suggest/route.ts"
Cohesion: 0.25
Nodes (10): GET(), PRIVATE, STATUS, communityHits(), inOrder(), postHighlights(), postHits(), searchSuggestions() (+2 more)

### Community 138 - "actions/comments.ts"
Cohesion: 0.29
Nodes (9): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+1 more)

### Community 139 - "Mobile sign-in sessions"
Cohesion: 0.22
Nodes (9): deviceName(), Endpoints, Every request, How long sessions last, Keys and rotation, Mobile sign-in sessions, Shared password check, Threat model (+1 more)

### Community 140 - "AreSocial mobile"
Cohesion: 0.29
Nodes (5): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far

### Community 141 - "design.test.ts"
Cohesion: 0.33
Nodes (5): baseColors(), BRAND, RADII, resolve(), themeColors()

### Community 142 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 951 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `ref_react` to `Chip`, `web/src/components/post/post-card.tsx`, `app-shell.tsx`, `validations/media.ts`, `web/package.json`, `suggest/route.ts`, `register-form.tsx`, `actions/comments.ts`, `page-skeletons.tsx`, `ok`, `ref_react`, `services/result.ts`, `search`, `suggest.ts`, `services/notifications.ts`, `post.ts`, `error-view.tsx`, `security-headers.ts`, `community-page-client.tsx`, `editor-preview.tsx`, `Button`, `next-auth`, `cn`, `services/communities.ts`, `auth`, `services/media.ts`, `[...missing]/page.tsx`, `notifications-client.tsx`, `services/evidence.ts`, `RichTextDoc`, `[slug]/page.tsx`, `web/src/components/ui/toast.tsx`, `AuthShell`, `new-sign-in-email.test.ts`, `zod@catalog:`, `src/auth.ts`, `actions/auth.ts`, `security-headers.ts`, `loginHref`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.05028011204481793 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `Chip`, `web/src/components/post/post-card.tsx`, `editor-preview.tsx`, `app-shell.tsx`, `media-draft-editor.tsx`, `web/src/components/ui/toast.tsx`, `design-tokens.test.ts`, `post-editor.tsx`, `AuthShell`, `page-skeletons.tsx`, `services/settings.ts`, `ref_react`, `ref_react`, `security-headers.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `ref_react` to `Chip`, `web/src/components/post/post-card.tsx`, `app-shell.tsx`, `media-draft-editor.tsx`, `register-form.tsx`, `page-skeletons.tsx`, `ref_react`, `actions/evidence.ts`, `post-editor.tsx`, `error-view.tsx`, `community-page-client.tsx`, `editor-preview.tsx`, `Button`, `next-auth`, `cn`, `web/src/components/ui/toast.tsx`, `AuthShell`, `zod@catalog:`, `actions/auth.ts`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `web/src/components/post/post-card.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.058771929824561406 - nodes in this community are weakly interconnected._