# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 385 files · ~197,936 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2426 nodes · 8850 edges · 104 communities (89 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 66 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `87cb0957`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lucide-react
- Chip
- services/evidence.ts
- link-previews.test.ts
- schema.ts
- InlineAlert
- page-skeletons.tsx
- dependencies
- services/search.ts
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- cn
- ER: Communities & Moderation
- fail
- ER: Auth & User Profiles
- app-shell.tsx
- NPM Scripts
- post-media.tsx
- services/communities.ts
- react
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- editor-preview.tsx
- integration/data-export.test.ts
- prisma.ts
- services/events.ts
- Button
- safe-fetch.ts
- media.test.ts
- link-preview-fetcher.ts
- styleguide-client.tsx
- search/query.ts
- post-draft.ts
- AGENTS.md
- validations/media.ts
- validations/search.ts
- notifications-client.tsx
- upload-client.ts
- actions/media.ts
- link-preview-fetcher.ts
- e2e-tests
- community-page-client.tsx
- Field
- media.test.ts
- data-export.ts
- rich-text-content.tsx
- session-version.test.ts
- fixtures.ts
- collect.ts
- env
- package.json
- jobs
- community-theme.ts
- postgres
- ci.yaml
- services/notifications.ts
- sanitizeRichText
- media-draft-editor.tsx
- invalid
- services/posts.ts
- post-editor.tsx
- lib/comments.ts
- profile-settings.tsx
- report-sheet.tsx
- app/layout.tsx
- cn
- login-form.tsx
- actions/auth.ts
- services/reports.ts
- services/media.ts
- media-worker.ts
- ok
- services/settings.ts
- ResendVerification
- [slug]/page.tsx
- [...missing]/page.tsx
- preferences-settings.tsx
- health.ts
- PostPreview
- CreateEventFormProps
- services/media.ts
- tailwind-merge
- @tiptap/core
- ErrorView
- @tiptap/extension-superscript
- repository
- password-reset.test.ts
- password-strength.ts
- ioredis
- format.ts
- AuthShell
- overrides
- post-card.ts
- prisma/seed.ts
- clsx
- tw-animate-css@^1.4.0
- @tiptap/starter-kit
- @zxcvbn-ts/core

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
- `Flow` --references--> `mediaQuota()`  [INFERRED]
  docs/media/README.md → src/lib/media/config.ts
- `Flow` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/evidence.ts
- `Flow` --references--> `unblockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/evidence.ts
- `Flow` --references--> `archiveEvidence()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (104 total, 15 thin omitted)

### Community 0 - "lucide-react"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 1 - "Chip"
Cohesion: 0.08
Nodes (67): class-variance-authority, dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps, ModLogTab() (+59 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.05
Nodes (71): Evidence and retention, blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction() (+63 more)

### Community 3 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 4 - "schema.ts"
Cohesion: 0.06
Nodes (45): readBody(), postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, autolinkDoc(), linkify(), visit() (+37 more)

### Community 5 - "InlineAlert"
Cohesion: 0.15
Nodes (26): registerAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), GithubIcon(), OAuthButtons(), LEVELS, PasswordInput() (+18 more)

### Community 6 - "page-skeletons.tsx"
Cohesion: 0.16
Nodes (24): getRemovedPostMediaAction(), CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading() (+16 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, file-type@^22.3.0, lucide-react@^1.7.0 (+27 more)

### Community 8 - "services/search.ts"
Cohesion: 0.10
Nodes (38): parseHighlight(), communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities() (+30 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (25): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+17 more)

### Community 10 - "shadcn Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "cn"
Cohesion: 0.06
Nodes (66): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+58 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "fail"
Cohesion: 0.09
Nodes (70): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+62 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "app-shell.tsx"
Cohesion: 0.17
Nodes (23): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+15 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "post-media.tsx"
Cohesion: 0.11
Nodes (20): Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout, PhotoViewerPost (+12 more)

### Community 22 - "services/communities.ts"
Cohesion: 0.05
Nodes (69): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+61 more)

### Community 23 - "react"
Cohesion: 0.09
Nodes (29): react, SettingsLayout(), dynamic, findUser, generateMetadata(), Params, UserProfilePage(), MOCK (+21 more)

### Community 27 - "editor-preview.tsx"
Cohesion: 0.10
Nodes (31): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+23 more)

### Community 28 - "integration/data-export.test.ts"
Cohesion: 0.11
Nodes (14): DATA_EXPORT_LIMITS, dataExportKey(), EXPORT_FILES, exportReadme(), MEDIA_FOLDER, CentralEntry, deflate, dosDateTime() (+6 more)

### Community 29 - "prisma.ts"
Cohesion: 0.18
Nodes (12): vitest, adapter, globalForPrisma, pool, prisma, communityNames(), ip(), post() (+4 more)

### Community 30 - "services/events.ts"
Cohesion: 0.15
Nodes (13): EventActionResult, rsvpEventAction(), votePostAction(), metadata, Params, PostRedirectPage(), NO_USER, announcementBody() (+5 more)

### Community 31 - "Button"
Cohesion: 0.07
Nodes (44): lucide-react, next, metadata, BlockButton(), BlockedNotice(), CommunitiesPageClient(), CommunityItem, SORTERS (+36 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "media.test.ts"
Cohesion: 0.16
Nodes (28): reportComment(), setup(), setup(), setup(), invite(), setup(), input(), expectFail() (+20 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.12
Nodes (31): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+23 more)

### Community 36 - "search/query.ts"
Cohesion: 0.38
Nodes (7): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, HighlightSegment, searchTerms(), toPrefixTsQuery(), buildContext()

### Community 37 - "post-draft.ts"
Cohesion: 0.15
Nodes (21): createPostAction(), PostEditorHandle, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem() (+13 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.09
Nodes (26): sharp, mediaIdOfKey(), PUBLIC_DIR, PUBLIC_DIRS, renditionKey(), sourceKey(), detectMime(), ProcessedImage (+18 more)

### Community 41 - "validations/search.ts"
Cohesion: 0.11
Nodes (18): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, ServiceErrorCode (+10 more)

### Community 42 - "notifications-client.tsx"
Cohesion: 0.09
Nodes (28): COMMUNITIES, FeedbackPreview(), SKELETONS, EMPTY, Filter, FILTERS, InviteActions(), Kind (+20 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.17
Nodes (15): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), run(), useMediaUploads(), putFile(), schedule() (+7 more)

### Community 44 - "actions/media.ts"
Cohesion: 0.14
Nodes (18): Result, SIGNED_OUT, ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, queueFetch() (+10 more)

### Community 45 - "link-preview-fetcher.ts"
Cohesion: 0.17
Nodes (19): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, failLinkPreview() (+11 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (58): AuthPrompt(), BrandPanel(), SHOWCASE, Logo(), LogoMark(), AboutColumn(), CommunityComposer(), CommunityEvent (+50 more)

### Community 48 - "Field"
Cohesion: 0.23
Nodes (11): requestPasswordResetAction(), resetPasswordAction(), ForgotPasswordPage(), metadata, metadata, ResetPasswordPage(), ForgotPasswordForm(), handleSubmit() (+3 more)

### Community 49 - "media.test.ts"
Cohesion: 0.16
Nodes (15): expectOk(), makeImageUpload(), deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, goneAvatar(), Kind (+7 more)

### Community 50 - "data-export.ts"
Cohesion: 0.19
Nodes (11): dynamic, GET(), PRIVATE, enqueueDataExport(), DataExportState, DataExportView, FAILURE, getDataExportDownloadUrl() (+3 more)

### Community 51 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 52 - "session-version.test.ts"
Cohesion: 0.36
Nodes (8): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), sign(), later(), makePasswordUser(), signedInToken()

### Community 53 - "fixtures.ts"
Cohesion: 0.05
Nodes (60): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, AccountSettingsPage(), dynamic (+52 more)

### Community 54 - "collect.ts"
Cohesion: 0.23
Nodes (10): APP_URL, CollectedExport, collectUserData(), ExportMediaFile, extension(), largest(), postUrl(), vote() (+2 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (26): author, bugs, url, linkifyjs@4.4.0, next-themes@^0.4.6, @prisma/client@^7.6.0, rate-limiter-flexible@^10.0.1, shadcn@^4.1.1 (+18 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.28
Nodes (10): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+2 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/notifications.ts"
Cohesion: 0.11
Nodes (27): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), dynamic, MyProfilePage() (+19 more)

### Community 62 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.13
Nodes (23): radix-ui, getLinkPreviewAction(), requestLinkPreviewAction(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor() (+15 more)

### Community 64 - "invalid"
Cohesion: 0.20
Nodes (14): Flow, blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), BlockedUser, blockUser(), unblockUser() (+6 more)

### Community 65 - "services/posts.ts"
Cohesion: 0.08
Nodes (52): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), CreatePostState (+44 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.10
Nodes (28): @tiptap/react, applyProfileImagesAction(), BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo() (+20 more)

### Community 67 - "lib/comments.ts"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 68 - "profile-settings.tsx"
Cohesion: 0.18
Nodes (19): cancelEmailChangeAction(), changePasswordAction(), requestDataExportAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId() (+11 more)

### Community 69 - "report-sheet.tsx"
Cohesion: 0.11
Nodes (24): reportAction(), reviewPlatformReportAction(), decide(), Choice, ChoiceStep(), DetailsStep(), submit(), OptionRow() (+16 more)

### Community 70 - "app/layout.tsx"
Cohesion: 0.19
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 71 - "cn"
Cohesion: 0.10
Nodes (33): createEventAction(), useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), ProfilePreview(), Section(), SettingsPreview() (+25 more)

### Community 72 - "login-form.tsx"
Cohesion: 0.48
Nodes (5): loginAction(), LoginForm(), handleSubmit(), useFinishSignIn(), findLoginAccount()

### Community 73 - "actions/auth.ts"
Cohesion: 0.20
Nodes (19): next-auth, checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), loginWithGithub(), logoutAction(), ChooseUsernamePage(), handleSubmit() (+11 more)

### Community 74 - "services/reports.ts"
Cohesion: 0.12
Nodes (21): getReportOptionsAction(), communitySelect, createReport(), getPlatformReports(), getReportOptions(), isCommunityStaff(), itemWhere(), moderatedCommunity() (+13 more)

### Community 75 - "services/media.ts"
Cohesion: 0.11
Nodes (35): Jobs, { config, s3 }, origins, dataExportJobLimits(), envNumber(), getMediaConfig(), variantKeys(), bucketName() (+27 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.20
Nodes (15): bullmq@^6.7.13, bullmq, DataExportJob, enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE (+7 more)

### Community 77 - "ok"
Cohesion: 0.10
Nodes (40): passwordStrengthError(), checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce() (+32 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.11
Nodes (23): zod, ChooseUsernameSchema, ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES (+15 more)

### Community 79 - "ResendVerification"
Cohesion: 0.67
Nodes (4): resendVerificationEmailAction(), VerifyEmailPage(), ResendVerification(), resend()

### Community 80 - "[slug]/page.tsx"
Cohesion: 0.23
Nodes (12): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getBlockedPostAuthor() (+4 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "health.ts"
Cohesion: 0.19
Nodes (8): Health and alerts (#102), dynamic, GET(), sameToken(), isMediaConfigured(), getMediaHealth(), HEALTH_LIMITS, MediaHealth

### Community 84 - "PostPreview"
Cohesion: 1.00
Nodes (3): PostPreview(), ago(), c()

### Community 86 - "services/media.ts"
Cohesion: 0.10
Nodes (28): Access levels, Cleanup, Removed media and evidence (#103), env(), envNumber(), evidenceRetentionDays(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION (+20 more)

### Community 89 - "ErrorView"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 92 - "password-reset.test.ts"
Cohesion: 0.17
Nodes (14): bcryptjs, deliver(), sendDataExportReadyEmail(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), ip(), register() (+6 more)

### Community 93 - "password-strength.ts"
Cohesion: 0.26
Nodes (9): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, SITE_WORDS, userInputWords(), zxcvbn (+1 more)

### Community 95 - "format.ts"
Cohesion: 0.27
Nodes (7): AGE_BUCKETS, formatRelativeDate(), groupByAge(), initialsFrom(), MONTH_YEAR, SHORT_DATE, NOW

### Community 96 - "AuthShell"
Cohesion: 0.15
Nodes (14): ConfirmEmailPage(), metadata, LoginPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage() (+6 more)

### Community 97 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 98 - "post-card.ts"
Cohesion: 0.18
Nodes (18): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), srcSet(), toLinkPreview(), findPostCards(), postCardInclude() (+10 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.15
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 617 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `lucide-react`, `Chip`, `services/evidence.ts`, `InlineAlert`, `dependencies`, `cn`, `fail`, `app-shell.tsx`, `services/communities.ts`, `react`, `editor-preview.tsx`, `services/events.ts`, `styleguide-client.tsx`, `validations/search.ts`, `notifications-client.tsx`, `actions/media.ts`, `community-page-client.tsx`, `Field`, `fixtures.ts`, `package.json`, `services/notifications.ts`, `invalid`, `services/posts.ts`, `profile-settings.tsx`, `report-sheet.tsx`, `app/layout.tsx`, `login-form.tsx`, `actions/auth.ts`, `[slug]/page.tsx`, `[...missing]/page.tsx`, `AuthShell`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.07751937984496124 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Chip`, `services/evidence.ts`, `InlineAlert`, `page-skeletons.tsx`, `dependencies`, `cn`, `app-shell.tsx`, `post-media.tsx`, `editor-preview.tsx`, `Button`, `styleguide-client.tsx`, `search/query.ts`, `post-draft.ts`, `notifications-client.tsx`, `upload-client.ts`, `community-page-client.tsx`, `Field`, `rich-text-content.tsx`, `package.json`, `community-theme.ts`, `media-draft-editor.tsx`, `post-editor.tsx`, `profile-settings.tsx`, `report-sheet.tsx`, `app/layout.tsx`, `cn`, `login-form.tsx`, `actions/auth.ts`, `[slug]/page.tsx`, `password-strength.ts`, `AuthShell`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05025394279604384 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `Chip`, `services/evidence.ts`, `InlineAlert`, `page-skeletons.tsx`, `fail`, `app-shell.tsx`, `post-media.tsx`, `react`, `Button`, `styleguide-client.tsx`, `notifications-client.tsx`, `community-page-client.tsx`, `Field`, `rich-text-content.tsx`, `media-draft-editor.tsx`, `post-editor.tsx`, `report-sheet.tsx`, `app/layout.tsx`, `cn`, `AuthShell`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06298701298701298 - nodes in this community are weakly interconnected._