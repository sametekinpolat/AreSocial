# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 413 files · ~207,493 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2647 nodes · 9316 edges · 114 communities (105 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 71 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `5b92b402`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Chip
- Button
- web/package.json
- community-page-client.tsx
- app-shell.tsx
- services/communities.ts
- access-log.tsx
- dependencies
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
- Media uploads (#31, #100)
- services/search.ts
- react
- post-card.ts
- Graphify Skill
- services/result.ts
- post-draft.ts
- data-export.ts
- prisma.ts
- storage.ts
- InlineAlert
- safe-fetch.ts
- sample-content.ts
- services/reports.ts
- photo-lightbox.tsx
- post-editor.tsx
- profile-settings.tsx
- quick-search.tsx
- post-card.ts
- integration/data-export.test.ts
- media-draft-editor.tsx
- services/posts.ts
- components.json
- link-preview-fetcher.ts
- e2e-tests
- catalog
- respond.ts
- styleguide-client.tsx
- actions/settings.ts
- report-sheet.tsx
- compilerOptions
- fixtures.ts
- link-preview-fetcher.ts
- env
- shared/package.json
- jobs
- compilerOptions
- postgres
- ci.yaml
- rate-limit.ts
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
- services/mobile-auth.ts
- media.test.ts
- sanitizeRichText
- validations/auth.ts
- search/query.ts
- lib/comments.ts
- markdown-content.tsx
- shared/eslint.config.mjs
- search-page-client.tsx
- post-card.tsx
- (main)/page.tsx
- media-worker.ts
- media/config.ts
- Repository layout
- AGENTS.md
- [...missing]/page.tsx
- CreateEventFormProps
- next
- URL
- password-reset.ts
- postcss.config.mjs
- { GET, POST }
- [name]/page.tsx
- categories.ts
- [name]/moderation/page.tsx
- dotenv
- governance-tab.tsx
- inline-alert.tsx
- link-previews.test.ts
- mobile-auth/tokens.ts
- [slug]/page.tsx
- session-version.ts
- integration/mobile-auth.test.ts
- Mobile sign-in sessions
- validations/mobile-auth.ts
- actions/blocks.ts
- api.ts
- ioredis
- respondToInviteAction

## God Nodes (most connected - your core abstractions)
1. `cn()` - 172 edges
2. `Button()` - 149 edges
3. `react` - 118 edges
4. `lucide-react` - 88 edges
5. `ok()` - 88 edges
6. `auth` - 86 edges
7. `fail()` - 84 edges
8. `next` - 74 edges
9. `guard()` - 70 edges
10. `Chip()` - 67 edges

## Surprising Connections (you probably didn't know these)
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/health.ts
- `Shared password check` --references--> `verifyPasswordLogin()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/login.ts
- `Every request` --references--> `authenticateBearer()`  [INFERRED]
  docs/auth/mobile-sessions.md → apps/web/src/lib/services/mobile-auth.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → apps/web/src/actions/media.ts
- `Flow` --references--> `mediaQuota()`  [INFERRED]
  docs/media/README.md → apps/web/src/lib/media/config.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (114 total, 9 thin omitted)

### Community 0 - "Chip"
Cohesion: 0.08
Nodes (61): reviewPlatformReportAction(), Comment, CommentsTab(), CommentsTabProps, BlockedFiles(), block(), run(), ACCESS_LABEL (+53 more)

### Community 1 - "Button"
Cohesion: 0.08
Nodes (28): Error(), Error(), BlockButton(), BlockedNotice(), EditableRule, RulesEditor(), RulesSettingsClient(), RulesSettingsClientProps (+20 more)

### Community 2 - "web/package.json"
Cohesion: 0.07
Nodes (28): @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, @prisma/client@^7.6.0, rate-limiter-flexible@^10.0.1, shadcn@^4.1.1, @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0 (+20 more)

### Community 3 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (54): dynamic, GlobalModerationPage(), metadata, BrandPanel(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo (+46 more)

### Community 4 - "app-shell.tsx"
Cohesion: 0.10
Nodes (35): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+27 more)

### Community 5 - "services/communities.ts"
Cohesion: 0.13
Nodes (27): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), sendInviteAction() (+19 more)

### Community 6 - "access-log.tsx"
Cohesion: 0.06
Nodes (61): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+53 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, @aresocial/shared@workspace:*, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, jose@^6.3.1 (+30 more)

### Community 8 - "factories.ts"
Cohesion: 0.14
Nodes (35): createComment(), reportComment(), reportPost(), setup(), setup(), setup(), input(), ALL_PERMISSIONS (+27 more)

### Community 9 - "devDependencies"
Cohesion: 0.07
Nodes (29): devDependencies, eslint@catalog:, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@catalog:, @types/bcryptjs@^2.4.6, @types/node@catalog: (+21 more)

### Community 10 - "schema.ts"
Cohesion: 0.07
Nodes (35): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit(), blocksText() (+27 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "auth"
Cohesion: 0.12
Nodes (25): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), createEventAction() (+17 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "actions/moderation.ts"
Cohesion: 0.09
Nodes (65): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+57 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "ok"
Cohesion: 0.15
Nodes (32): blockUser(), unblockUser(), deleteComment(), editComment(), findOwnComment(), toggleSaveComment(), toLocation(), voteComment() (+24 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "page-skeletons.tsx"
Cohesion: 0.09
Nodes (43): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), COMMUNITIES, NotificationsPreview() (+35 more)

### Community 20 - "scripts"
Cohesion: 0.07
Nodes (26): bugs, url, homepage, license, name, packageManager, private, repository (+18 more)

### Community 21 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): LinkPreview, Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model (+1 more)

### Community 22 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 23 - "react"
Cohesion: 0.07
Nodes (39): SHOWCASE, LEVELS, TEXT_TONE, ACTIONS, DAY, FALLBACK, Group, ModLogEntry (+31 more)

### Community 24 - "post-card.ts"
Cohesion: 0.17
Nodes (18): dynamic, findUser, generateMetadata(), Params, UserProfilePage(), findPostCards(), postCardInclude(), visiblePostWhere (+10 more)

### Community 26 - "services/result.ts"
Cohesion: 0.21
Nodes (12): findLinkPreview(), toLinkPreviewState(), BlockedUser, getLinkPreviewState(), normalizeLinkUrl(), requestLinkPreview(), ServiceErrorCode, ServiceFail (+4 more)

### Community 27 - "post-draft.ts"
Cohesion: 0.11
Nodes (30): apply(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+22 more)

### Community 28 - "data-export.ts"
Cohesion: 0.06
Nodes (36): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+28 more)

### Community 29 - "prisma.ts"
Cohesion: 0.09
Nodes (16): pool, prisma, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth (+8 more)

### Community 30 - "storage.ts"
Cohesion: 0.17
Nodes (22): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+14 more)

### Community 31 - "InlineAlert"
Cohesion: 0.12
Nodes (43): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), requestPasswordResetAction() (+35 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "sample-content.ts"
Cohesion: 0.08
Nodes (38): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+30 more)

### Community 34 - "services/reports.ts"
Cohesion: 0.12
Nodes (23): getReportOptionsAction(), communitySelect, createReport(), getReportOptions(), isCommunityStaff(), itemWhere(), moderatedCommunity(), NOUN (+15 more)

### Community 35 - "photo-lightbox.tsx"
Cohesion: 0.19
Nodes (7): PhotoLightbox(), PhotoViewerPost, ViewerArrow(), CarouselArrow(), PhotoCarousel(), VoteControl(), VoteValue

### Community 36 - "post-editor.tsx"
Cohesion: 0.09
Nodes (30): applyProfileImagesAction(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+22 more)

### Community 37 - "profile-settings.tsx"
Cohesion: 0.11
Nodes (29): SettingsLayout(), MOCK, SettingsPreview(), AccountSettings(), DevicesCard(), EmailCard(), LinkedAccountsCard(), PasswordCard() (+21 more)

### Community 38 - "quick-search.tsx"
Cohesion: 0.14
Nodes (27): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+19 more)

### Community 39 - "post-card.ts"
Cohesion: 0.19
Nodes (14): publicMediaUrl(), displayUrl(), displayVariant(), srcSet(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, Row (+6 more)

### Community 41 - "integration/data-export.test.ts"
Cohesion: 0.15
Nodes (14): deliver(), escapeHtml(), sendDataExportReadyEmail(), sendNewSignInEmail(), sendPasswordResetEmail(), sendVerificationEmail(), enqueueDataExport, store (+6 more)

### Community 42 - "media-draft-editor.tsx"
Cohesion: 0.18
Nodes (16): LinkPopover(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft() (+8 more)

### Community 43 - "services/posts.ts"
Cohesion: 0.10
Nodes (34): requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, isMediaConfigured(), ensureLinkPreview(), queueFetch(), attachPostImages() (+26 more)

### Community 44 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "catalog"
Cohesion: 0.10
Nodes (20): allowBuilds, esbuild, msgpackr-extract, prisma, @prisma/engines, nodemailer, catalog, eslint (+12 more)

### Community 48 - "respond.ts"
Cohesion: 0.35
Nodes (8): POST(), POST(), POST(), API_STATUS, NO_STORE, readJson(), respond(), getRequestIp()

### Community 49 - "styleguide-client.tsx"
Cohesion: 0.14
Nodes (23): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago(), c() (+15 more)

### Community 50 - "actions/settings.ts"
Cohesion: 0.19
Nodes (20): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), revokeAllMobileSessionsAction(), revokeMobileSessionAction(), SIGNED_OUT, updateProfileAction() (+12 more)

### Community 51 - "report-sheet.tsx"
Cohesion: 0.15
Nodes (20): reportAction(), CreateCommunityForm(), nameProblem(), addHours(), combine(), CreateEventForm(), DURATIONS, pad() (+12 more)

### Community 52 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (40): appRoot, nextConfig, workspaceRoot, { databaseUrl, redisUrl }, contentSecurityPolicy(), Env, Header, OAUTH_FORM_ORIGINS (+32 more)

### Community 54 - "link-preview-fetcher.ts"
Cohesion: 0.10
Nodes (32): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariant, MediaVariants (+24 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "shared/package.json"
Cohesion: 0.07
Nodes (34): dependencies, linkifyjs@catalog:, zod@catalog:, description, devDependencies, eslint@catalog:, @types/node@catalog:, typescript@catalog: (+26 more)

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

### Community 61 - "rate-limit.ts"
Cohesion: 0.13
Nodes (21): clearRateLimit(), ensureRedisReady(), getErrorMessage(), isRateLimited(), linkPreviewRateLimit, loginAccountRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit (+13 more)

### Community 62 - "app/layout.tsx"
Cohesion: 0.17
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 63 - "cn"
Cohesion: 0.07
Nodes (42): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+34 more)

### Community 64 - "services/media.ts"
Cohesion: 0.07
Nodes (47): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+39 more)

### Community 65 - "src/auth.ts"
Cohesion: 0.17
Nodes (12): dynamic, GET(), PRIVATE, CommunitiesPage(), dynamic, metadata, AccountRateLimited, githubIPv4Fetch() (+4 more)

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
Cohesion: 0.30
Nodes (8): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView(), lucide-react

### Community 70 - "loadSettings"
Cohesion: 0.17
Nodes (13): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+5 more)

### Community 71 - "community-theme.ts"
Cohesion: 0.21
Nodes (15): Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle() (+7 more)

### Community 72 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 73 - "next-auth"
Cohesion: 0.15
Nodes (13): next-auth@5.0.0-beta.32, dynamic, MyProfilePage(), authConfig, loginHref(), safeCallbackUrl(), config, next-auth (+5 more)

### Community 74 - "AUTH_LIMITS"
Cohesion: 0.15
Nodes (14): @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2, loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength (+6 more)

### Community 75 - "services/mobile-auth.ts"
Cohesion: 0.19
Nodes (21): POST(), apiFail(), apiOk(), ApiResult, hashRefreshToken(), refreshTokenMatches(), refreshTokenSession(), signAccessToken() (+13 more)

### Community 76 - "media.test.ts"
Cohesion: 0.17
Nodes (10): admin(), enqueue, enqueueRelocate, fakeQueue, Kind, renditionKeys(), Row, store (+2 more)

### Community 77 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 78 - "validations/auth.ts"
Cohesion: 0.10
Nodes (26): sendEmailChangeEmail(), lastEmailToken(), makePasswordUser(), message(), parse(), AUTH_LIMITS, ChooseUsernameSchema, ForgotPasswordSchema (+18 more)

### Community 79 - "search/query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 80 - "lib/comments.ts"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 81 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, components, previewComponents, react-markdown, remark-gfm

### Community 82 - "shared/eslint.config.mjs"
Cohesion: 0.25
Nodes (4): eslintConfig, eslint-config-next@^16.5.1, nodeBuiltins, eslint-config-next

### Community 83 - "search-page-client.tsx"
Cohesion: 0.13
Nodes (20): NoResults(), Pagination(), ResultList(), SearchPageClient(), go(), submit(), SORT_ICONS, SORT_LABELS (+12 more)

### Community 84 - "post-card.tsx"
Cohesion: 0.19
Nodes (14): rsvpEventAction(), EventsPanel(), handleRsvp(), announceRsvp(), EventTicket(), PostMediaView(), PostBody(), PostCard() (+6 more)

### Community 85 - "(main)/page.tsx"
Cohesion: 0.29
Nodes (8): MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), getHomeFeed(), getThemePreference()

### Community 86 - "media-worker.ts"
Cohesion: 0.14
Nodes (25): variantKeys(), DataExportJob, enqueueDataExport(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+17 more)

### Community 87 - "media/config.ts"
Cohesion: 0.14
Nodes (15): dynamic, metadata, PrivacySettingsPage(), envNumber(), formatBytes(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError (+7 more)

### Community 88 - "Repository layout"
Cohesion: 0.40
Nodes (4): Commands, Dependencies, Repository layout, Shared code

### Community 92 - "next"
Cohesion: 0.11
Nodes (18): ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata, OnboardingPage() (+10 more)

### Community 94 - "password-reset.ts"
Cohesion: 0.15
Nodes (25): passwordStrengthError(), checkRateLimit(), emailRateLimit, loginRateLimit, BCRYPT_ROUNDS, chooseUsername(), completeOnboarding(), registerUser() (+17 more)

### Community 97 - "[name]/page.tsx"
Cohesion: 0.16
Nodes (15): generateMetadata(), CommunityPage(), dynamic, generateMetadata(), Params, SearchParams, CommunitySettingsPage(), dynamic (+7 more)

### Community 98 - "categories.ts"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 99 - "[name]/moderation/page.tsx"
Cohesion: 0.21
Nodes (10): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), getModeratedCommunity(), getModerationPanel(), db (+2 more)

### Community 100 - "dotenv"
Cohesion: 0.40
Nodes (4): dotenv@^17.2.3, prisma@^7.6.0, dotenv, prisma

### Community 101 - "governance-tab.tsx"
Cohesion: 0.26
Nodes (9): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+1 more)

### Community 102 - "inline-alert.tsx"
Cohesion: 0.24
Nodes (8): resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), State, AlertTone, ICON

### Community 103 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 104 - "mobile-auth/tokens.ts"
Cohesion: 0.29
Nodes (9): AccessClaims, isSessionId(), MobileAuthConfigError, newRefreshToken(), newSession(), SigningKey, signingKeys(), verifyAccessToken() (+1 more)

### Community 105 - "[slug]/page.tsx"
Cohesion: 0.33
Nodes (9): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getBlockedPostAuthor() (+1 more)

### Community 106 - "session-version.ts"
Cohesion: 0.36
Nodes (8): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), sign(), later(), makePasswordUser(), signedInToken()

### Community 107 - "integration/mobile-auth.test.ts"
Cohesion: 0.27
Nodes (6): authAs(), bearer(), ip(), loginInput(), makePasswordUser(), signIn()

### Community 108 - "Mobile sign-in sessions"
Cohesion: 0.22
Nodes (8): Endpoints, Every request, How long sessions last, Keys and rotation, Mobile sign-in sessions, Shared password check, Threat model, Tokens

### Community 109 - "validations/mobile-auth.ts"
Cohesion: 0.31
Nodes (7): deviceNameSchema, MOBILE_AUTH_LIMITS, MOBILE_PLATFORMS, MobileLoginSchema, MobilePlatformName, RefreshTokenSchema, base

### Community 110 - "actions/blocks.ts"
Cohesion: 0.36
Nodes (5): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run()

### Community 111 - "api.ts"
Cohesion: 0.25
Nodes (7): ApiError, ApiErrorCode, MobileLoginResponse, MobileRefreshResponse, MobileTokens, MobileUser, Onboarding

### Community 113 - "respondToInviteAction"
Cohesion: 1.00
Nodes (3): respondToInviteAction(), InviteActions(), respond()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 717 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `Chip`, `Button`, `web/package.json`, `community-page-client.tsx`, `app-shell.tsx`, `services/communities.ts`, `access-log.tsx`, `dependencies`, `auth`, `actions/moderation.ts`, `page-skeletons.tsx`, `react`, `post-card.ts`, `InlineAlert`, `sample-content.ts`, `services/reports.ts`, `photo-lightbox.tsx`, `profile-settings.tsx`, `quick-search.tsx`, `respond.ts`, `actions/settings.ts`, `report-sheet.tsx`, `fixtures.ts`, `app/layout.tsx`, `cn`, `services/media.ts`, `validations/search.ts`, `search.test.ts`, `not-found-view.tsx`, `loadSettings`, `next-auth`, `search-page-client.tsx`, `post-card.tsx`, `(main)/page.tsx`, `[...missing]/page.tsx`, `[name]/page.tsx`, `[name]/moderation/page.tsx`, `governance-tab.tsx`, `inline-alert.tsx`, `[slug]/page.tsx`, `actions/blocks.ts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.08179162609542356 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `Chip`, `community-page-client.tsx`, `app-shell.tsx`, `access-log.tsx`, `actions/moderation.ts`, `page-skeletons.tsx`, `react`, `InlineAlert`, `sample-content.ts`, `photo-lightbox.tsx`, `post-editor.tsx`, `profile-settings.tsx`, `quick-search.tsx`, `media-draft-editor.tsx`, `styleguide-client.tsx`, `report-sheet.tsx`, `cn`, `not-found-view.tsx`, `search-page-client.tsx`, `post-card.tsx`, `next`, `governance-tab.tsx`, `inline-alert.tsx`, `respondToInviteAction`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Should `Button` be split into smaller, more focused modules?**
  _Cohesion score 0.08484848484848485 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Chip`, `Button`, `web/package.json`, `community-page-client.tsx`, `app-shell.tsx`, `access-log.tsx`, `dependencies`, `page-skeletons.tsx`, `post-card.ts`, `post-draft.ts`, `InlineAlert`, `sample-content.ts`, `photo-lightbox.tsx`, `post-editor.tsx`, `profile-settings.tsx`, `quick-search.tsx`, `media-draft-editor.tsx`, `styleguide-client.tsx`, `report-sheet.tsx`, `app/layout.tsx`, `cn`, `services/media.ts`, `community-theme.ts`, `rich-text-content.tsx`, `AUTH_LIMITS`, `search-page-client.tsx`, `post-card.tsx`, `(main)/page.tsx`, `next`, `governance-tab.tsx`, `inline-alert.tsx`, `[slug]/page.tsx`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `web/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._