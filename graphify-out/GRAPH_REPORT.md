# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 275 files · ~132,222 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1735 nodes · 6039 edges · 87 communities (79 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 30 edges (avg confidence: 0.85)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `324aa8d4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- styleguide-client.tsx
- account.ts
- post-editor.tsx
- sample-content.ts
- schema.ts
- post-card.ts
- auth
- dependencies
- storage.ts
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
- Button
- NPM Scripts
- password-strength.ts
- toActionState
- [slug]/page.tsx
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- page-skeletons.tsx
- community-page-client.tsx
- notifications-client.tsx
- react
- actions/moderation.ts
- profile-settings.tsx
- moderation.test.ts
- media-worker.ts
- communities-page-client.tsx
- post-card.tsx
- NotificationsClient
- AGENTS.md
- Chip
- cn
- services/moderation.ts
- upload-client.ts
- processor.ts
- actions/auth.ts
- e2e-tests
- services/posts.ts
- chip.tsx
- create-event-form.tsx
- validations/media.ts
- loadSettings
- services/communities.ts
- fixtures.ts
- login/page.tsx
- env
- lucide-react
- jobs
- app-shell.tsx
- postgres
- ci.yaml
- ioredis
- [name]/moderation/page.tsx
- rate-limit.ts
- next-auth
- post.ts
- repository
- package.json
- sanitizeRichText
- validations.test.ts
- home-page-client.tsx
- rich-text-content.tsx
- profile-settings.tsx
- media-draft-editor.tsx
- format.ts
- pages-preview.tsx
- settings-preview.tsx
- lib/comments.ts
- config.ts
- services/settings.ts
- Media uploads (#31, #100)
- markdown-content.tsx
- preferences-settings.tsx
- normalizeHref
- CreateEventFormProps
- Waiter
- user-profile-client.tsx

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 107 edges
3. `react` - 96 edges
4. `auth` - 65 edges
5. `lucide-react` - 63 edges
6. `next` - 55 edges
7. `Chip()` - 54 edges
8. `ok()` - 53 edges
9. `fail()` - 52 edges
10. `guard()` - 50 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `lastEmailToken()` --indirect_call--> `sendEmailChangeEmail()`  [INFERRED]
  tests/integration/settings.test.ts → src/lib/mail.ts
- `makePost()` --calls--> `createPost()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/posts.ts
- `makeComment()` --calls--> `createComment()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/comments.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (87 total, 8 thin omitted)

### Community 0 - "styleguide-client.tsx"
Cohesion: 0.19
Nodes (17): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), Section(), PALETTE (+9 more)

### Community 1 - "account.ts"
Cohesion: 0.18
Nodes (17): bcryptjs, metadata, StatusCard(), VerifyPage(), deliver(), sendEmailChangeEmail(), sendVerificationEmail(), BCRYPT_ROUNDS (+9 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.16
Nodes (15): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+7 more)

### Community 3 - "sample-content.ts"
Cohesion: 0.08
Nodes (38): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+30 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (24): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isRichTextEmpty(), isSafeHref(), MARK_TYPES (+16 more)

### Community 5 - "post-card.ts"
Cohesion: 0.14
Nodes (16): publicMediaUrl(), displayUrl(), displayVariant(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, sourceKey() (+8 more)

### Community 6 - "auth"
Cohesion: 0.10
Nodes (30): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+22 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (40): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0 (+32 more)

### Community 8 - "storage.ts"
Cohesion: 0.20
Nodes (14): { config, s3 }, origins, clients(), deleteKeys(), deleteRenditions(), deleteUploads(), globalForMedia, headUpload() (+6 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.07
Nodes (29): eslintConfig, devDependencies, eslint@^9, eslint-config-next@^16.5.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6 (+21 more)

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
Cohesion: 0.15
Nodes (20): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), UploadState, draftProblem() (+12 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "Button"
Cohesion: 0.10
Nodes (24): ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, VerifyEmailPage(), AuthShell(), ResendVerification() (+16 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "password-strength.ts"
Cohesion: 0.26
Nodes (10): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+2 more)

### Community 22 - "toActionState"
Cohesion: 0.16
Nodes (24): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), MainLayout() (+16 more)

### Community 23 - "[slug]/page.tsx"
Cohesion: 0.15
Nodes (17): checkUsernameAvailability(), dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params (+9 more)

### Community 27 - "page-skeletons.tsx"
Cohesion: 0.22
Nodes (19): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), CommentSkeleton() (+11 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.12
Nodes (15): CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle, Moderator (+7 more)

### Community 29 - "notifications-client.tsx"
Cohesion: 0.21
Nodes (10): EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, Message(), Notification (+2 more)

### Community 30 - "react"
Cohesion: 0.16
Nodes (18): react, SHOWCASE, Logo(), LogoMark(), ACTIONS, DAY, FALLBACK, Group (+10 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (35): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), muteUserAction() (+27 more)

### Community 32 - "profile-settings.tsx"
Cohesion: 0.19
Nodes (10): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+2 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.14
Nodes (30): vitest, adapter, globalForPrisma, pool, prisma, createCommunity(), getPost(), setup() (+22 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.19
Nodes (13): sharp@^0.35.6, sharp, enqueueProcessMedia(), globalForQueue, MEDIA_QUEUE, MediaJobName, mediaQueue(), ProcessMediaJob (+5 more)

### Community 35 - "communities-page-client.tsx"
Cohesion: 0.12
Nodes (19): SettingsLayout(), CommunitiesPageClient(), CommunityItem, SORTERS, View, toCommunityName(), RulesSettingsClientProps, RoutedSettingsShell() (+11 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.12
Nodes (19): deletePostAction(), CommentBody(), CommentItem(), useThread(), EventsPanel(), handleRsvp(), MarkdownContent(), announceRsvp() (+11 more)

### Community 37 - "NotificationsClient"
Cohesion: 0.23
Nodes (14): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), matches(), NotificationsClient(), markAllRead() (+6 more)

### Community 39 - "Chip"
Cohesion: 0.10
Nodes (50): class-variance-authority, Comment, CommentsTab(), CommentsTabProps, ModLogTab(), NoPermission(), UserAvatar(), Comment (+42 more)

### Community 41 - "cn"
Cohesion: 0.07
Nodes (39): radix-ui, CommentComposer(), Ctx, MAX_INDENT, ThreadContext, InviteUserFormProps, EditableRule, RulesEditor() (+31 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.14
Nodes (43): ModerationResult, NOT_SIGNED_IN, reportComment(), leaveCommunity(), respondToInvite(), applyProfileImages(), completeUpload(), createUpload() (+35 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.21
Nodes (17): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), useMediaUploads(), putFile() (+9 more)

### Community 44 - "processor.ts"
Cohesion: 0.20
Nodes (13): isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime(), MediaRejectedError, ProcessedImage, ProcessedRendition (+5 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.16
Nodes (18): completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), setPasswordAction() (+10 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.07
Nodes (45): createEventAction(), EventActionResult, rsvpEventAction(), CreatePostState, PostActionResult, updatePostAction(), votePostAction(), Params (+37 more)

### Community 48 - "chip.tsx"
Cohesion: 0.20
Nodes (16): CommunityTheme(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+8 more)

### Community 49 - "create-event-form.tsx"
Cohesion: 0.22
Nodes (12): addHours(), combine(), CreateEventForm(), DURATIONS, pad(), toDateValue(), EventTicket(), MONTH (+4 more)

### Community 50 - "validations/media.ts"
Cohesion: 0.15
Nodes (16): IN_FLIGHT, STATUS_SELECT, StatusRow, ApplyProfileImagesSchema, CreateUploadSchema, isPurposeEnabled(), MEDIA_KINDS, MEDIA_PURPOSES (+8 more)

### Community 51 - "loadSettings"
Cohesion: 0.18
Nodes (13): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, ProfileSettingsPage(), AccountSettings() (+5 more)

### Community 52 - "services/communities.ts"
Cohesion: 0.08
Nodes (38): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+30 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "login/page.tsx"
Cohesion: 0.52
Nodes (4): LoginPage(), metadata, loginHref(), safeCallbackUrl()

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "lucide-react"
Cohesion: 0.15
Nodes (31): lucide-react, next, SetPasswordPage(), metadata, RegisterPage(), LoginForm(), GithubIcon(), OAuthButtons() (+23 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "app-shell.tsx"
Cohesion: 0.10
Nodes (30): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+22 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 62 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 63 - "rate-limit.ts"
Cohesion: 0.23
Nodes (9): checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), loginRateLimit, logRedisUnavailableOnce(), redisClient, registerRateLimit (+1 more)

### Community 64 - "next-auth"
Cohesion: 0.20
Nodes (9): next-auth@5.0.0-beta.32, next-auth, authConfig, config, next-auth, next-auth/jwt, JWT, Session (+1 more)

### Community 65 - "post.ts"
Cohesion: 0.24
Nodes (12): blocksText(), blockText(), inlineText(), toPlainText(), RichTextBlock, RichTextInline, BodyFields, CreatePostSchema (+4 more)

### Community 66 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 67 - "package.json"
Cohesion: 0.06
Nodes (31): author, bugs, url, clsx@^2.1.1, nodemailer@^10.6.5, @prisma/client@^7.6.0, tailwind-merge@^3.5.0, @tiptap/extension-superscript@3.34.0 (+23 more)

### Community 68 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 69 - "validations.test.ts"
Cohesion: 0.18
Nodes (12): zod, OnboardingSchema, passwordSchema(), RegisterSchema, SetPasswordSchema, usernameSchema, AddRuleSchema, COMMUNITY_LIMITS (+4 more)

### Community 70 - "home-page-client.tsx"
Cohesion: 0.23
Nodes (9): FeedPost, FeedSort, HomePageClient(), JoinedCommunity, PostComposer(), SORT_OPTIONS, UpcomingEvents(), useComposeRequest() (+1 more)

### Community 71 - "rich-text-content.tsx"
Cohesion: 0.30
Nodes (9): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+1 more)

### Community 72 - "profile-settings.tsx"
Cohesion: 0.23
Nodes (13): applyProfileImagesAction(), ACCEPT, ImagesCard(), pick(), save(), ProfileSettingsData, SaveStep, STEP_LABEL (+5 more)

### Community 73 - "media-draft-editor.tsx"
Cohesion: 0.27
Nodes (12): CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), Popover() (+4 more)

### Community 74 - "format.ts"
Cohesion: 0.23
Nodes (8): FULL, RelativeTime(), AGE_BUCKETS, formatRelativeDate(), groupByAge(), MONTH_YEAR, SHORT_DATE, NOW

### Community 75 - "pages-preview.tsx"
Cohesion: 0.22
Nodes (9): COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c(), SKELETONS (+1 more)

### Community 76 - "settings-preview.tsx"
Cohesion: 0.25
Nodes (8): dynamic, metadata, PrivacySettingsPage(), MOCK, SettingsPreview(), PrivacySettings(), SettingsSection, AccountSettings

### Community 77 - "lib/comments.ts"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 78 - "config.ts"
Cohesion: 0.21
Nodes (10): env(), getMediaConfig(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, MediaStorageConfig, REQUIRED (+2 more)

### Community 79 - "services/settings.ts"
Cohesion: 0.36
Nodes (8): emailChangeIdentifier(), ChangePasswordSchema, EmailChangeSchema, PreferencesSchema, ProfileSettingsSchema, SETTINGS_LIMITS, ThemePreference, THEMES

### Community 80 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Cleanup, Flow, Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 81 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.43
Nodes (5): dynamic, metadata, PreferencesSettingsPage(), PreferencesSettings(), ThemeSwitch()

### Community 83 - "normalizeHref"
Cohesion: 0.40
Nodes (4): LinkPopover(), apply(), normalizeHref(), PostMediaInputSchema

### Community 86 - "user-profile-client.tsx"
Cohesion: 0.12
Nodes (35): dynamic, GlobalModerationPage(), AuthPrompt(), BrandPanel(), CommentThread(), AboutColumn(), CommunityAvatar(), CommunityCard() (+27 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 475 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `lucide-react` to `account.ts`, `sample-content.ts`, `auth`, `dependencies`, `Button`, `toActionState`, `[slug]/page.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `react`, `profile-settings.tsx`, `communities-page-client.tsx`, `post-card.tsx`, `NotificationsClient`, `Chip`, `cn`, `services/moderation.ts`, `upload-client.ts`, `actions/auth.ts`, `services/posts.ts`, `loadSettings`, `services/communities.ts`, `fixtures.ts`, `login/page.tsx`, `app-shell.tsx`, `[name]/moderation/page.tsx`, `package.json`, `home-page-client.tsx`, `profile-settings.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `sample-content.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08309178743961353 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `styleguide-client.tsx`, `post-editor.tsx`, `sample-content.ts`, `Button`, `page-skeletons.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `react`, `actions/moderation.ts`, `profile-settings.tsx`, `communities-page-client.tsx`, `post-card.tsx`, `Chip`, `services/moderation.ts`, `chip.tsx`, `create-event-form.tsx`, `lucide-react`, `app-shell.tsx`, `home-page-client.tsx`, `rich-text-content.tsx`, `media-draft-editor.tsx`, `markdown-content.tsx`, `preferences-settings.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08172043010752689 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `styleguide-client.tsx`, `post-editor.tsx`, `sample-content.ts`, `dependencies`, `post-draft.ts`, `Button`, `password-strength.ts`, `toActionState`, `[slug]/page.tsx`, `page-skeletons.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `profile-settings.tsx`, `communities-page-client.tsx`, `post-card.tsx`, `Chip`, `cn`, `upload-client.ts`, `chip.tsx`, `create-event-form.tsx`, `lucide-react`, `app-shell.tsx`, `package.json`, `home-page-client.tsx`, `rich-text-content.tsx`, `profile-settings.tsx`, `media-draft-editor.tsx`, `pages-preview.tsx`, `settings-preview.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `post-card.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14 - nodes in this community are weakly interconnected._