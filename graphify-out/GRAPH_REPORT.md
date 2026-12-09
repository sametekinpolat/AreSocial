# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 235 files · ~109,668 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1401 nodes · 4945 edges · 67 communities (60 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 30 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `21018333`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- toActionState
- prisma.ts
- panel.tsx
- governance-tab.tsx
- Moderation Panel Spec (TASK.md)
- src/auth.ts
- auth
- Runtime Dependencies
- dropdown-menu.tsx
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- auth-prompt.tsx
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
- ioredis
- toast.tsx
- moderation.test.ts
- notifications-client.tsx
- Button
- comment-thread.tsx
- restrictions-tab.tsx
- AGENTS.md
- app-shell.tsx
- community-page-client.tsx
- fail
- cn
- react
- actions/auth.ts
- e2e-tests
- Chip
- chip.tsx
- package.json
- overrides
- loadSettings
- Input
- fixtures.ts
- AuthShell
- env
- rate-limiter-flexible
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- home-page-client.tsx
- [slug]/page.tsx
- governance-tab.tsx
- next-auth.d.ts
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
- `register()` --calls--> `registerUser()`  [EXTRACTED]
  tests/integration/account.test.ts → src/lib/services/account.ts
- `reported()` --calls--> `reportComment()`  [EXTRACTED]
  tests/integration/moderation.test.ts → src/lib/services/comments.ts
- `makeCommunity()` --calls--> `createCommunity()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/communities.ts
- `invite()` --calls--> `sendInvite()`  [EXTRACTED]
  tests/integration/communities.test.ts → src/lib/services/communities.ts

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

## Communities (67 total, 7 thin omitted)

### Community 0 - "toActionState"
Cohesion: 0.12
Nodes (32): addRuleAction(), CommunityActionResult, createCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction(), sendInviteAction(), createPostAction() (+24 more)

### Community 1 - "prisma.ts"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 2 - "panel.tsx"
Cohesion: 0.13
Nodes (16): ModPreview(), u(), CommunityTheme(), Comment, ModerationPanel(), Moderator, ModLogEntry, PanelProps (+8 more)

### Community 3 - "governance-tab.tsx"
Cohesion: 0.23
Nodes (20): assignModeratorAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), refresh(), removeModeratorAction(), reopenCommunityAction() (+12 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "src/auth.ts"
Cohesion: 0.11
Nodes (18): CommunitySettingsPage(), dynamic, Params, dynamic, HomePage(), authConfig, githubIPv4Fetch(), handlers (+10 more)

### Community 6 - "auth"
Cohesion: 0.11
Nodes (31): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+23 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.06
Nodes (31): dependencies, @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32, next-themes@^0.4.6 (+23 more)

### Community 8 - "dropdown-menu.tsx"
Cohesion: 0.18
Nodes (6): DropdownMenuCheckboxItem(), DropdownMenuLabel(), DropdownMenuRadioItem(), DropdownMenuShortcut(), DropdownMenuSubContent(), DropdownMenuSubTrigger()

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

### Community 15 - "auth-prompt.tsx"
Cohesion: 0.50
Nodes (4): AuthPrompt(), LogoMark(), loginHref(), safeCallbackUrl()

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
Cohesion: 0.14
Nodes (22): setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordStrengthMeter(), TEXT_TONE, AccountSettings(), EmailCard() (+14 more)

### Community 22 - "account.ts"
Cohesion: 0.06
Nodes (53): zod, MainLayout(), ThemePreferenceSync(), deliver(), sendEmailChangeEmail(), sendVerificationEmail(), estimatePasswordStrength(), PasswordStrength (+45 more)

### Community 23 - "services/posts.ts"
Cohesion: 0.08
Nodes (36): CommunityPage(), dynamic, Params, SearchParams, findPostCards(), NO_USER, postCardInclude(), PostCardRow (+28 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.12
Nodes (29): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+21 more)

### Community 28 - "utils.ts"
Cohesion: 0.10
Nodes (38): joinCommunityAction(), leaveCommunityAction(), dynamic, GlobalModerationPage(), AboutColumn(), CommunityPageClient(), CommunityAvatar(), CommunityCard() (+30 more)

### Community 29 - "post-card.tsx"
Cohesion: 0.14
Nodes (13): VoteControl(), VoteValue, FULL, RelativeTime(), toast, useShare(), AGE_BUCKETS, formatRelativeDate() (+5 more)

### Community 30 - "panel.tsx"
Cohesion: 0.18
Nodes (14): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, IconBadge(), iconBadgeVariants (+6 more)

### Community 32 - "toast.tsx"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.16
Nodes (29): bcryptjs, vitest, adapter, globalForPrisma, pool, prisma, createComment(), ip() (+21 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.09
Nodes (32): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago(), n() (+24 more)

### Community 35 - "Button"
Cohesion: 0.16
Nodes (19): lucide-react, resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), EditableRule, RulesEditor() (+11 more)

### Community 36 - "comment-thread.tsx"
Cohesion: 0.16
Nodes (17): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+9 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.10
Nodes (51): banUserAction(), dismissReportAction(), muteUserAction(), pinPostAction(), removeCommentAction(), removePostAction(), resolveReportWithActionAction(), revokeRestrictionAction() (+43 more)

### Community 39 - "app-shell.tsx"
Cohesion: 0.23
Nodes (14): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+6 more)

### Community 41 - "community-page-client.tsx"
Cohesion: 0.10
Nodes (18): CommunityComposer(), handleSubmit(), CommunityEvent, CommunityInfo, CommunityPageClientProps, CommunityPost, ComposerHandle, EventsPanel() (+10 more)

### Community 42 - "fail"
Cohesion: 0.18
Nodes (36): ModerationResult, NOT_SIGNED_IN, leaveCommunity(), createEvent(), AssignedModerator, assignModerator(), deleteCommunity(), deleteRule() (+28 more)

### Community 43 - "cn"
Cohesion: 0.13
Nodes (26): buildMockPosts(), metadata, StyleguidePage(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), PALETTE, Posts (+18 more)

### Community 44 - "react"
Cohesion: 0.14
Nodes (23): react, createEventAction(), CommentComposer(), submit(), CreateCommunityForm(), handleSubmit(), nameProblem(), addHours() (+15 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.19
Nodes (14): next, loginAction(), loginWithGithub(), logoutAction(), LoginPage(), metadata, signIn, signOut (+6 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "Chip"
Cohesion: 0.15
Nodes (18): SettingsLayout(), MOCK, SettingsPreview(), ACCEPT, checkImage(), DisplayNameCard(), handleSubmit(), ImagesCard() (+10 more)

### Community 48 - "chip.tsx"
Cohesion: 0.19
Nodes (16): Avatar(), AvatarProps, SIZES, ChipProps, chipVariants, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+8 more)

### Community 49 - "package.json"
Cohesion: 0.09
Nodes (22): author, bugs, url, clsx@^2.1.1, nodemailer@^10.6.5, react-dom@^19.3.1, tw-animate-css@^1.4.0, description (+14 more)

### Community 50 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 51 - "loadSettings"
Cohesion: 0.13
Nodes (17): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+9 more)

### Community 52 - "Input"
Cohesion: 0.23
Nodes (16): checkUsernameAvailability(), completeOnboardingAction(), getIp(), registerAction(), metadata, RegisterPage(), OnboardingForm(), handleSubmit() (+8 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "AuthShell"
Cohesion: 0.18
Nodes (14): ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, StatusCard(), VerifyPage(), AuthShell() (+6 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.17
Nodes (15): CommunitiesPageClient(), CommunityItem, SORTERS, View, toCommunityName(), Sheet(), SheetContent(), SheetDescription() (+7 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "home-page-client.tsx"
Cohesion: 0.22
Nodes (8): next-auth, FeedPost, FeedSort, JoinedCommunity, PostComposer(), submitPost(), SORT_OPTIONS, useComposeRequest()

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.16
Nodes (16): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+8 more)

### Community 63 - "governance-tab.tsx"
Cohesion: 0.18
Nodes (12): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+4 more)

### Community 64 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 67 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 68 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 375 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `panel.tsx`, `Runtime Dependencies`, `dropdown-menu.tsx`, `auth-prompt.tsx`, `account-settings.tsx`, `account.ts`, `pages-preview.tsx`, `utils.ts`, `post-card.tsx`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `comment-thread.tsx`, `restrictions-tab.tsx`, `app-shell.tsx`, `community-page-client.tsx`, `cn`, `actions/auth.ts`, `Chip`, `chip.tsx`, `package.json`, `Input`, `AuthShell`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `governance-tab.tsx`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `toActionState` be split into smaller, more focused modules?**
  _Cohesion score 0.12299465240641712 - nodes in this community are weakly interconnected._
- **Why does `next` connect `actions/auth.ts` to `toActionState`, `prisma.ts`, `src/auth.ts`, `auth`, `Runtime Dependencies`, `auth-prompt.tsx`, `account-settings.tsx`, `services/posts.ts`, `utils.ts`, `post-card.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `comment-thread.tsx`, `restrictions-tab.tsx`, `app-shell.tsx`, `community-page-client.tsx`, `fail`, `cn`, `react`, `Chip`, `package.json`, `loadSettings`, `Input`, `fixtures.ts`, `AuthShell`, `home-page-client.tsx`, `[slug]/page.tsx`, `governance-tab.tsx`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `panel.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `panel.tsx`, `governance-tab.tsx`, `dropdown-menu.tsx`, `auth-prompt.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `utils.ts`, `post-card.tsx`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `comment-thread.tsx`, `restrictions-tab.tsx`, `app-shell.tsx`, `community-page-client.tsx`, `react`, `chip.tsx`, `Input`, `AuthShell`, `communities-page-client.tsx`, `home-page-client.tsx`, `governance-tab.tsx`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `Moderation Panel Spec (TASK.md)` be split into smaller, more focused modules?**
  _Cohesion score 0.07549361207897794 - nodes in this community are weakly interconnected._