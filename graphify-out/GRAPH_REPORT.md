# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 223 files · ~107,368 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1359 nodes · 4825 edges · 69 communities (64 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 30 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `66ca2027`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/settings.ts
- prisma.ts
- users.ts
- governance-tab.tsx
- Moderation Panel Spec (TASK.md)
- (main)/layout.tsx
- actions/posts.ts
- Runtime Dependencies
- services/events.ts
- Dev Dependencies
- shadcn Component Config
- markdown-content.tsx
- TypeScript Config
- ER: Content & Interactions
- with
- (main)/moderation/page.tsx
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- account-settings.tsx
- account.ts
- services/posts.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- pages-preview.tsx
- utils.ts
- post-card.tsx
- panel.tsx
- services/communities.ts
- toast.tsx
- moderation.test.ts
- auth
- Button
- comment-thread.tsx
- restrictions-tab.tsx
- AGENTS.md
- app-shell.tsx
- community-page-client.tsx
- fail
- notifications-client.tsx
- create-event-form.tsx
- actions/auth.ts
- src/auth.ts
- Chip
- chip.tsx
- package.json
- toActionState
- loadSettings
- Input
- test-env.ts
- AuthShell
- env
- lib/comments.ts
- jobs
- react
- postgres
- ci.yaml
- next-auth
- [slug]/page.tsx
- restrictions-tab.tsx
- next-auth.d.ts
- on
- [name]/settings/page.tsx
- communities/page.tsx
- repository

## God Nodes (most connected - your core abstractions)
1. `cn()` - 140 edges
2. `Button()` - 92 edges
3. `react` - 83 edges
4. `auth` - 62 edges
5. `lucide-react` - 56 edges
6. `next` - 53 edges
7. `ok()` - 48 edges
8. `Chip()` - 47 edges
9. `fail()` - 47 edges
10. `guard()` - 46 edges

## Surprising Connections (you probably didn't know these)
- `lastEmailToken()` --indirect_call--> `sendEmailChangeEmail()`  [INFERRED]
  tests/integration/settings.test.ts → src/lib/mail.ts
- `invite()` --calls--> `sendInvite()`  [EXTRACTED]
  tests/integration/communities.test.ts → src/lib/services/communities.ts
- `makePost()` --calls--> `createPost()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/posts.ts
- `handleRemove()` --calls--> `removePostAction()`  [EXTRACTED]
  src/components/moderation/posts-tab.tsx → src/actions/moderation.ts
- `CardAction()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/card.tsx → src/lib/utils.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Owner-only governance actions** — task_community_governance, task_community_closure, task_ownership_transfer, task_moderator_roster_management, task_confirmation_modals [EXTRACTED 1.00]
- **CommunityModerator scoped permission flags** — task_communitymoderator, task_canmanageposts, task_canrestrictusers, task_canmanagesettings [EXTRACTED 1.00]
- **Three-tier moderation role model (global / community moderator / owner)** — task_global_moderator_role, task_community_moderator_role, task_community_owner_role, task_permission_matrix [EXTRACTED 1.00]
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (69 total, 5 thin omitted)

### Community 0 - "services/settings.ts"
Cohesion: 0.17
Nodes (24): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateThemeAction(), viewerId(), cancel(), handleSubmit() (+16 more)

### Community 1 - "prisma.ts"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 2 - "users.ts"
Cohesion: 0.40
Nodes (4): dynamic, Params, UserProfilePage(), findProfileUser()

### Community 3 - "governance-tab.tsx"
Cohesion: 0.15
Nodes (26): assignModeratorAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), refresh(), removeModeratorAction(), removePostAction() (+18 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "(main)/layout.tsx"
Cohesion: 0.24
Nodes (10): MainLayout(), dynamic, HomePage(), HomePageClient(), UpcomingEvents(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications() (+2 more)

### Community 6 - "actions/posts.ts"
Cohesion: 0.15
Nodes (14): EventActionResult, rsvpEventAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), Params (+6 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.07
Nodes (30): dependencies, @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^1.7.0, next@^16.5.1, next-themes@^0.4.6 (+22 more)

### Community 8 - "services/events.ts"
Cohesion: 0.21
Nodes (10): CommunityPage(), dynamic, Params, SearchParams, getCommunityOverview(), announcementBody(), createEvent(), getUpcomingEvents() (+2 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (26): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+18 more)

### Community 10 - "shadcn Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 12 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.23
Nodes (13): steps, if, name, run, uses, with, steps, steps (+5 more)

### Community 15 - "(main)/moderation/page.tsx"
Cohesion: 0.60
Nodes (4): dynamic, GlobalModerationPage(), getPlatformModerationOverview(), isGlobalModerator()

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 20 - "NPM Scripts"
Cohesion: 0.20
Nodes (10): scripts, build, dev, lint, start, test, test:coverage, test:e2e (+2 more)

### Community 21 - "account-settings.tsx"
Cohesion: 0.21
Nodes (20): setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE, RegisterForm() (+12 more)

### Community 22 - "account.ts"
Cohesion: 0.06
Nodes (48): ioredis@^5.10.1, bcryptjs, ioredis, zod, deliver(), sendVerificationEmail(), estimatePasswordStrength(), PasswordStrength (+40 more)

### Community 23 - "services/posts.ts"
Cohesion: 0.09
Nodes (34): findPostCards(), NO_USER, postCardInclude(), PostCardRow, toPostCardData(), visiblePostWhere, CommentLocation, deleteComment() (+26 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.08
Nodes (48): ModPreview(), u(), buildMockPosts(), metadata, StyleguidePage(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview() (+40 more)

### Community 28 - "utils.ts"
Cohesion: 0.13
Nodes (32): AuthPrompt(), BrandPanel(), SHOWCASE, AboutColumn(), CommunityPageClient(), CommunityAvatar(), CommunityCard(), CommunityCardData (+24 more)

### Community 29 - "post-card.tsx"
Cohesion: 0.16
Nodes (18): UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort, JoinedCommunity, SORT_OPTIONS, PostCard() (+10 more)

### Community 30 - "panel.tsx"
Cohesion: 0.09
Nodes (25): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME, Comment (+17 more)

### Community 31 - "services/communities.ts"
Cohesion: 0.15
Nodes (16): addRule(), canEditRules(), getCommunityIdByName(), getCommunityRules(), getRulesSettings(), isMember(), joinCommunity(), realCommunity (+8 more)

### Community 32 - "toast.tsx"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.18
Nodes (27): vitest, adapter, globalForPrisma, pool, prisma, createComment(), reportComment(), createCommunity() (+19 more)

### Community 34 - "auth"
Cohesion: 0.24
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), auth, matches(), NotificationsClient() (+7 more)

### Community 35 - "Button"
Cohesion: 0.29
Nodes (9): resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), Button(), buttonVariants, AlertTone (+1 more)

### Community 36 - "comment-thread.tsx"
Cohesion: 0.12
Nodes (25): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+17 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.13
Nodes (27): pinPostAction(), removeCommentAction(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, NoPermission(), UserAvatar() (+19 more)

### Community 39 - "app-shell.tsx"
Cohesion: 0.08
Nodes (44): radix-ui@^1.4.3, radix-ui, AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+36 more)

### Community 41 - "community-page-client.tsx"
Cohesion: 0.10
Nodes (22): createPostAction(), CommunityComposer(), handleSubmit(), CommunityEvent, CommunityInfo, CommunityPageClientProps, CommunityPost, ComposerHandle (+14 more)

### Community 42 - "fail"
Cohesion: 0.17
Nodes (38): ModerationResult, NOT_SIGNED_IN, toggleSaveComment(), leaveCommunity(), respondToInvite(), toggleRsvp(), AssignedModerator, assignModerator() (+30 more)

### Community 43 - "notifications-client.tsx"
Cohesion: 0.11
Nodes (28): respondToInviteAction(), dismissReportAction(), resolveReportWithActionAction(), Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps (+20 more)

### Community 44 - "create-event-form.tsx"
Cohesion: 0.18
Nodes (14): createEventAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS, pad() (+6 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.17
Nodes (13): next, loginAction(), loginWithGithub(), LoginPage(), metadata, signIn, LoginForm(), handleSubmit() (+5 more)

### Community 46 - "src/auth.ts"
Cohesion: 0.48
Nodes (4): githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch

### Community 47 - "Chip"
Cohesion: 0.17
Nodes (18): updateProfileAction(), CommunityRule, LinkedAccountsCard(), PreferencesSettings(), ACCEPT, checkImage(), DisplayNameCard(), handleSubmit() (+10 more)

### Community 48 - "chip.tsx"
Cohesion: 0.18
Nodes (17): Avatar(), AvatarProps, SIZES, ChipProps, chipVariants, initialsFrom(), channelToLinear(), colorFromString() (+9 more)

### Community 49 - "package.json"
Cohesion: 0.09
Nodes (21): author, bugs, url, nodemailer@^10.6.5, react-dom@^19.3.1, description, homepage, keywords (+13 more)

### Community 50 - "toActionState"
Cohesion: 0.26
Nodes (13): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), handleSubmit() (+5 more)

### Community 51 - "loadSettings"
Cohesion: 0.10
Nodes (21): AccountSettingsPage(), dynamic, metadata, SettingsLayout(), loadSettings(), dynamic, metadata, PreferencesSettingsPage() (+13 more)

### Community 52 - "Input"
Cohesion: 0.24
Nodes (14): checkUsernameAvailability(), completeOnboardingAction(), getIp(), logoutAction(), registerAction(), signOut, OnboardingForm(), handleSubmit() (+6 more)

### Community 53 - "test-env.ts"
Cohesion: 0.15
Nodes (10): nextConfig, projectRoot, vite@^8.4.2, vite, resolveTestEnv(), swapDatabase(), TEST_DB_NAME, TEST_REDIS_DB (+2 more)

### Community 54 - "AuthShell"
Cohesion: 0.18
Nodes (12): ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), metadata, StatusCard() (+4 more)

### Community 55 - "env"
Cohesion: 0.18
Nodes (11): REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env, runs-on, services, integration-tests, image (+3 more)

### Community 56 - "lib/comments.ts"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 57 - "jobs"
Cohesion: 0.29
Nodes (8): DATABASE_URL, jobs, test-and-lint, unit-tests, env, runs-on, env, runs-on

### Community 58 - "react"
Cohesion: 0.20
Nodes (13): lucide-react, react, CommunityItem, SORTERS, View, CreateCommunityForm(), nameProblem(), toCommunityName() (+5 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.29
Nodes (6): concurrency, cancel-in-progress, group, name, permissions, contents

### Community 61 - "next-auth"
Cohesion: 0.47
Nodes (4): next-auth@5.0.0-beta.32, next-auth, authConfig, config

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 63 - "restrictions-tab.tsx"
Cohesion: 0.20
Nodes (17): sendInviteAction(), banUserAction(), muteUserAction(), revokeRestrictionAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, Kind (+9 more)

### Community 64 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 65 - "on"
Cohesion: 0.40
Nodes (5): on, pull_request, push, branches, branches

### Community 66 - "[name]/settings/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitySettingsPage(), dynamic, Params, RulesSettingsClient()

### Community 67 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 68 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 369 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `actions/auth.ts` to `services/settings.ts`, `prisma.ts`, `users.ts`, `governance-tab.tsx`, `actions/posts.ts`, `Runtime Dependencies`, `services/events.ts`, `(main)/moderation/page.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `utils.ts`, `post-card.tsx`, `toast.tsx`, `auth`, `Button`, `comment-thread.tsx`, `restrictions-tab.tsx`, `app-shell.tsx`, `community-page-client.tsx`, `fail`, `notifications-client.tsx`, `Chip`, `package.json`, `toActionState`, `loadSettings`, `Input`, `test-env.ts`, `AuthShell`, `react`, `[slug]/page.tsx`, `[name]/settings/page.tsx`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Moderation Panel Spec (TASK.md)` be split into smaller, more focused modules?**
  _Cohesion score 0.07549361207897794 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `app-shell.tsx` to `governance-tab.tsx`, `markdown-content.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `utils.ts`, `post-card.tsx`, `panel.tsx`, `toast.tsx`, `Button`, `comment-thread.tsx`, `restrictions-tab.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `create-event-form.tsx`, `Chip`, `chip.tsx`, `toActionState`, `Input`, `AuthShell`, `react`, `restrictions-tab.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `Runtime Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `governance-tab.tsx`, `(main)/layout.tsx`, `Runtime Dependencies`, `account-settings.tsx`, `pages-preview.tsx`, `utils.ts`, `post-card.tsx`, `panel.tsx`, `toast.tsx`, `Button`, `comment-thread.tsx`, `restrictions-tab.tsx`, `app-shell.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `create-event-form.tsx`, `actions/auth.ts`, `Chip`, `chip.tsx`, `package.json`, `loadSettings`, `Input`, `AuthShell`, `[slug]/page.tsx`, `restrictions-tab.tsx`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `Dev Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.07692307692307693 - nodes in this community are weakly interconnected._