# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 335 files · ~172,779 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2162 nodes · 7763 edges · 93 communities (78 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `edc824bb`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- Chip
- Input
- services/posts.ts
- schema.ts
- set-password/page.tsx
- styleguide-client.tsx
- dependencies
- services/search.ts
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- post-draft.ts
- ER: Communities & Moderation
- rate-limit.ts
- ER: Auth & User Profiles
- report-summary.tsx
- NPM Scripts
- editor-preview.tsx
- app/layout.tsx
- services/events.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- services/communities.ts
- community-page-client.tsx
- blocks.test.ts
- ok
- services/notifications.ts
- safe-fetch.ts
- media.test.ts
- account.ts
- styleguide-client.tsx
- post-card.tsx
- react
- AGENTS.md
- validations/media.ts
- actions/auth.ts
- services/moderation.ts
- post-editor.tsx
- services/media.ts
- AuthShell
- e2e-tests
- post-card.ts
- search-page-client.tsx
- auth
- media.test.ts
- loadSettings
- prisma.ts
- fixtures.ts
- next
- env
- package.json
- jobs
- Button
- postgres
- ci.yaml
- services/blocks.ts
- link-previews.test.ts
- services/settings.ts
- post.ts
- account-settings.tsx
- PostEditor
- search.test.ts
- actions/settings.ts
- link-preview-fetcher.ts
- media-draft-editor.tsx
- post-media.tsx
- cn
- CreateEventFormProps
- governance-tab.tsx
- services/media.ts
- media-worker.ts
- nodemailer
- react-dom@^19.3.1
- sanitizeRichText
- community-theme.ts
- PostPreview
- preferences-settings.tsx
- bullmq
- @tiptap/react
- tw-animate-css@^1.4.0
- next-auth
- Media uploads (#31, #100)
- @zxcvbn-ts/language-en
- prisma
- repository
- ioredis
- @prisma/client@^7.6.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 169 edges
2. `Button()` - 128 edges
3. `react` - 105 edges
4. `ok()` - 78 edges
5. `fail()` - 75 edges
6. `auth` - 74 edges
7. `lucide-react` - 73 edges
8. `next` - 65 edges
9. `guard()` - 63 edges
10. `Chip()` - 61 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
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

## Communities (93 total, 15 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.10
Nodes (25): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), dynamic, GlobalModerationPage(), submit(), getPlatformModerationOverview(), isGlobalModerator() (+17 more)

### Community 1 - "Chip"
Cohesion: 0.08
Nodes (65): class-variance-authority, removeCommentAction(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, ModLogTab(), NoPermission() (+57 more)

### Community 2 - "Input"
Cohesion: 0.23
Nodes (15): registerAction(), metadata, OnboardingPage(), metadata, RegisterPage(), OnboardingForm(), RegisterForm(), handleSubmit() (+7 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.12
Nodes (31): attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), CommentLocation, deleteComment(), editComment() (+23 more)

### Community 4 - "schema.ts"
Cohesion: 0.07
Nodes (34): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+26 more)

### Community 5 - "set-password/page.tsx"
Cohesion: 0.19
Nodes (17): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), metadata, ResetPasswordPage(), LEVELS, PasswordInput() (+9 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, lucide-react@^1.7.0 (+30 more)

### Community 8 - "services/search.ts"
Cohesion: 0.07
Nodes (58): dynamic, generateMetadata(), SearchPage(), SearchParams, escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight() (+50 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (24): devDependencies, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2, @types/pg@^8.20.0 (+16 more)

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

### Community 15 - "post-draft.ts"
Cohesion: 0.19
Nodes (18): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+10 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "rate-limit.ts"
Cohesion: 0.11
Nodes (19): findLinkPreview(), toLinkPreviewState(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce() (+11 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-summary.tsx"
Cohesion: 0.18
Nodes (11): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, ReportCategoryKey (+3 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.10
Nodes (32): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+24 more)

### Community 22 - "app/layout.tsx"
Cohesion: 0.17
Nodes (12): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+4 more)

### Community 23 - "services/events.ts"
Cohesion: 0.17
Nodes (11): CommunityPage(), dynamic, Params, SearchParams, NO_USER, getCommunityOverview(), announcementBody(), getUpcomingEvents() (+3 more)

### Community 27 - "services/communities.ts"
Cohesion: 0.11
Nodes (31): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+23 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (52): radix-ui, AuthPrompt(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps (+44 more)

### Community 29 - "blocks.test.ts"
Cohesion: 0.15
Nodes (20): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+12 more)

### Community 30 - "ok"
Cohesion: 0.15
Nodes (41): Evidence and retention, Flow, checkRateLimit(), BCRYPT_ROUNDS, blockUser(), createComment(), toggleSaveComment(), createEvent() (+33 more)

### Community 31 - "services/notifications.ts"
Cohesion: 0.17
Nodes (20): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago(), n() (+12 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "media.test.ts"
Cohesion: 0.14
Nodes (34): getModerationPanel(), getPost(), reportComment(), reportPost(), setup(), setup(), setup(), invite() (+26 more)

### Community 34 - "account.ts"
Cohesion: 0.19
Nodes (15): estimatePasswordStrength(), passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn, registerUser(), sendFreshVerificationEmail(), setInitialPassword() (+7 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.15
Nodes (20): useDemoVideoUrl(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), SKELETONS (+12 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.07
Nodes (53): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+45 more)

### Community 37 - "react"
Cohesion: 0.06
Nodes (42): react, SettingsLayout(), MOCK, SettingsPreview(), components, previewComponents, ACTIONS, DAY (+34 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.08
Nodes (20): sharp@^0.35.6, pool, prisma, sharp, detectMime(), ProcessedImage, ProcessedRendition, ApplyProfileImagesSchema (+12 more)

### Community 41 - "actions/auth.ts"
Cohesion: 0.19
Nodes (14): checkUsernameAvailability(), completeOnboardingAction(), loginWithGithub(), logoutAction(), resendVerificationEmailAction(), signIn, signOut, handleSubmit() (+6 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.07
Nodes (73): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+65 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.09
Nodes (35): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+27 more)

### Community 44 - "services/media.ts"
Cohesion: 0.16
Nodes (21): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+13 more)

### Community 45 - "AuthShell"
Cohesion: 0.18
Nodes (13): requestPasswordResetAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, StatusCard(), VerifyPage() (+5 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "post-card.ts"
Cohesion: 0.09
Nodes (27): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+19 more)

### Community 48 - "search-page-client.tsx"
Cohesion: 0.25
Nodes (12): NoResults(), Pagination(), SearchPageClient(), go(), submit(), SORT_ICONS, SORT_LABELS, TYPE_LABELS (+4 more)

### Community 49 - "auth"
Cohesion: 0.08
Nodes (38): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), createEventAction() (+30 more)

### Community 50 - "media.test.ts"
Cohesion: 0.19
Nodes (11): archiveEvidence(), deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, Kind, renditionKeys(), Row (+3 more)

### Community 51 - "loadSettings"
Cohesion: 0.13
Nodes (18): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+10 more)

### Community 52 - "prisma.ts"
Cohesion: 0.11
Nodes (26): bcryptjs, vitest, deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), adapter, globalForPrisma (+18 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (39): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+31 more)

### Community 54 - "next"
Cohesion: 0.18
Nodes (12): next, loginAction(), LoginPage(), metadata, LoginForm(), handleSubmit(), GithubIcon(), OAuthButtons() (+4 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (27): author, bugs, url, @aws-sdk/s3-request-presigner@^3.1188.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @zxcvbn-ts/core@^4.3.0 (+19 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "Button"
Cohesion: 0.08
Nodes (45): lucide-react, metadata, VerifyEmailPage(), ResendVerification(), BlockButton(), CommentComposer(), CreateCommunityForm(), handleSubmit() (+37 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/blocks.ts"
Cohesion: 0.26
Nodes (9): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), BlockedUser, isBlockedBetween(), unblockUser(), BLOCK_LIMITS (+1 more)

### Community 62 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 63 - "services/settings.ts"
Cohesion: 0.18
Nodes (15): zod, emailChangeIdentifier(), parseEmailChangeIdentifier(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema (+7 more)

### Community 64 - "post.ts"
Cohesion: 0.31
Nodes (10): fromPlainText(), PostMediaInput, BodyFields, CommentBodySchema, CreatePostSchema, parseJsonField(), parseMedia(), TitleSchema (+2 more)

### Community 65 - "account-settings.tsx"
Cohesion: 0.27
Nodes (10): AccountSettings(), EmailCard(), cancel(), handleSubmit(), LinkedAccountsCard(), PasswordCard(), handleSubmit(), Props (+2 more)

### Community 66 - "PostEditor"
Cohesion: 0.11
Nodes (24): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+16 more)

### Community 67 - "search.test.ts"
Cohesion: 0.39
Nodes (7): communityNames(), ip(), post(), postTitles(), run(), usernames(), Viewer

### Community 68 - "actions/settings.ts"
Cohesion: 0.15
Nodes (19): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), MainLayout() (+11 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.10
Nodes (30): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, absoluteHttpUrl() (+22 more)

### Community 70 - "media-draft-editor.tsx"
Cohesion: 0.17
Nodes (19): draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+11 more)

### Community 71 - "post-media.tsx"
Cohesion: 0.15
Nodes (16): getRemovedPostMediaAction(), HiddenPhotos(), State, PhotoViewerPost, EXTERNAL, hostOf(), LinkEmbed(), PhotoCarousel() (+8 more)

### Community 72 - "cn"
Cohesion: 0.09
Nodes (42): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+34 more)

### Community 74 - "governance-tab.tsx"
Cohesion: 0.10
Nodes (22): InviteUserForm(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput(), Switch() (+14 more)

### Community 75 - "services/media.ts"
Cohesion: 0.10
Nodes (27): dynamic, GET(), sameToken(), SHA256_PATTERN, env(), envNumber(), evidenceRetentionDays(), formatBytes() (+19 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.16
Nodes (15): getMediaHealth(), HEALTH_LIMITS, MediaHealth, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+7 more)

### Community 79 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 80 - "community-theme.ts"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 81 - "PostPreview"
Cohesion: 1.00
Nodes (3): PostPreview(), ago(), c()

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 86 - "next-auth"
Cohesion: 0.20
Nodes (9): next-auth@5.0.0-beta.32, next-auth, authConfig, config, next-auth, next-auth/jwt, JWT, Session (+1 more)

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.12
Nodes (18): Access levels, Cleanup, Health and alerts (#102), Jobs, Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103) (+10 more)

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 574 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `Chip`, `Input`, `schema.ts`, `set-password/page.tsx`, `styleguide-client.tsx`, `dependencies`, `post-draft.ts`, `editor-preview.tsx`, `app/layout.tsx`, `community-page-client.tsx`, `blocks.test.ts`, `styleguide-client.tsx`, `post-card.tsx`, `post-editor.tsx`, `AuthShell`, `search-page-client.tsx`, `next`, `package.json`, `Button`, `account-settings.tsx`, `PostEditor`, `actions/settings.ts`, `media-draft-editor.tsx`, `post-media.tsx`, `cn`, `governance-tab.tsx`, `community-theme.ts`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0967741935483871 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `Chip`, `PostEditor`, `styleguide-client.tsx`, `post-card.tsx`, `set-password/page.tsx`, `styleguide-client.tsx`, `react`, `media-draft-editor.tsx`, `post-media.tsx`, `governance-tab.tsx`, `services/moderation.ts`, `schema.ts`, `AuthShell`, `Input`, `search-page-client.tsx`, `app/layout.tsx`, `Button`, `community-page-client.tsx`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.0757314974182444 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `services/reports.ts`, `Chip`, `Input`, `set-password/page.tsx`, `dependencies`, `services/search.ts`, `editor-preview.tsx`, `app/layout.tsx`, `services/events.ts`, `services/communities.ts`, `community-page-client.tsx`, `blocks.test.ts`, `services/notifications.ts`, `post-card.tsx`, `react`, `actions/auth.ts`, `services/moderation.ts`, `post-editor.tsx`, `AuthShell`, `search-page-client.tsx`, `auth`, `loadSettings`, `fixtures.ts`, `package.json`, `Button`, `services/blocks.ts`, `account-settings.tsx`, `actions/settings.ts`, `cn`, `governance-tab.tsx`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11666666666666667 - nodes in this community are weakly interconnected._