# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 271 files · ~129,103 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1721 nodes · 5964 edges · 97 communities (80 shown, 17 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.85)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `591c1fed`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- postPath
- services/communities.ts
- post-editor.tsx
- sample-content.ts
- schema.ts
- src/auth.ts
- comment-thread.tsx
- dependencies
- media-draft-editor.tsx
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
- account-settings.tsx
- services/settings.ts
- services/events.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- toast.tsx
- utils.ts
- format.ts
- cn
- actions/moderation.ts
- toast.tsx
- moderation.test.ts
- notifications-client.tsx
- Button
- post-card.tsx
- restrictions-tab.tsx
- AGENTS.md
- keys.ts
- community-page-client.tsx
- services/moderation.ts
- upload-client.ts
- processor.ts
- actions/auth.ts
- e2e-tests
- services/posts.ts
- chip.tsx
- repository
- overrides
- loadSettings
- [name]/moderation/page.tsx
- fixtures.ts
- next
- env
- create-event-form.tsx
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- home-page-client.tsx
- [slug]/page.tsx
- account.ts
- next-auth.d.ts
- post.ts
- rich-text-content.tsx
- package.json
- sanitizeRichText
- (main)/layout.tsx
- media-worker.ts
- toActionState
- profile-settings.tsx
- link-popover.tsx
- RestrictionsTab
- addRuleAction
- [username]/page.tsx
- media.test.ts
- services/media.ts
- dropdown-menu.tsx
- Media uploads (#31, #100)
- media-setup.ts
- eslint.config.mjs
- communities/page.tsx
- markdown-content.tsx
- CreateEventFormProps
- respondToInviteAction
- clsx
- react-dom@^19.3.1
- tailwind-merge
- @tiptap/core
- @tiptap/extension-table
- @tiptap/extensions
- @tiptap/pm@3.34.0
- @tiptap/react
- @tiptap/starter-kit
- tw-animate-css@^1.4.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 160 edges
2. `Button()` - 103 edges
3. `react` - 94 edges
4. `auth` - 65 edges
5. `lucide-react` - 62 edges
6. `next` - 54 edges
7. `ok()` - 53 edges
8. `Chip()` - 52 edges
9. `fail()` - 52 edges
10. `guard()` - 50 edges

## Surprising Connections (you probably didn't know these)
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `lastEmailToken()` --indirect_call--> `sendEmailChangeEmail()`  [INFERRED]
  tests/integration/settings.test.ts → src/lib/mail.ts
- `makeCommunity()` --calls--> `createCommunity()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/communities.ts
- `invite()` --calls--> `sendInvite()`  [EXTRACTED]
  tests/integration/communities.test.ts → src/lib/services/communities.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (97 total, 17 thin omitted)

### Community 0 - "postPath"
Cohesion: 0.47
Nodes (5): votePostAction(), Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 1 - "services/communities.ts"
Cohesion: 0.20
Nodes (14): CommunityActionResult, addRule(), canEditRules(), createCommunity(), getCommunityIdByName(), getCommunityRules(), getRulesSettings(), isMember() (+6 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.18
Nodes (13): PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), TableTools(), action(), Toolbar() (+5 more)

### Community 3 - "sample-content.ts"
Cohesion: 0.09
Nodes (36): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+28 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (23): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isRichTextEmpty(), isSafeHref(), MARK_TYPES (+15 more)

### Community 5 - "src/auth.ts"
Cohesion: 0.19
Nodes (9): CommunitySettingsPage(), dynamic, Params, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+1 more)

### Community 6 - "comment-thread.tsx"
Cohesion: 0.15
Nodes (16): deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction(), CommentBody(), CommentItem() (+8 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (33): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, file-type@^22.3.0, lucide-react@^1.7.0, next@^16.5.1 (+25 more)

### Community 8 - "media-draft-editor.tsx"
Cohesion: 0.15
Nodes (19): SettingsLayout(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), CarouselArrow() (+11 more)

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
Cohesion: 0.14
Nodes (22): createPostAction(), Field, PostEditorProps, handleEditSubmit(), Status, usePostComposer(), reset(), submit() (+14 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "panel.tsx"
Cohesion: 0.15
Nodes (13): ModLogTab(), Comment, ModerationPanel(), Moderator, ModLogEntry, PanelProps, Post, Report (+5 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "account-settings.tsx"
Cohesion: 0.15
Nodes (31): next-auth, SetPasswordPage(), LoginForm(), GithubIcon(), OAuthButtons(), OnboardingForm(), LEVELS, PasswordInput() (+23 more)

### Community 22 - "services/settings.ts"
Cohesion: 0.19
Nodes (20): bcryptjs, deliver(), sendEmailChangeEmail(), sendVerificationEmail(), invalid(), isUniqueViolation(), asTheme(), cancelEmailChange() (+12 more)

### Community 23 - "services/events.ts"
Cohesion: 0.18
Nodes (12): EventActionResult, CommunityPage(), dynamic, Params, SearchParams, getCommunityOverview(), announcementBody(), createEvent() (+4 more)

### Community 27 - "toast.tsx"
Cohesion: 0.06
Nodes (53): useDemoVideoUrl(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago() (+45 more)

### Community 28 - "utils.ts"
Cohesion: 0.13
Nodes (33): dynamic, GlobalModerationPage(), AboutColumn(), CommunityAvatar(), CommunityCard(), CommunityCardData, CommunityRule, CommunityRulesCard() (+25 more)

### Community 29 - "format.ts"
Cohesion: 0.13
Nodes (15): EMPTY, Filter, FILTERS, Kind, KINDS, Message(), Notification, FULL (+7 more)

### Community 30 - "cn"
Cohesion: 0.12
Nodes (23): react, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, Spoiler() (+15 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.13
Nodes (37): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+29 more)

### Community 32 - "toast.tsx"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.16
Nodes (26): vitest, adapter, globalForPrisma, pool, prisma, getPost(), setup(), setup() (+18 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.24
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), auth, matches(), NotificationsClient() (+7 more)

### Community 35 - "Button"
Cohesion: 0.16
Nodes (14): lucide-react, EditableRule, RulesSettingsClient(), RulesSettingsClientProps, MONTH, TIME, WEEKDAY, Button() (+6 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.18
Nodes (15): rsvpEventAction(), deletePostAction(), updatePostAction(), EventsPanel(), handleRsvp(), MarkdownContent(), announceRsvp(), PostBody() (+7 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.11
Nodes (42): removeCommentAction(), RulesEditor(), handleDelete(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, NoPermission() (+34 more)

### Community 39 - "keys.ts"
Cohesion: 0.13
Nodes (19): publicMediaUrl(), displayUrl(), displayVariant(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, sourceKey() (+11 more)

### Community 41 - "community-page-client.tsx"
Cohesion: 0.11
Nodes (19): joinCommunityAction(), leaveCommunityAction(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost (+11 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.22
Nodes (30): reportComment(), toggleSaveComment(), leaveCommunity(), respondToInvite(), assignModerator(), deleteCommunity(), deleteRule(), findPendingReport() (+22 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.15
Nodes (20): Security model, completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), putFile() (+12 more)

### Community 44 - "processor.ts"
Cohesion: 0.18
Nodes (21): isScannerEnabled(), scanBuffer(), ScanResult, getMediaConfig(), renditionKey(), failMedia(), processMedia(), Clients (+13 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.12
Nodes (24): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction() (+16 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.08
Nodes (44): CommentActionResult, CreatePostState, PostActionResult, findPostCards(), NO_USER, postCardInclude(), PostCardRow, toPostCardData() (+36 more)

### Community 48 - "chip.tsx"
Cohesion: 0.20
Nodes (16): CommunityTheme(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+8 more)

### Community 49 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 50 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 51 - "loadSettings"
Cohesion: 0.12
Nodes (19): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+11 more)

### Community 52 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "next"
Cohesion: 0.11
Nodes (24): next, radix-ui, ConfirmEmailPage(), metadata, LoginPage(), metadata, metadata, OnboardingPage() (+16 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "create-event-form.tsx"
Cohesion: 0.17
Nodes (19): createCommentAction(), createCommunityAction(), createEventAction(), CommentComposer(), submit(), CreateCommunityForm(), handleSubmit(), nameProblem() (+11 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.13
Nodes (26): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+18 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "home-page-client.tsx"
Cohesion: 0.21
Nodes (14): UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort, JoinedCommunity, PostComposer(), SORT_OPTIONS (+6 more)

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 63 - "account.ts"
Cohesion: 0.06
Nodes (41): ioredis@^5.10.1, ioredis, zod, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+33 more)

### Community 64 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 65 - "post.ts"
Cohesion: 0.26
Nodes (12): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, CommentBodySchema, CreatePostSchema (+4 more)

### Community 66 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextBlock (+2 more)

### Community 67 - "package.json"
Cohesion: 0.09
Nodes (22): author, bugs, url, class-variance-authority@^0.7.1, @prisma/client@^7.6.0, @tiptap/extension-superscript@3.34.0, @zxcvbn-ts/language-en@^4.1.2, description (+14 more)

### Community 68 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 69 - "(main)/layout.tsx"
Cohesion: 0.29
Nodes (8): MainLayout(), dynamic, HomePage(), HomePageClient(), UpcomingEvents(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications()

### Community 70 - "media-worker.ts"
Cohesion: 0.20
Nodes (13): Cleanup, bullmq, enqueueProcessMedia(), globalForQueue, MEDIA_QUEUE, MediaJobName, mediaQueue(), ProcessMediaJob (+5 more)

### Community 71 - "toActionState"
Cohesion: 0.27
Nodes (14): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), EmailCard() (+6 more)

### Community 72 - "profile-settings.tsx"
Cohesion: 0.23
Nodes (13): applyProfileImagesAction(), ACCEPT, ImagesCard(), pick(), save(), ProfileSettingsData, SaveStep, STEP_LABEL (+5 more)

### Community 73 - "link-popover.tsx"
Cohesion: 0.26
Nodes (8): draftMedia(), LinkPopover(), apply(), Popover(), PopoverContent(), PopoverTrigger(), normalizeHref(), PostMediaInputSchema

### Community 74 - "RestrictionsTab"
Cohesion: 0.29
Nodes (10): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, RestrictionsTab(), handleAdd(), handleRevoke(), HandleInput() (+2 more)

### Community 75 - "addRuleAction"
Cohesion: 0.40
Nodes (5): addRuleAction(), refreshRules(), reorderRulesAction(), handleAdd(), move()

### Community 76 - "[username]/page.tsx"
Cohesion: 0.31
Nodes (7): dynamic, Params, UserProfilePage(), getJoinedAmong(), findProfileUser(), getUserProfile(), ProfileUser

### Community 77 - "media.test.ts"
Cohesion: 0.24
Nodes (10): applyProfileImages(), completeUpload(), createUpload(), getUploadStatuses(), markFailed(), toStatus(), unavailable(), enqueue (+2 more)

### Community 78 - "services/media.ts"
Cohesion: 0.10
Nodes (22): env(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, MediaStorageConfig, REQUIRED, UPLOAD_URL_TTL_SECONDS (+14 more)

### Community 79 - "dropdown-menu.tsx"
Cohesion: 0.18
Nodes (6): DropdownMenuCheckboxItem(), DropdownMenuLabel(), DropdownMenuRadioItem(), DropdownMenuShortcut(), DropdownMenuSubContent(), DropdownMenuSubTrigger()

### Community 80 - "Media uploads (#31, #100)"
Cohesion: 0.29
Nodes (6): Flow, Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Storage layout

### Community 81 - "media-setup.ts"
Cohesion: 0.29
Nodes (4): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 86 - "respondToInviteAction"
Cohesion: 1.00
Nodes (3): respondToInviteAction(), InviteActions(), respond()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 470 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `cn` to `post-editor.tsx`, `comment-thread.tsx`, `media-draft-editor.tsx`, `post-draft.ts`, `panel.tsx`, `account-settings.tsx`, `toast.tsx`, `utils.ts`, `format.ts`, `actions/moderation.ts`, `toast.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `community-page-client.tsx`, `chip.tsx`, `next`, `create-event-form.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `rich-text-content.tsx`, `link-popover.tsx`, `RestrictionsTab`, `dropdown-menu.tsx`, `markdown-content.tsx`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `sample-content.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08668076109936575 - nodes in this community are weakly interconnected._
- **Why does `react` connect `cn` to `post-editor.tsx`, `sample-content.ts`, `comment-thread.tsx`, `dependencies`, `media-draft-editor.tsx`, `post-draft.ts`, `panel.tsx`, `account-settings.tsx`, `toast.tsx`, `utils.ts`, `format.ts`, `actions/moderation.ts`, `toast.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `community-page-client.tsx`, `upload-client.ts`, `actions/auth.ts`, `chip.tsx`, `loadSettings`, `next`, `create-event-form.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `rich-text-content.tsx`, `package.json`, `(main)/layout.tsx`, `profile-settings.tsx`, `link-popover.tsx`, `RestrictionsTab`, `dropdown-menu.tsx`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08275862068965517 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `postPath`, `services/communities.ts`, `sample-content.ts`, `src/auth.ts`, `comment-thread.tsx`, `dependencies`, `media-draft-editor.tsx`, `account-settings.tsx`, `services/events.ts`, `utils.ts`, `format.ts`, `actions/moderation.ts`, `toast.tsx`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `community-page-client.tsx`, `upload-client.ts`, `actions/auth.ts`, `services/posts.ts`, `loadSettings`, `[name]/moderation/page.tsx`, `fixtures.ts`, `create-event-form.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `package.json`, `toActionState`, `profile-settings.tsx`, `[username]/page.tsx`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `comment-thread.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14624505928853754 - nodes in this community are weakly interconnected._