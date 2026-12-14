# Graph Report - AreSocial  (2026-12-14)

## Corpus Check
- 576 files · ~267,280 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 3652 nodes · 12970 edges · 119 communities (105 shown, 14 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 117 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `77562e7e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- mobile/package.json
- rich-text.test.ts
- services/result.ts
- post.ts
- password-strength.ts
- services/evidence.ts
- web/package.json
- integration/media.test.ts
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
- prisma/seed.ts
- services/search.ts
- profile-settings.tsx
- users.ts
- graphify skill (/graphify trigger)
- cn
- post-draft.ts
- data-export.ts
- rich-text.tsx
- storage.ts
- upload-client.ts
- link-previews.test.ts
- Button
- access-log.tsx
- categories.ts
- validations/search.ts
- api-v1.test.ts
- quick-search.tsx
- services/notifications.ts
- with-api.ts
- post-editor.tsx
- services/posts.ts
- components.json
- link-metadata.ts
- e2e-tests
- catalog
- session.tsx
- RichTextDoc
- dependencies
- Button
- compilerOptions
- e2e/fixtures.ts
- validations/media.ts
- integration-tests
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- validations/auth.ts
- app/layout.tsx
- web/src/components/post/post-card.tsx
- media-worker.ts
- validations.test.ts
- loginHref
- sample-content.ts
- scripts
- not-found-view.tsx
- useTheme
- pages-preview.tsx
- src/api.ts
- next-auth.d.ts
- validations/mobile-auth.ts
- services/mobile-auth.ts
- theme.ts
- sanitizeRichText
- web/src/components/ui/toast.tsx
- client.test.ts
- search.test.ts
- auth
- eslint.config.js
- exports
- services/media.ts
- error-view.tsx
- [...path]/route.ts
- expo
- Repository layout
- web/AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- ref_react
- URL
- ok
- postcss.config.mjs
- { GET, POST }
- design/index.ts
- services/blocks.ts
- comment-item.tsx
- micromark-extension-gfm
- search/query.ts
- [slug]/page.tsx
- validations/evidence.ts
- rich-text-content.tsx
- api-docs.test.ts
- scripts
- Conventions
- ioredis
- services/settings.ts
- Session
- scripts
- mobile/tsconfig.json
- jest
- mobile/AGENTS.md
- env.d.ts
- health.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `ok()` - 102 edges
4. `fail()` - 98 edges
5. `lucide-react` - 88 edges
6. `Text()` - 87 edges
7. `auth` - 86 edges
8. `next` - 74 edges
9. `guard()` - 73 edges
10. `useTheme()` - 69 edges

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

## Communities (119 total, 14 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.06
Nodes (86): dynamic, GlobalModerationPage(), metadata, InviteUserForm(), handleSubmit(), InviteUserFormProps, EditableRule, RulesEditor() (+78 more)

### Community 1 - "mobile/package.json"
Cohesion: 0.03
Nodes (83): config, { getDefaultConfig }, { withNativeWind }, dependencies, @aresocial/shared@workspace:*, expo@~58.1.3, expo-constants@~58.0.16, expo-dev-client@~58.0.23 (+75 more)

### Community 2 - "rich-text.test.ts"
Cohesion: 0.15
Nodes (11): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), isRichTextEmpty() (+3 more)

### Community 3 - "services/result.ts"
Cohesion: 0.18
Nodes (11): createEventAction(), EventActionResult, rsvpEventAction(), handleSubmit(), announcementBody(), createEvent(), toggleRsvp(), ServiceErrorCode (+3 more)

### Community 4 - "post.ts"
Cohesion: 0.21
Nodes (15): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), PostMediaInput, BodyFields, COMMENT_LIMITS (+7 more)

### Community 5 - "password-strength.ts"
Cohesion: 0.17
Nodes (8): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn

### Community 6 - "services/evidence.ts"
Cohesion: 0.11
Nodes (38): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+30 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (71): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1 (+63 more)

### Community 8 - "integration/media.test.ts"
Cohesion: 0.09
Nodes (53): adapter, globalForPrisma, pool, prisma, applyProfileImages(), getPost(), reportComment(), scene() (+45 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (38): BLOCK_TAGS, blockHtml(), blockLines(), closeTag(), decode(), ENTITIES, escapeAttr(), escapeText() (+30 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "react-native"
Cohesion: 0.12
Nodes (23): SIZES, ButtonProps, ButtonVariant, SIZES, VARIANTS, SOLID_ICON, ICONS, FULL (+15 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "actions/moderation.ts"
Cohesion: 0.09
Nodes (43): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+35 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Text"
Cohesion: 0.07
Nodes (75): About(), CommunityHeader(), CommunityScreen(), GuestCallout(), SHORT_MONTH, SORTS, Stat(), TIME (+67 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "profile-settings.tsx"
Cohesion: 0.14
Nodes (21): MOCK, SettingsPreview(), PreferencesSettings(), ACCEPT, ImagesCard(), pick(), ProfileSettings(), ProfileSettingsData (+13 more)

### Community 24 - "users.ts"
Cohesion: 0.12
Nodes (29): GET, GET, dynamic, findUser, generateMetadata(), Params, UserProfilePage(), Cursor (+21 more)

### Community 26 - "cn"
Cohesion: 0.05
Nodes (65): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview() (+57 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.13
Nodes (24): apply(), createPostAction(), apply(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset() (+16 more)

### Community 28 - "data-export.ts"
Cohesion: 0.08
Nodes (39): dynamic, GET(), PRIVATE, APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension() (+31 more)

### Community 29 - "rich-text.tsx"
Cohesion: 0.08
Nodes (39): react-native-enriched-html@^1.3.0, EditorSpike(), View_, EditorLayout(), EditorToolbar(), Separator(), ToolButton(), RichTextEditor() (+31 more)

### Community 30 - "storage.ts"
Cohesion: 0.15
Nodes (24): { config, s3 }, origins, getMediaConfig(), MediaStorageConfig, UPLOAD_URL_TTL_SECONDS, bucketName(), Clients, clients() (+16 more)

### Community 31 - "upload-client.ts"
Cohesion: 0.24
Nodes (11): save(), useMediaUploads(), putFile(), schedule(), tick(), UploadError, uploadMedia(), UploadState (+3 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "Button"
Cohesion: 0.14
Nodes (45): EditProfileScreen(), save(), CheckEmail(), resend(), ForgotPassword(), submit(), SignIn(), submit() (+37 more)

### Community 34 - "access-log.tsx"
Cohesion: 0.22
Nodes (10): AccessLog(), more(), ACTION_LABEL, count(), describe(), LogFilter, text(), DropdownMenuRadioGroup() (+2 more)

### Community 35 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 36 - "validations/search.ts"
Cohesion: 0.11
Nodes (21): registerAction(), toVerificationForm(), GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage() (+13 more)

### Community 37 - "api-v1.test.ts"
Cohesion: 0.11
Nodes (39): POST, PUT, PUT, POST, GET, PUT, GET, create() (+31 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.13
Nodes (29): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+21 more)

### Community 39 - "services/notifications.ts"
Cohesion: 0.21
Nodes (17): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), matches(), NotificationsClient() (+9 more)

### Community 41 - "with-api.ts"
Cohesion: 0.09
Nodes (52): POST, POST, POST, POST, GET, PATCH, GET, GET (+44 more)

### Community 42 - "post-editor.tsx"
Cohesion: 0.09
Nodes (34): CommunityComposer(), LinkPopover(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+26 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.07
Nodes (51): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), updatePostAction() (+43 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-metadata.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.08
Nodes (25): allowBuilds, esbuild, msgpackr-extract, @parcel/watcher, prisma, @prisma/engines, nodemailer, catalog (+17 more)

### Community 48 - "session.tsx"
Cohesion: 0.04
Nodes (69): @expo-google-fonts/bricolage-grotesque@^0.4.2, expo-secure-store@~58.0.4, DismissButton(), Home(), RootLayout(), RootNavigator(), ListFooter(), LoadingCards() (+61 more)

### Community 49 - "RichTextDoc"
Cohesion: 0.09
Nodes (22): clearTimer(), EditorPiece, keyed(), refFor(), sameStyles(), useRichTextEditor(), collect(), partsFrom() (+14 more)

### Community 50 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, linkifyjs@catalog:, mdast-util-from-markdown@^2.1.0, mdast-util-gfm@^3.1.0, zod@catalog:, @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2 (+7 more)

### Community 51 - "Button"
Cohesion: 0.07
Nodes (72): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, LoginPage() (+64 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "e2e/fixtures.ts"
Cohesion: 0.08
Nodes (41): appRoot, nextConfig, workspaceRoot, vite@^8.4.2, { databaseUrl, redisUrl }, contentSecurityPolicy(), Env, Header (+33 more)

### Community 54 - "validations/media.ts"
Cohesion: 0.06
Nodes (46): sharp@^0.35.6, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), mediaIdOfKey() (+38 more)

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

### Community 61 - "validations/auth.ts"
Cohesion: 0.17
Nodes (12): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, OnboardingSchema, passwordSchema(), PLACEHOLDER_USERNAME, RegisterSchema (+4 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.14
Nodes (12): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+4 more)

### Community 63 - "web/src/components/post/post-card.tsx"
Cohesion: 0.03
Nodes (136): AppShell(), AppShellProps, Badge(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem, SidebarContent() (+128 more)

### Community 64 - "media-worker.ts"
Cohesion: 0.15
Nodes (25): variantKeys(), fetchLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+17 more)

### Community 65 - "validations.test.ts"
Cohesion: 0.20
Nodes (11): AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, ChangePasswordSchema, EmailChangeSchema, PreferencesSchema (+3 more)

### Community 66 - "loginHref"
Cohesion: 0.27
Nodes (7): dynamic, MyProfilePage(), authConfig, buildNavItems(), loginHref(), safeCallbackUrl(), config

### Community 67 - "sample-content.ts"
Cohesion: 0.12
Nodes (24): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+16 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "useTheme"
Cohesion: 0.07
Nodes (41): expo-web-browser@~58.1.0, AppLayout(), AuthLayout(), unstable_settings, OnboardingLayout(), unstable_settings, EventTicket(), MONTH (+33 more)

### Community 71 - "pages-preview.tsx"
Cohesion: 0.22
Nodes (10): COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c(), SKELETONS (+2 more)

### Community 72 - "src/api.ts"
Cohesion: 0.07
Nodes (37): DELETE, GET, getCommunityId(), getCommunityPostsPage(), Reference, ApiErrorCode, CommunityEvent, CommunityModerator (+29 more)

### Community 73 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 74 - "validations/mobile-auth.ts"
Cohesion: 0.27
Nodes (8): LoginSchema, deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.09
Nodes (35): POST, POST, escapeHtml(), sendNewSignInEmail(), AccessClaims, hashRefreshToken(), isSessionId(), MobileAuthConfigError (+27 more)

### Community 76 - "theme.ts"
Cohesion: 0.07
Nodes (37): colors, roles, TINT_ROLES, WEB_NAME, css, dark, light, NOT_SHARED (+29 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "web/src/components/ui/toast.tsx"
Cohesion: 0.13
Nodes (16): BlockButton(), BlockedNotice(), close(), DURATION, emit(), EMPTY, ICON, items (+8 more)

### Community 79 - "client.test.ts"
Cohesion: 0.06
Nodes (33): AreSocial mobile, Checks, How it fits together, Run it on your phone, What works so far, deviceName(), Endpoints, Every request (+25 more)

### Community 80 - "search.test.ts"
Cohesion: 0.33
Nodes (8): SearchResults, communityNames(), ip(), post(), postTitles(), run(), usernames(), Viewer

### Community 81 - "auth"
Cohesion: 0.04
Nodes (99): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction() (+91 more)

### Community 82 - "eslint.config.js"
Cohesion: 0.15
Nodes (8): { defineConfig }, expoConfig, eslint-config-expo@^58.0.4, eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-expo, eslint-config-next

### Community 83 - "exports"
Cohesion: 0.15
Nodes (13): exports, ./api, ./client, ./comments, ./design, ./format, ./password-strength, ./posts (+5 more)

### Community 84 - "services/media.ts"
Cohesion: 0.05
Nodes (66): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+58 more)

### Community 85 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 86 - "[...path]/route.ts"
Cohesion: 0.36
Nodes (5): dynamic, GET(), notFound(), PASSED_HEADERS, call()

### Community 87 - "expo"
Cohesion: 0.08
Nodes (23): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, typedRoutes, expo (+15 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "ref_react"
Cohesion: 0.06
Nodes (50): SettingsLayout(), EvidencePreview(), ago(), record(), ModPreview(), u(), components, previewComponents (+42 more)

### Community 94 - "ok"
Cohesion: 0.08
Nodes (71): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), removalAccess(), requestMediaRelocation(), restrictMedia() (+63 more)

### Community 97 - "design/index.ts"
Cohesion: 0.26
Nodes (10): communityThemeStyle(), contrast(), luminance(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, hashString(), isHexColor() (+2 more)

### Community 98 - "services/blocks.ts"
Cohesion: 0.12
Nodes (18): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+10 more)

### Community 99 - "comment-item.tsx"
Cohesion: 0.11
Nodes (29): CommentBody(), CommentThreadContext, MenuItem(), tapFeedback(), VoteButton(), VoteControl(), press(), useToast() (+21 more)

### Community 101 - "search/query.ts"
Cohesion: 0.35
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 102 - "[slug]/page.tsx"
Cohesion: 0.18
Nodes (17): GET, dynamic, findPost, generateMetadata(), Params, PostPage(), blocksOf(), commentSelect() (+9 more)

### Community 104 - "validations/evidence.ts"
Cohesion: 0.14
Nodes (11): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, BlockHashSchema, EVIDENCE_ACTIONS, EvidenceActionName, EvidenceLogQuerySchema (+3 more)

### Community 105 - "rich-text-content.tsx"
Cohesion: 0.13
Nodes (22): applyMark(), Block(), Blocks(), Inline(), InlineLink(), part(), PreviewBlock(), RichTextContent() (+14 more)

### Community 106 - "api-docs.test.ts"
Cohesion: 0.09
Nodes (14): CentralEntry, deflate, dosDateTime(), ZipTooLargeError, ZipWriter, API_DIR, DOC, documented (+6 more)

### Community 107 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, android, ios, lint, start, test, test:coverage, typecheck

### Community 108 - "Conventions"
Cohesion: 0.22
Nodes (9): Adding an endpoint, Authentication, Conventions, Errors, HTTP API (`/api/v1`), Pagination (infinite scroll), Privacy, Rate limits (+1 more)

### Community 113 - "services/settings.ts"
Cohesion: 0.05
Nodes (92): FormResult, loginAction(), loginWithGithub(), logoutAction(), requestPasswordResetAction(), resendVerificationEmailAction(), resetPasswordAction(), setPasswordAction() (+84 more)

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

### Community 129 - "health.ts"
Cohesion: 0.13
Nodes (13): dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, Health and alerts (#102), Link previews (#104) (+5 more)

## Knowledge Gaps
- **12 isolated node(s):** `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 970 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `services/result.ts`, `services/evidence.ts`, `web/package.json`, `actions/moderation.ts`, `profile-settings.tsx`, `users.ts`, `cn`, `validations/search.ts`, `quick-search.tsx`, `services/notifications.ts`, `services/posts.ts`, `e2e/fixtures.ts`, `app/layout.tsx`, `web/src/components/post/post-card.tsx`, `loginHref`, `sample-content.ts`, `not-found-view.tsx`, `web/src/components/ui/toast.tsx`, `auth`, `services/media.ts`, `error-view.tsx`, `[...missing]/page.tsx`, `ref_react`, `ok`, `services/blocks.ts`, `[slug]/page.tsx`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ GET, POST }`, `user_blocks` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.05982905982905983 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `access-log.tsx`, `not-found-view.tsx`, `quick-search.tsx`, `pages-preview.tsx`, `services/notifications.ts`, `post-editor.tsx`, `web/src/components/ui/toast.tsx`, `error-view.tsx`, `profile-settings.tsx`, `cn`, `ref_react`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `mobile/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.03365253077975376 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Button` to `Chip`, `access-log.tsx`, `not-found-view.tsx`, `quick-search.tsx`, `web/package.json`, `rich-text-content.tsx`, `post-editor.tsx`, `web/src/components/ui/toast.tsx`, `error-view.tsx`, `profile-settings.tsx`, `users.ts`, `cn`, `ref_react`, `web/src/components/post/post-card.tsx`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10741971207087486 - nodes in this community are weakly interconnected._