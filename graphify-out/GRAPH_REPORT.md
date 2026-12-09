# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 235 files · ~109,765 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1401 nodes · 4946 edges · 72 communities (65 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 30 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `a89bc226`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- toActionState
- services/communities.ts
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
- auth-shell.tsx
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- account-settings.tsx
- services/settings.ts
- services/posts.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- pages-preview.tsx
- utils.ts
- toast.tsx
- panel.tsx
- ioredis
- toast.tsx
- moderation.test.ts
- notifications-client.tsx
- Button
- post-card.tsx
- restrictions-tab.tsx
- AGENTS.md
- validations.test.ts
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
- next-auth
- env
- rate-limiter-flexible
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- home-page-client.tsx
- [slug]/page.tsx
- rate-limit.ts
- next-auth.d.ts
- account.ts
- reports-tab.tsx
- password-strength.ts
- repository
- HomePageClient
- verify/page.tsx
- mail.ts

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
- `main()` --calls--> `createCommunity()`  [EXTRACTED]
  tests/e2e/seed.ts → src/lib/services/communities.ts
- `makeCommunity()` --calls--> `createCommunity()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/communities.ts
- `invite()` --calls--> `sendInvite()`  [EXTRACTED]
  tests/integration/communities.test.ts → src/lib/services/communities.ts
- `makePost()` --calls--> `createPost()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/posts.ts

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

## Communities (72 total, 7 thin omitted)

### Community 0 - "toActionState"
Cohesion: 0.10
Nodes (37): EventActionResult, rsvpEventAction(), createPostAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction() (+29 more)

### Community 1 - "services/communities.ts"
Cohesion: 0.10
Nodes (29): addRuleAction(), CommunityActionResult, createCommunityAction(), refreshRules(), reorderRulesAction(), sendInviteAction(), CommunitySettingsPage(), dynamic (+21 more)

### Community 2 - "panel.tsx"
Cohesion: 0.14
Nodes (12): Comment, Moderator, ModLogEntry, PanelProps, Post, Report, Restriction, Rule (+4 more)

### Community 3 - "governance-tab.tsx"
Cohesion: 0.11
Nodes (37): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), muteUserAction(), refresh() (+29 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "src/auth.ts"
Cohesion: 0.23
Nodes (9): CommunityModerationPage(), dynamic, Params, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, getModeratedCommunity() (+1 more)

### Community 6 - "auth"
Cohesion: 0.17
Nodes (21): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+13 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.06
Nodes (31): dependencies, @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32, next-themes@^0.4.6 (+23 more)

### Community 8 - "dropdown-menu.tsx"
Cohesion: 0.16
Nodes (13): CardAction(), DropdownMenuCheckboxItem(), DropdownMenuLabel(), DropdownMenuRadioItem(), DropdownMenuShortcut(), DropdownMenuSubContent(), DropdownMenuSubTrigger(), ScrollArea() (+5 more)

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

### Community 15 - "auth-shell.tsx"
Cohesion: 0.18
Nodes (15): LoginPage(), metadata, AuthPrompt(), AuthShell(), BrandPanel(), SHOWCASE, Logo(), LogoMark() (+7 more)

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
Nodes (28): registerAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), metadata, RegisterPage(), LEVELS, PasswordInput() (+20 more)

### Community 22 - "services/settings.ts"
Cohesion: 0.23
Nodes (13): MainLayout(), ThemePreferenceSync(), countUnreadNotifications(), asTheme(), emailChangeIdentifier(), getThemePreference(), ChangePasswordSchema, EmailChangeSchema (+5 more)

### Community 23 - "services/posts.ts"
Cohesion: 0.11
Nodes (27): CommunityPage(), dynamic, Params, SearchParams, findPostCards(), NO_USER, postCardInclude(), PostCardRow (+19 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.12
Nodes (29): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+21 more)

### Community 28 - "utils.ts"
Cohesion: 0.13
Nodes (33): joinCommunityAction(), leaveCommunityAction(), AboutColumn(), CommunityAvatar(), CommunityCard(), CommunityCardData, CommunityRule, CommunityRulesCard() (+25 more)

### Community 29 - "toast.tsx"
Cohesion: 0.15
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 30 - "panel.tsx"
Cohesion: 0.13
Nodes (20): dynamic, GlobalModerationPage(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab() (+12 more)

### Community 32 - "toast.tsx"
Cohesion: 0.20
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.17
Nodes (27): bcryptjs, vitest, adapter, globalForPrisma, pool, prisma, getPost(), setup() (+19 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.11
Nodes (30): respondToInviteAction(), getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago() (+22 more)

### Community 35 - "Button"
Cohesion: 0.16
Nodes (17): lucide-react, resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), EditableRule, RulesEditor() (+9 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.10
Nodes (28): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+20 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.13
Nodes (34): pinPostAction(), removeCommentAction(), removePostAction(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, NoPermission() (+26 more)

### Community 39 - "validations.test.ts"
Cohesion: 0.23
Nodes (10): zod, AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, COMMENT_LIMITS, CommentBodySchema (+2 more)

### Community 41 - "community-page-client.tsx"
Cohesion: 0.10
Nodes (20): CommunityComposer(), handleSubmit(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle (+12 more)

### Community 42 - "fail"
Cohesion: 0.18
Nodes (36): ModerationResult, NOT_SIGNED_IN, reportComment(), leaveCommunity(), respondToInvite(), createEvent(), AssignedModerator, assignModerator() (+28 more)

### Community 43 - "cn"
Cohesion: 0.12
Nodes (23): ModPreview(), u(), buildMockPosts(), metadata, StyleguidePage(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview() (+15 more)

### Community 44 - "react"
Cohesion: 0.14
Nodes (22): react, createEventAction(), CommentComposer(), submit(), CreateCommunityForm(), handleSubmit(), nameProblem(), addHours() (+14 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.19
Nodes (14): next, getIp(), loginAction(), loginWithGithub(), logoutAction(), signIn, signOut, LoginForm() (+6 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "Chip"
Cohesion: 0.15
Nodes (19): SettingsLayout(), MOCK, SettingsPreview(), ACCEPT, checkImage(), DisplayNameCard(), handleSubmit(), ImagesCard() (+11 more)

### Community 48 - "chip.tsx"
Cohesion: 0.20
Nodes (16): CommunityTheme(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+8 more)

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
Cohesion: 0.31
Nodes (10): checkUsernameAvailability(), completeOnboardingAction(), metadata, OnboardingPage(), OnboardingForm(), handleSubmit(), Availability, UsernameField() (+2 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "next-auth"
Cohesion: 0.29
Nodes (6): next-auth, ConfirmEmailPage(), metadata, authConfig, SessionRefresh(), config

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.12
Nodes (28): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+20 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "home-page-client.tsx"
Cohesion: 0.25
Nodes (7): FeedPost, FeedSort, JoinedCommunity, PostComposer(), submitPost(), SORT_OPTIONS, useComposeRequest()

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.16
Nodes (16): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+8 more)

### Community 63 - "rate-limit.ts"
Cohesion: 0.20
Nodes (11): checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), loginRateLimit, logRedisUnavailableOnce(), redisClient, registerRateLimit (+3 more)

### Community 64 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 65 - "account.ts"
Cohesion: 0.22
Nodes (11): BCRYPT_ROUNDS, completeOnboarding(), resendVerificationEmail(), sendFreshVerificationEmail(), generateVerificationToken(), LoginSchema, OnboardingSchema, passwordSchema() (+3 more)

### Community 66 - "reports-tab.tsx"
Cohesion: 0.22
Nodes (11): dismissReportAction(), resolveReportWithActionAction(), Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status (+3 more)

### Community 67 - "password-strength.ts"
Cohesion: 0.39
Nodes (6): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn

### Community 68 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 69 - "HomePageClient"
Cohesion: 0.43
Nodes (6): dynamic, HomePage(), HomePageClient(), UpcomingEvents(), getUserCommunities(), getHomeFeed()

### Community 70 - "verify/page.tsx"
Cohesion: 0.60
Nodes (4): metadata, StatusCard(), VerifyPage(), verifyEmailToken()

### Community 71 - "mail.ts"
Cohesion: 0.60
Nodes (4): deliver(), sendEmailChangeEmail(), sendVerificationEmail(), lastEmailToken()

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 375 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `actions/auth.ts` to `toActionState`, `services/communities.ts`, `governance-tab.tsx`, `src/auth.ts`, `auth`, `Runtime Dependencies`, `auth-shell.tsx`, `account-settings.tsx`, `services/posts.ts`, `utils.ts`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `community-page-client.tsx`, `fail`, `cn`, `react`, `Chip`, `package.json`, `loadSettings`, `Input`, `fixtures.ts`, `next-auth`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `verify/page.tsx`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `toActionState` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `dropdown-menu.tsx` to `governance-tab.tsx`, `auth-shell.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `utils.ts`, `toast.tsx`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `community-page-client.tsx`, `cn`, `react`, `Chip`, `chip.tsx`, `Input`, `communities-page-client.tsx`, `home-page-client.tsx`, `reports-tab.tsx`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Should `services/communities.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09841269841269841 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `panel.tsx`, `governance-tab.tsx`, `Runtime Dependencies`, `dropdown-menu.tsx`, `auth-shell.tsx`, `account-settings.tsx`, `services/settings.ts`, `pages-preview.tsx`, `utils.ts`, `toast.tsx`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `restrictions-tab.tsx`, `community-page-client.tsx`, `cn`, `actions/auth.ts`, `Chip`, `chip.tsx`, `package.json`, `Input`, `next-auth`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `reports-tab.tsx`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `panel.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._