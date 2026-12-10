# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 273 files · ~130,990 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1732 nodes · 5999 edges · 89 communities (74 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 35 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `db8dee0a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- styleguide-client.tsx
- auth
- post-editor.tsx
- sample-content.ts
- schema.ts
- post-page-client.tsx
- editor-preview.tsx
- dependencies
- account.ts
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- post-draft.ts
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- panel.tsx
- NPM Scripts
- next
- actions/settings.ts
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- toast.tsx
- community-page-client.tsx
- format.ts
- utils.ts
- actions/moderation.ts
- media-processing.test.ts
- moderation.test.ts
- src/auth.ts
- Button
- post-card.tsx
- restrictions-tab.tsx
- AGENTS.md
- validations/media.ts
- toast.tsx
- services/moderation.ts
- upload-client.ts
- storage.ts
- actions/auth.ts
- e2e-tests
- services/posts.ts
- chip.tsx
- overrides
- keys.ts
- loadSettings
- [name]/moderation/page.tsx
- fixtures.ts
- auth-prompt.tsx
- env
- create-event-form.tsx
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- home-page-client.tsx
- [slug]/page.tsx
- rate-limit.ts
- password-strength.ts
- post.ts
- media-draft-editor.tsx
- package.json
- sanitizeRichText
- services/settings.ts
- media-worker.ts
- processor.ts
- pages-preview.tsx
- ioredis
- governance-tab.tsx
- media-setup.ts
- CreateEventFormProps
- Waiter
- services/media.ts
- @aws-sdk/s3-request-presigner
- Media uploads (#31, #100)
- @prisma/client@^7.6.0
- eslint.config.mjs
- @tiptap/core
- markdown-content.tsx
- @tiptap/extension-table
- user-profile-client.tsx
- @tiptap/pm@3.34.0
- @zxcvbn-ts/language-common

## God Nodes (most connected - your core abstractions)
1. `cn()` - 160 edges
2. `Button()` - 103 edges
3. `react` - 94 edges
4. `auth` - 65 edges
5. `lucide-react` - 62 edges
6. `next` - 54 edges
7. `ok()` - 53 edges
8. `fail()` - 52 edges
9. `Chip()` - 52 edges
10. `guard()` - 50 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Storage lifecycle (#103)` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Storage lifecycle (#103)` --references--> `applyProfileImages()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Storage lifecycle (#103)` --references--> `reconcileMediaStorage()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (89 total, 15 thin omitted)

### Community 0 - "styleguide-client.tsx"
Cohesion: 0.16
Nodes (20): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n() (+12 more)

### Community 1 - "auth"
Cohesion: 0.08
Nodes (47): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+39 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.12
Nodes (22): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+14 more)

### Community 3 - "sample-content.ts"
Cohesion: 0.12
Nodes (23): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+15 more)

### Community 4 - "schema.ts"
Cohesion: 0.07
Nodes (33): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), blocksText() (+25 more)

### Community 5 - "post-page-client.tsx"
Cohesion: 0.11
Nodes (22): CommentComposer(), CommentThread(), AboutColumn(), CommunityRule, CommunityRulesCard(), ModLogTab(), ModerationPanel(), PostPageClient() (+14 more)

### Community 6 - "editor-preview.tsx"
Cohesion: 0.17
Nodes (18): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, Section(), EXTERNAL, hostOf() (+10 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (36): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, clsx@^2.1.1, lucide-react@^1.7.0, next@^16.5.1 (+28 more)

### Community 8 - "account.ts"
Cohesion: 0.18
Nodes (16): bcryptjs, deliver(), sendEmailChangeEmail(), sendVerificationEmail(), BCRYPT_ROUNDS, registerUser(), sendFreshVerificationEmail(), generateVerificationToken() (+8 more)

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
Cohesion: 0.22
Nodes (15): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+7 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.15
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "panel.tsx"
Cohesion: 0.11
Nodes (16): EditableRule, RulesEditor(), RulesSettingsClientProps, Comment, Moderator, ModLogEntry, PanelProps, Post (+8 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "next"
Cohesion: 0.12
Nodes (32): next, checkUsernameAvailability(), metadata, OnboardingPage(), metadata, RegisterPage(), LoginForm(), GithubIcon() (+24 more)

### Community 22 - "actions/settings.ts"
Cohesion: 0.24
Nodes (13): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), viewerId(), EmailCard(), cancel() (+5 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.08
Nodes (32): zod, CommunityPage(), dynamic, Params, SearchParams, dynamic, HomePage(), findPostCards() (+24 more)

### Community 27 - "toast.tsx"
Cohesion: 0.22
Nodes (19): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), CommentSkeleton() (+11 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.11
Nodes (19): rsvpEventAction(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle (+11 more)

### Community 29 - "format.ts"
Cohesion: 0.24
Nodes (7): FULL, AGE_BUCKETS, formatRelativeDate(), groupByAge(), MONTH_YEAR, SHORT_DATE, NOW

### Community 30 - "utils.ts"
Cohesion: 0.09
Nodes (38): react, SettingsLayout(), SHOWCASE, ACTIONS, DAY, FALLBACK, Group, ModLogEntry (+30 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (40): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+32 more)

### Community 32 - "media-processing.test.ts"
Cohesion: 0.16
Nodes (9): sharp, mediaIdOfKey(), detectMime(), MediaRejectedError, ProcessedImage, ProcessedRendition, processImage(), MEDIA_RULES (+1 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.12
Nodes (33): vitest, adapter, globalForPrisma, pool, prisma, createComment(), reportComment(), getPlatformModerationOverview() (+25 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.06
Nodes (39): next-auth@5.0.0-beta.32, next-auth, getNotificationsAction(), markAllReadAction(), markReadAction(), body, code, display (+31 more)

### Community 35 - "Button"
Cohesion: 0.13
Nodes (24): lucide-react, ConfirmEmailPage(), metadata, SetPasswordPage(), metadata, VerifyEmailPage(), metadata, StatusCard() (+16 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.10
Nodes (28): UserMenu(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread(), MembershipActions() (+20 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.17
Nodes (33): Comment, CommentsTab(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved(), Post (+25 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.13
Nodes (14): ApplyProfileImagesSchema, CreateUploadInput, CreateUploadSchema, isPurposeEnabled(), MEDIA_KINDS, MEDIA_PURPOSES, MediaKind, MediaRule (+6 more)

### Community 41 - "toast.tsx"
Cohesion: 0.17
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.13
Nodes (48): addRule(), createCommunity(), sendInvite(), createEvent(), toggleRsvp(), applyProfileImages(), completeUpload(), createUpload() (+40 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.14
Nodes (28): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), ACCEPT (+20 more)

### Community 44 - "storage.ts"
Cohesion: 0.23
Nodes (17): getMediaConfig(), Clients, clients(), deleteKeys(), deleteRenditions(), deleteUploads(), globalForMedia, headUpload() (+9 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.18
Nodes (17): completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), signIn (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.13
Nodes (25): Params, PostRedirectPage(), attachPostImages(), checkPostImages(), MediaAttachError, deleteComment(), editComment(), findOwnComment() (+17 more)

### Community 48 - "chip.tsx"
Cohesion: 0.20
Nodes (16): CommunityTheme(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+8 more)

### Community 49 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 50 - "keys.ts"
Cohesion: 0.24
Nodes (12): publicMediaUrl(), displayUrl(), displayVariant(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+4 more)

### Community 51 - "loadSettings"
Cohesion: 0.11
Nodes (24): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+16 more)

### Community 52 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (31): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+23 more)

### Community 54 - "auth-prompt.tsx"
Cohesion: 0.33
Nodes (6): LoginPage(), metadata, Logo(), LogoMark(), loginHref(), safeCallbackUrl()

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "create-event-form.tsx"
Cohesion: 0.14
Nodes (17): radix-ui, addHours(), combine(), CreateEventForm(), DURATIONS, pad(), toDateValue(), LinkPopover() (+9 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.10
Nodes (33): CommunitiesPage(), dynamic, metadata, AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink() (+25 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "home-page-client.tsx"
Cohesion: 0.21
Nodes (9): FeedPost, FeedSort, HomePageClient(), JoinedCommunity, PostComposer(), SORT_OPTIONS, UpcomingEvents(), useComposeRequest() (+1 more)

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.15
Nodes (17): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+9 more)

### Community 63 - "rate-limit.ts"
Cohesion: 0.23
Nodes (9): checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), loginRateLimit, logRedisUnavailableOnce(), redisClient, registerRateLimit (+1 more)

### Community 64 - "password-strength.ts"
Cohesion: 0.25
Nodes (9): setPasswordAction(), handleSubmit(), estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn (+1 more)

### Community 65 - "post.ts"
Cohesion: 0.27
Nodes (10): fromPlainText(), PostMediaInputSchema, BodyFields, COMMENT_LIMITS, CommentBodySchema, CreatePostSchema, parseJsonField(), TitleSchema (+2 more)

### Community 66 - "media-draft-editor.tsx"
Cohesion: 0.33
Nodes (10): apply(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), LocalMediaFile (+2 more)

### Community 67 - "package.json"
Cohesion: 0.07
Nodes (27): author, bugs, url, class-variance-authority@^0.7.1, file-type@^22.3.0, tailwind-merge@^3.5.0, @tiptap/extension-superscript@3.34.0, @tiptap/extensions@3.34.0 (+19 more)

### Community 68 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 69 - "services/settings.ts"
Cohesion: 0.22
Nodes (14): updateThemeAction(), MainLayout(), ThemePreferenceSync(), countUnreadNotifications(), asTheme(), emailChangeIdentifier(), getThemePreference(), ChangePasswordSchema (+6 more)

### Community 70 - "media-worker.ts"
Cohesion: 0.31
Nodes (9): enqueueProcessMedia(), globalForQueue, MEDIA_QUEUE, MediaJobName, mediaQueue(), ProcessMediaJob, redisConnection(), concurrency (+1 more)

### Community 71 - "processor.ts"
Cohesion: 0.36
Nodes (7): isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia(), processMedia(), putRendition()

### Community 72 - "pages-preview.tsx"
Cohesion: 0.29
Nodes (7): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, MOCK_PHOTOS, SAMPLE_DOC

### Community 74 - "governance-tab.tsx"
Cohesion: 0.24
Nodes (9): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+1 more)

### Community 78 - "services/media.ts"
Cohesion: 0.15
Nodes (11): env(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, MediaStorageConfig, REQUIRED, UPLOAD_URL_TTL_SECONDS (+3 more)

### Community 80 - "Media uploads (#31, #100)"
Cohesion: 0.14
Nodes (13): Cleanup, Flow, Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+5 more)

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 84 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 86 - "user-profile-client.tsx"
Cohesion: 0.13
Nodes (28): dynamic, GlobalModerationPage(), AuthPrompt(), BrandPanel(), CommunityAvatar(), CommunityCard(), CommunityCardData, JoinButton() (+20 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 475 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `auth`, `sample-content.ts`, `post-page-client.tsx`, `dependencies`, `panel.tsx`, `actions/settings.ts`, `services/communities.ts`, `community-page-client.tsx`, `utils.ts`, `actions/moderation.ts`, `src/auth.ts`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `upload-client.ts`, `actions/auth.ts`, `services/posts.ts`, `loadSettings`, `[name]/moderation/page.tsx`, `fixtures.ts`, `auth-prompt.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `package.json`, `governance-tab.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `auth` be split into smaller, more focused modules?**
  _Cohesion score 0.08220211161387632 - nodes in this community are weakly interconnected._
- **Why does `react` connect `utils.ts` to `styleguide-client.tsx`, `post-editor.tsx`, `schema.ts`, `post-page-client.tsx`, `editor-preview.tsx`, `dependencies`, `post-draft.ts`, `panel.tsx`, `next`, `toast.tsx`, `community-page-client.tsx`, `src/auth.ts`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `toast.tsx`, `upload-client.ts`, `chip.tsx`, `loadSettings`, `auth-prompt.tsx`, `create-event-form.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `media-draft-editor.tsx`, `package.json`, `services/settings.ts`, `pages-preview.tsx`, `governance-tab.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `post-editor.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12169312169312169 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `utils.ts` to `styleguide-client.tsx`, `post-editor.tsx`, `schema.ts`, `post-page-client.tsx`, `editor-preview.tsx`, `panel.tsx`, `next`, `toast.tsx`, `community-page-client.tsx`, `actions/moderation.ts`, `src/auth.ts`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `toast.tsx`, `chip.tsx`, `loadSettings`, `auth-prompt.tsx`, `create-event-form.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `media-draft-editor.tsx`, `governance-tab.tsx`, `markdown-content.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `sample-content.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12315270935960591 - nodes in this community are weakly interconnected._