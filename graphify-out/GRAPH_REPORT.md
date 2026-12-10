# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 272 files · ~129,182 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1722 nodes · 5969 edges · 78 communities (73 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.85)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `bb2d615c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- styleguide-client.tsx
- result.ts
- post-editor.tsx
- sample-content.ts
- schema.ts
- src/auth.ts
- auth
- dependencies
- CommunityAvatar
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
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- toast.tsx
- community-page-client.tsx
- format.ts
- utils.ts
- actions/moderation.ts
- toast.tsx
- moderation.test.ts
- notifications-client.tsx
- Button
- post-card.tsx
- restrictions-tab.tsx
- AGENTS.md
- reports-tab.tsx
- toast.tsx
- services/moderation.ts
- upload-client.ts
- processor.ts
- Input
- e2e-tests
- services/posts.ts
- chip.tsx
- overrides
- confirm-email/page.tsx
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
- NotificationsPreview
- [slug]/page.tsx
- account.ts
- next-auth.d.ts
- post.ts
- editor-extensions.ts
- sanitizeRichText
- (main)/layout.tsx
- profile-settings.tsx
- link-popover.tsx
- governance-tab.tsx
- services/media.ts
- Media uploads (#31, #100)
- eslint.config.mjs
- communities/page.tsx
- markdown-content.tsx
- Chip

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
- `uploadThrough()` --calls--> `createUpload()`  [EXTRACTED]
  tests/integration/media.test.ts → src/lib/services/media.ts
- `uploadThrough()` --calls--> `completeUpload()`  [EXTRACTED]
  tests/integration/media.test.ts → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (78 total, 5 thin omitted)

### Community 0 - "styleguide-client.tsx"
Cohesion: 0.15
Nodes (21): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago(), c() (+13 more)

### Community 1 - "result.ts"
Cohesion: 0.09
Nodes (29): addRuleAction(), CommunityActionResult, createCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction(), sendInviteAction(), EventActionResult (+21 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.08
Nodes (37): applyProfileImagesAction(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+29 more)

### Community 3 - "sample-content.ts"
Cohesion: 0.07
Nodes (45): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+37 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (27): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), Spoiler() (+19 more)

### Community 5 - "src/auth.ts"
Cohesion: 0.26
Nodes (8): next-auth@5.0.0-beta.32, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 6 - "auth"
Cohesion: 0.18
Nodes (16): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+8 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (39): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, lucide-react@^1.7.0 (+31 more)

### Community 8 - "CommunityAvatar"
Cohesion: 0.23
Nodes (12): AuthShell(), BrandPanel(), SHOWCASE, Logo(), LogoMark(), CommunityAvatar(), PreferencesSettings(), ModeToggle() (+4 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.06
Nodes (40): author, bugs, url, description, devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4 (+32 more)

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
Nodes (25): createPostAction(), apply(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft() (+17 more)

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
Cohesion: 0.16
Nodes (12): ModLogTab(), Comment, ModerationPanel(), Moderator, ModLogEntry, PanelProps, Post, Report (+4 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "account-settings.tsx"
Cohesion: 0.19
Nodes (19): setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE, AccountSettings() (+11 more)

### Community 22 - "services/settings.ts"
Cohesion: 0.14
Nodes (28): bcryptjs, cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId() (+20 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.08
Nodes (33): CommunityPage(), dynamic, Params, SearchParams, dynamic, Params, UserProfilePage(), ModerationContext (+25 more)

### Community 27 - "toast.tsx"
Cohesion: 0.13
Nodes (26): COMMUNITIES, SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading() (+18 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.09
Nodes (40): joinCommunityAction(), leaveCommunityAction(), AuthPrompt(), CommentThread(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo (+32 more)

### Community 29 - "format.ts"
Cohesion: 0.23
Nodes (8): FULL, RelativeTime(), AGE_BUCKETS, formatRelativeDate(), groupByAge(), MONTH_YEAR, SHORT_DATE, NOW

### Community 30 - "utils.ts"
Cohesion: 0.09
Nodes (29): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, EMPTY, Filter (+21 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.13
Nodes (36): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), ModerationResult, muteUserAction() (+28 more)

### Community 32 - "toast.tsx"
Cohesion: 0.17
Nodes (12): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+4 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.16
Nodes (25): vitest, getPost(), setup(), setup(), setup(), input(), ALL_PERMISSIONS, expectFail() (+17 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.17
Nodes (18): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), Params, PostRedirectPage(), matches() (+10 more)

### Community 35 - "Button"
Cohesion: 0.12
Nodes (26): lucide-react, react, CommentComposer(), Ctx, MAX_INDENT, ThreadContext, CommunityItem, SORTERS (+18 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.09
Nodes (35): rsvpEventAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), UserMenu(), CommentBody() (+27 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.17
Nodes (29): Comment, CommentsTab(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved(), Post (+21 more)

### Community 39 - "reports-tab.tsx"
Cohesion: 0.19
Nodes (11): dismissReportAction(), Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status, STATUS_LABEL (+3 more)

### Community 41 - "toast.tsx"
Cohesion: 0.18
Nodes (12): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+4 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.19
Nodes (34): createComment(), reportComment(), toggleSaveComment(), leaveCommunity(), reorderRules(), respondToInvite(), toggleRsvp(), assignModerator() (+26 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.15
Nodes (20): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), useMediaUploads(), putFile() (+12 more)

### Community 44 - "processor.ts"
Cohesion: 0.05
Nodes (62): @aws-sdk/client-s3@^3.1188.0, bullmq@^6.7.13, sharp@^0.35.6, @aws-sdk/client-s3, bullmq, sharp, { config, s3 }, origins (+54 more)

### Community 45 - "Input"
Cohesion: 0.17
Nodes (24): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), metadata (+16 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.13
Nodes (27): attachPostImages(), checkPostImages(), MediaAttachError, RichTextDoc, deleteComment(), editComment(), findOwnComment(), locationSelect (+19 more)

### Community 48 - "chip.tsx"
Cohesion: 0.18
Nodes (17): CommentItem(), useThread(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString() (+9 more)

### Community 49 - "overrides"
Cohesion: 0.27
Nodes (6): overrides, effect, nodemailer, repository, type, url

### Community 50 - "confirm-email/page.tsx"
Cohesion: 0.60
Nodes (3): ConfirmEmailPage(), metadata, SessionRefresh()

### Community 51 - "loadSettings"
Cohesion: 0.14
Nodes (17): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+9 more)

### Community 52 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (10): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), getModeratedCommunity(), getModerationPanel(), db (+2 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.10
Nodes (28): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, vite, COMMUNITY, E2E_PASSWORD, storageStatePath() (+20 more)

### Community 54 - "next"
Cohesion: 0.23
Nodes (8): next, LoginPage(), metadata, LoginForm(), handleSubmit(), useFinishSignIn(), loginHref(), safeCallbackUrl()

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "create-event-form.tsx"
Cohesion: 0.17
Nodes (14): createEventAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS, pad() (+6 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.09
Nodes (35): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+27 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "NotificationsPreview"
Cohesion: 1.00
Nodes (3): NotificationsPreview(), ago(), n()

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 63 - "account.ts"
Cohesion: 0.06
Nodes (46): ioredis@^5.10.1, ioredis, zod, metadata, StatusCard(), VerifyPage(), estimatePasswordStrength(), PasswordStrength (+38 more)

### Community 64 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 65 - "post.ts"
Cohesion: 0.17
Nodes (14): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RICH_TEXT_LIMITS, PostMediaInputSchema, BodyFields (+6 more)

### Community 67 - "editor-extensions.ts"
Cohesion: 0.13
Nodes (14): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, @tiptap/core, @tiptap/extension-superscript, @tiptap/extension-table (+6 more)

### Community 68 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 69 - "(main)/layout.tsx"
Cohesion: 0.29
Nodes (8): MainLayout(), dynamic, HomePage(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications(), getThemePreference(), ThemePreference

### Community 72 - "profile-settings.tsx"
Cohesion: 0.17
Nodes (12): SettingsLayout(), MOCK, ACCEPT, ProfileSettingsData, SaveStep, STEP_LABEL, ReadOnlyRow(), RoutedSettingsShell() (+4 more)

### Community 73 - "link-popover.tsx"
Cohesion: 0.22
Nodes (8): radix-ui@^1.4.3, radix-ui, LinkPopover(), Popover(), PopoverContent(), PopoverTrigger(), ScrollArea(), ScrollBar()

### Community 74 - "governance-tab.tsx"
Cohesion: 0.16
Nodes (16): resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), InviteUserForm(), InviteUserFormProps, GovernanceTabProps (+8 more)

### Community 78 - "services/media.ts"
Cohesion: 0.17
Nodes (16): isMediaConfigured(), MediaNotConfiguredError, displayUrl(), sourceKey(), variantKeys(), applyProfileImages(), completeUpload(), createUpload() (+8 more)

### Community 80 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Cleanup, Flow, Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 84 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 86 - "Chip"
Cohesion: 0.27
Nodes (9): class-variance-authority, dynamic, GlobalModerationPage(), InviteActions(), Chip(), ChipProps, chipVariants, getPlatformModerationOverview() (+1 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 470 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `result.ts`, `sample-content.ts`, `auth`, `dependencies`, `CommunityAvatar`, `Dev Dependencies`, `account-settings.tsx`, `services/settings.ts`, `services/communities.ts`, `community-page-client.tsx`, `utils.ts`, `actions/moderation.ts`, `toast.tsx`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `upload-client.ts`, `Input`, `confirm-email/page.tsx`, `loadSettings`, `[name]/moderation/page.tsx`, `fixtures.ts`, `communities-page-client.tsx`, `[slug]/page.tsx`, `account.ts`, `profile-settings.tsx`, `governance-tab.tsx`, `Chip`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `styleguide-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1452991452991453 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `styleguide-client.tsx`, `post-editor.tsx`, `sample-content.ts`, `schema.ts`, `dependencies`, `CommunityAvatar`, `Dev Dependencies`, `post-draft.ts`, `panel.tsx`, `account-settings.tsx`, `toast.tsx`, `community-page-client.tsx`, `utils.ts`, `toast.tsx`, `post-card.tsx`, `restrictions-tab.tsx`, `reports-tab.tsx`, `toast.tsx`, `upload-client.ts`, `Input`, `chip.tsx`, `confirm-email/page.tsx`, `next`, `create-event-form.tsx`, `communities-page-client.tsx`, `[slug]/page.tsx`, `(main)/layout.tsx`, `profile-settings.tsx`, `link-popover.tsx`, `governance-tab.tsx`, `Chip`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `result.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0855614973262032 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `communities-page-client.tsx` to `styleguide-client.tsx`, `post-editor.tsx`, `sample-content.ts`, `schema.ts`, `CommunityAvatar`, `post-draft.ts`, `panel.tsx`, `account-settings.tsx`, `toast.tsx`, `community-page-client.tsx`, `utils.ts`, `actions/moderation.ts`, `toast.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `reports-tab.tsx`, `toast.tsx`, `Input`, `chip.tsx`, `create-event-form.tsx`, `link-popover.tsx`, `governance-tab.tsx`, `markdown-content.tsx`, `Chip`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `post-editor.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08084163898117387 - nodes in this community are weakly interconnected._