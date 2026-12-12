# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 395 files · ~199,007 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2531 nodes · 8961 edges · 98 communities (90 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 66 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `1ffad163`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- post-page-client.tsx
- services/evidence.ts
- community-page-client.tsx
- app-shell.tsx
- services/communities.ts
- access-log.tsx
- web/package.json
- factories.ts
- devDependencies
- schema.ts
- env
- auth
- ER: Content & Interactions
- with
- actions/moderation.ts
- ER: Communities & Moderation
- ok
- ER: Auth & User Profiles
- page-skeletons.tsx
- scripts
- isMediaConfigured
- services/search.ts
- react
- post-card.ts
- Graphify Skill
- services/result.ts
- post-draft.ts
- data-export.ts
- prisma.ts
- storage.ts
- Button
- safe-fetch.ts
- sample-content.ts
- services/reports.ts
- editor-preview.tsx
- post-editor.tsx
- toast.tsx
- quick-search.tsx
- validations/media.ts
- password-reset.ts
- media-draft-editor.tsx
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- actions/auth.ts
- services/notifications.ts
- actions/settings.ts
- security-headers.ts
- compilerOptions
- fixtures.ts
- processor.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- onboarding-form.tsx
- app/layout.tsx
- cn
- services/media.ts
- src/auth.ts
- validations/search.ts
- search.test.ts
- scripts
- not-found-view.tsx
- loadSettings
- community-theme.ts
- rich-text-content.tsx
- next-auth
- AUTH_LIMITS
- collect.ts
- media.test.ts
- sanitizeRichText
- validations/auth.ts
- search/query.ts
- lib/comments.ts
- markdown-content.tsx
- shared/eslint.config.mjs
- QuickSearch
- integration/data-export.test.ts
- (main)/page.tsx
- media-worker.ts
- ErrorView
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- services/settings.ts
- URL
- account.ts
- postcss.config.mjs
- { GET, POST }
- prisma/seed.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 148 edges
3. `react` - 118 edges
4. `lucide-react` - 88 edges
5. `auth` - 86 edges
6. `ok()` - 85 edges
7. `fail()` - 82 edges
8. `next` - 74 edges
9. `guard()` - 70 edges
10. `Chip()` - 67 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/services/types.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → apps/web/src/actions/media.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Flow` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/services/evidence.ts
- `Security model` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/services/evidence.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (98 total, 8 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.06
Nodes (80): dynamic, GlobalModerationPage(), metadata, InviteUserForm(), handleSubmit(), InviteUserFormProps, EditableRule, RulesEditor() (+72 more)

### Community 1 - "post-page-client.tsx"
Cohesion: 0.09
Nodes (30): COMMUNITIES, SKELETONS, AuthPrompt(), Logo(), LogoMark(), CommunitiesPageClient(), CommunityItem, SORTERS (+22 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.17
Nodes (23): dynamic, EvidencePage(), metadata, BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, accountIds() (+15 more)

### Community 3 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (82): UserMenu(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost (+74 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.07
Nodes (47): LoginPage(), metadata, dynamic, MyProfilePage(), AppShell(), AppShellProps, Badge(), buildNavItems() (+39 more)

### Community 5 - "services/communities.ts"
Cohesion: 0.06
Nodes (52): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+44 more)

### Community 6 - "access-log.tsx"
Cohesion: 0.07
Nodes (42): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+34 more)

### Community 7 - "web/package.json"
Cohesion: 0.04
Nodes (65): dependencies, @aresocial/shared@workspace:*, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1 (+57 more)

### Community 8 - "factories.ts"
Cohesion: 0.13
Nodes (38): isBlockedBetween(), createComment(), getModerationPanel(), getPlatformModerationOverview(), reportComment(), reportPost(), setup(), setup() (+30 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (28): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+20 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (34): readBody(), postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, linkify(), visit(), blocksText() (+26 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "auth"
Cohesion: 0.10
Nodes (36): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), createEventAction() (+28 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (40): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+32 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "ok"
Cohesion: 0.19
Nodes (38): removalAccess(), requestMediaRelocation(), restrictMedia(), createEvent(), getRemovedPostMedia(), assignModerator(), deleteCommunity(), deleteRule() (+30 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.16
Nodes (24): getRemovedPostMediaAction(), CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading() (+16 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "isMediaConfigured"
Cohesion: 0.13
Nodes (13): dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), Health and alerts (#102), Link previews (#104), Media uploads (#31, #100) (+5 more)

### Community 22 - "services/search.ts"
Cohesion: 0.10
Nodes (38): searchRateLimit, searchSuggestRateLimit, communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll() (+30 more)

### Community 23 - "react"
Cohesion: 0.06
Nodes (50): SettingsLayout(), MOCK, SettingsPreview(), BrandPanel(), SHOWCASE, ACTIONS, DAY, FALLBACK (+42 more)

### Community 24 - "post-card.ts"
Cohesion: 0.10
Nodes (31): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+23 more)

### Community 26 - "services/result.ts"
Cohesion: 0.09
Nodes (21): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run(), findLinkPreview(), toLinkPreviewState(), NO_USER (+13 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.12
Nodes (30): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), UploadState, draftProblem() (+22 more)

### Community 28 - "data-export.ts"
Cohesion: 0.08
Nodes (25): dynamic, metadata, PrivacySettingsPage(), DATA_EXPORT_LIMITS, dataExportJobLimits(), envNumber(), EXPORT_FILES, exportReadme() (+17 more)

### Community 29 - "prisma.ts"
Cohesion: 0.10
Nodes (12): HEALTH_LIMITS, MediaHealth, adapter, globalForPrisma, pool, prisma, enqueueLinkPreview, fakeDns (+4 more)

### Community 30 - "storage.ts"
Cohesion: 0.11
Nodes (31): { config, s3 }, origins, env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION (+23 more)

### Community 31 - "Button"
Cohesion: 0.10
Nodes (44): ForgotPasswordPage(), metadata, SetPasswordPage(), metadata, RegisterPage(), metadata, ResetPasswordPage(), metadata (+36 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "sample-content.ts"
Cohesion: 0.10
Nodes (29): buildMockPosts(), metadata, StyleguidePage(), PostPreview(), ago(), c(), a(), b (+21 more)

### Community 34 - "services/reports.ts"
Cohesion: 0.10
Nodes (26): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), RestrictedAccess, WEAKER, communitySelect (+18 more)

### Community 35 - "editor-preview.tsx"
Cohesion: 0.12
Nodes (24): getLinkPreviewAction(), requestLinkPreviewAction(), BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, PhotoViewerPost (+16 more)

### Community 36 - "post-editor.tsx"
Cohesion: 0.11
Nodes (21): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+13 more)

### Community 37 - "toast.tsx"
Cohesion: 0.11
Nodes (23): BlockButton(), BlockedNotice(), BlockedRow(), BlockedUsersCard(), DataExportCard(), PrivacySettings(), Props, STATUS_CHIP (+15 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.14
Nodes (23): Fetched, GROUPS, QuickSearchProps, Suggestions, useSuggestions(), go(), submit(), canSuggest() (+15 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.07
Nodes (34): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), PUBLIC_DIR, PUBLIC_DIRS, srcSet(), ensureLinkPreview() (+26 more)

### Community 41 - "password-reset.ts"
Cohesion: 0.15
Nodes (20): deliver(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), passwordResetRateLimit, BCRYPT_ROUNDS, checkPasswordResetToken() (+12 more)

### Community 42 - "media-draft-editor.tsx"
Cohesion: 0.17
Nodes (18): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+10 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.17
Nodes (20): metadata, Params, PostRedirectPage(), attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages() (+12 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (17): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.10
Nodes (20): allowBuilds, esbuild, msgpackr-extract, prisma, @prisma/engines, nodemailer, catalog, eslint (+12 more)

### Community 48 - "actions/auth.ts"
Cohesion: 0.15
Nodes (18): loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction(), resetPasswordAction(), setPasswordAction() (+10 more)

### Community 49 - "services/notifications.ts"
Cohesion: 0.20
Nodes (16): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), markRead() (+8 more)

### Community 50 - "actions/settings.ts"
Cohesion: 0.16
Nodes (19): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId() (+11 more)

### Community 51 - "security-headers.ts"
Cohesion: 0.15
Nodes (11): appRoot, nextConfig, workspaceRoot, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS, OAUTH_IMAGE_ORIGINS (+3 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.12
Nodes (31): vite@^8.4.2, { databaseUrl, redisUrl }, COMMUNITY, E2E_PASSWORD, PROVISIONED, RENAME_REQUIRED, storageStatePath(), UserKey (+23 more)

### Community 54 - "processor.ts"
Cohesion: 0.22
Nodes (14): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), MediaRejectedError, processImage() (+6 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.07
Nodes (33): dependencies, linkifyjs@catalog:, zod@catalog:, description, devDependencies, eslint@catalog:, @types/node@catalog:, typescript@catalog: (+25 more)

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

### Community 61 - "onboarding-form.tsx"
Cohesion: 0.28
Nodes (13): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), metadata, OnboardingPage(), ChooseUsernamePage(), handleSubmit(), OnboardingForm() (+5 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.16
Nodes (10): next-themes@^0.4.6, body, code, display, metadata, RootLayout(), viewport, SessionProvider() (+2 more)

### Community 63 - "cn"
Cohesion: 0.06
Nodes (57): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n() (+49 more)

### Community 64 - "services/media.ts"
Cohesion: 0.08
Nodes (45): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), ImagesCard() (+37 more)

### Community 65 - "src/auth.ts"
Cohesion: 0.17
Nodes (12): dynamic, GET(), PRIVATE, CommunitiesPage(), dynamic, metadata, githubIPv4Fetch(), handlers (+4 more)

### Community 66 - "validations/search.ts"
Cohesion: 0.14
Nodes (12): GET(), PRIVATE, STATUS, queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema (+4 more)

### Community 67 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, communityNames(), ip(), post() (+5 more)

### Community 68 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, lint, media:health, media:setup, start, test (+6 more)

### Community 69 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 70 - "loadSettings"
Cohesion: 0.21
Nodes (10): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+2 more)

### Community 71 - "community-theme.ts"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 72 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 73 - "next-auth"
Cohesion: 0.12
Nodes (19): next-auth@5.0.0-beta.32, authConfig, checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign() (+11 more)

### Community 74 - "AUTH_LIMITS"
Cohesion: 0.26
Nodes (10): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+2 more)

### Community 75 - "collect.ts"
Cohesion: 0.22
Nodes (11): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+3 more)

### Community 76 - "media.test.ts"
Cohesion: 0.19
Nodes (10): deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, Kind, renditionKeys(), Row, store (+2 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "validations/auth.ts"
Cohesion: 0.12
Nodes (18): message(), parse(), ChooseUsernameSchema, ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema (+10 more)

### Community 79 - "search/query.ts"
Cohesion: 0.35
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext()

### Community 80 - "lib/comments.ts"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 81 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, components, previewComponents, react-markdown, remark-gfm

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "QuickSearch"
Cohesion: 0.42
Nodes (9): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+1 more)

### Community 84 - "integration/data-export.test.ts"
Cohesion: 0.36
Nodes (5): dataExportKey(), readZip(), enqueueDataExport, exportOf(), store

### Community 85 - "(main)/page.tsx"
Cohesion: 0.47
Nodes (5): dynamic, HomePage(), metadata, getUserCommunities(), getHomeFeed()

### Community 86 - "media-worker.ts"
Cohesion: 0.13
Nodes (28): variantKeys(), fetchLinkPreview(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+20 more)

### Community 87 - "ErrorView"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "services/settings.ts"
Cohesion: 0.15
Nodes (20): ConfirmEmailPage(), metadata, MainLayout(), SessionRefresh(), ThemePreferenceSync(), asTheme(), confirmEmailChange(), emailChangeIdentifier() (+12 more)

### Community 94 - "account.ts"
Cohesion: 0.11
Nodes (23): checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce(), redisClient (+15 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (10): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, dotenv@^17.2.3, prisma@^7.6.0, pool, prisma, dotenv, pg (+2 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 681 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `Chip`, `post-page-client.tsx`, `services/evidence.ts`, `community-page-client.tsx`, `app-shell.tsx`, `services/communities.ts`, `web/package.json`, `auth`, `actions/moderation.ts`, `react`, `post-card.ts`, `services/result.ts`, `sample-content.ts`, `services/reports.ts`, `toast.tsx`, `quick-search.tsx`, `services/posts.ts`, `actions/auth.ts`, `services/notifications.ts`, `actions/settings.ts`, `security-headers.ts`, `onboarding-form.tsx`, `app/layout.tsx`, `cn`, `services/media.ts`, `validations/search.ts`, `search.test.ts`, `not-found-view.tsx`, `loadSettings`, `(main)/page.tsx`, `[...missing]/page.tsx`, `services/settings.ts`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.06371976647206005 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Chip`, `post-page-client.tsx`, `community-page-client.tsx`, `app-shell.tsx`, `access-log.tsx`, `web/package.json`, `page-skeletons.tsx`, `post-card.ts`, `post-draft.ts`, `Button`, `editor-preview.tsx`, `post-editor.tsx`, `toast.tsx`, `quick-search.tsx`, `media-draft-editor.tsx`, `onboarding-form.tsx`, `app/layout.tsx`, `cn`, `services/media.ts`, `community-theme.ts`, `rich-text-content.tsx`, `AUTH_LIMITS`, `search/query.ts`, `services/settings.ts`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `post-page-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08787878787878788 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `post-page-client.tsx`, `services/media.ts`, `editor-preview.tsx`, `app-shell.tsx`, `toast.tsx`, `community-page-client.tsx`, `access-log.tsx`, `not-found-view.tsx`, `post-editor.tsx`, `media-draft-editor.tsx`, `quick-search.tsx`, `actions/moderation.ts`, `react`, `ErrorView`, `services/settings.ts`, `onboarding-form.tsx`, `cn`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `community-page-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.050853548966756514 - nodes in this community are weakly interconnected._