# Graph Report - arel_social  (2026-12-09)

## Corpus Check
- 175 files · ~90,876 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1134 nodes · 3928 edges · 58 communities (53 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `480e8267`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Input
- services/moderation.ts
- styleguide-client.tsx
- actions/moderation.ts
- Moderation Panel Spec (TASK.md)
- comment-thread.tsx
- utils.ts
- Runtime Dependencies
- account.ts
- Dev Dependencies
- shadcn Component Config
- markdown-content.tsx
- TypeScript Config
- ER: Content & Interactions
- CI Workflow
- user-profile-client.tsx
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- post-card.tsx
- package.json
- services/posts.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- pages-preview.tsx
- community-page-client.tsx
- community-page-client.tsx
- panel.tsx
- services/communities.ts
- toast.tsx
- services/comments.ts
- notifications-client.tsx
- Button
- create-event-form.tsx
- reports-tab.tsx
- AGENTS.md
- cn
- restrictions-tab.tsx
- fail
- CommunityAvatar
- app-shell.tsx
- actions/auth.ts
- src/auth.ts
- communities-page-client.tsx
- set-password/page.tsx
- repository
- auth-shell.tsx
- (main)/page.tsx
- inline-alert.tsx
- next
- next-auth.d.ts
- communities/page.tsx
- mode-toggle.tsx
- overrides

## God Nodes (most connected - your core abstractions)
1. `cn()` - 139 edges
2. `Button()` - 84 edges
3. `react` - 75 edges
4. `auth` - 56 edges
5. `lucide-react` - 49 edges
6. `next` - 46 edges
7. `fail()` - 42 edges
8. `ok()` - 40 edges
9. `Chip()` - 40 edges
10. `PostCard()` - 40 edges

## Surprising Connections (you probably didn't know these)
- `respond()` --calls--> `respondToInviteAction()`  [EXTRACTED]
  src/components/notifications/notifications-client.tsx → src/actions/communities.ts
- `CardAction()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/card.tsx → src/lib/utils.ts
- `SheetDescription()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/sheet.tsx → src/lib/utils.ts
- `SheetFooter()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/sheet.tsx → src/lib/utils.ts
- `refreshPost()` --calls--> `toActionState()`  [EXTRACTED]
  src/actions/comments.ts → src/lib/services/result.ts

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

## Communities (58 total, 5 thin omitted)

### Community 0 - "Input"
Cohesion: 0.33
Nodes (12): createCommunityAction(), OnboardingForm(), RegisterForm(), Availability, UsernameField(), useUsernameAvailability(), CreateCommunityForm(), handleSubmit() (+4 more)

### Community 1 - "services/moderation.ts"
Cohesion: 0.12
Nodes (15): CommunityModerationPage(), dynamic, Params, getModerationContext(), ModerationContext, AssignedModerator, getModeratedCommunity(), getModerationPanel() (+7 more)

### Community 2 - "styleguide-client.tsx"
Cohesion: 0.15
Nodes (19): buildMockPosts(), metadata, StyleguidePage(), CommunitiesPreview(), ProfilePreview(), PALETTE, Posts, Section() (+11 more)

### Community 3 - "actions/moderation.ts"
Cohesion: 0.13
Nodes (37): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+29 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "comment-thread.tsx"
Cohesion: 0.05
Nodes (57): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+49 more)

### Community 6 - "utils.ts"
Cohesion: 0.22
Nodes (24): Comment, CommentsTab(), CommentsTabProps, ModLogTab(), NoPermission(), UserAvatar(), ModerationPanel(), Filter (+16 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.08
Nodes (25): dependencies, @auth/prisma-adapter@^2.11.1, class-variance-authority@^0.7.1, clsx@^2.1.1, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1, nodemailer@^10.6.5 (+17 more)

### Community 8 - "account.ts"
Cohesion: 0.14
Nodes (18): sendVerificationEmail(), checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), loginRateLimit, logRedisUnavailableOnce(), redisClient (+10 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.09
Nodes (23): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+15 more)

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

### Community 14 - "CI Workflow"
Cohesion: 0.08
Nodes (23): concurrency, cancel-in-progress, group, DATABASE_URL, jobs, test-and-lint, name, on (+15 more)

### Community 15 - "user-profile-client.tsx"
Cohesion: 0.19
Nodes (15): react, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, IconBadge() (+7 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.12
Nodes (10): bcryptjs@^3.0.3, pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, bcryptjs, pg (+2 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 20 - "NPM Scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

### Community 21 - "post-card.tsx"
Cohesion: 0.12
Nodes (25): rsvpEventAction(), deletePostAction(), updatePostAction(), EventsPanel(), handleRsvp(), FeedPost, FeedSort, HomePageClient() (+17 more)

### Community 22 - "package.json"
Cohesion: 0.12
Nodes (16): author, bugs, url, tailwind-merge@^3.5.0, description, homepage, keywords, license (+8 more)

### Community 23 - "services/posts.ts"
Cohesion: 0.09
Nodes (32): CommunityPage(), dynamic, Params, SearchParams, adapter, globalForPrisma, pool, prisma (+24 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.17
Nodes (24): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+16 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (40): joinCommunityAction(), leaveCommunityAction(), dynamic, Params, UserProfilePage(), AuthPrompt(), LogoMark(), CommentThread() (+32 more)

### Community 29 - "community-page-client.tsx"
Cohesion: 0.11
Nodes (19): createPostAction(), CommunityComposer(), handleSubmit(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost (+11 more)

### Community 30 - "panel.tsx"
Cohesion: 0.18
Nodes (9): Comment, Moderator, ModLogEntry, PanelProps, Post, Report, Restriction, Rule (+1 more)

### Community 31 - "services/communities.ts"
Cohesion: 0.08
Nodes (35): zod@^4.3.6, zod, addRuleAction(), CommunityActionResult, refreshRules(), reorderRulesAction(), respondToInviteAction(), sendInviteAction() (+27 more)

### Community 32 - "toast.tsx"
Cohesion: 0.17
Nodes (12): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+4 more)

### Community 33 - "services/comments.ts"
Cohesion: 0.33
Nodes (10): deleteComment(), editComment(), findOwnComment(), locationSelect, toLocation(), voteComment(), bump(), VoteChange (+2 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.12
Nodes (19): dynamic, GlobalModerationPage(), EMPTY, Filter, FILTERS, InviteActions(), respond(), Kind (+11 more)

### Community 35 - "Button"
Cohesion: 0.15
Nodes (17): class-variance-authority, lucide-react, EditableRule, RulesEditor(), RulesSettingsClient(), RulesSettingsClientProps, SettingsTab(), SettingsTabProps (+9 more)

### Community 36 - "create-event-form.tsx"
Cohesion: 0.13
Nodes (18): createEventAction(), ModPreview(), u(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps (+10 more)

### Community 37 - "reports-tab.tsx"
Cohesion: 0.11
Nodes (19): FeedbackPreview(), Report, ReportsTabProps, Status, STATUS_LABEL, USER_ACTIONS, close(), DURATION (+11 more)

### Community 39 - "cn"
Cohesion: 0.15
Nodes (20): UserMenu(), MembershipActions(), CommunityPicker(), DropdownMenu(), DropdownMenuCheckboxItem(), DropdownMenuContent(), DropdownMenuItem(), DropdownMenuLabel() (+12 more)

### Community 41 - "restrictions-tab.tsx"
Cohesion: 0.17
Nodes (14): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, Kind (+6 more)

### Community 42 - "fail"
Cohesion: 0.20
Nodes (35): createComment(), reportComment(), toggleSaveComment(), addRule(), createCommunity(), leaveCommunity(), announcementBody(), createEvent() (+27 more)

### Community 43 - "CommunityAvatar"
Cohesion: 0.23
Nodes (15): CommunityAvatar(), CommunityTheme(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString() (+7 more)

### Community 44 - "app-shell.tsx"
Cohesion: 0.23
Nodes (14): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+6 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.21
Nodes (13): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginWithGithub(), logoutAction(), registerAction(), signIn, signOut (+5 more)

### Community 46 - "src/auth.ts"
Cohesion: 0.26
Nodes (8): next-auth@5.0.0-beta.32, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 47 - "communities-page-client.tsx"
Cohesion: 0.15
Nodes (17): CommunitiesPageClient(), CommunityItem, SORTERS, View, toCommunityName(), CommunityCardData, Option, Sheet() (+9 more)

### Community 48 - "set-password/page.tsx"
Cohesion: 0.36
Nodes (9): setPasswordAction(), SetPasswordPage(), handleSubmit(), isStrongPassword(), PasswordChecklist(), PasswordInput(), STRENGTH, setInitialPassword() (+1 more)

### Community 49 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 50 - "auth-shell.tsx"
Cohesion: 0.20
Nodes (13): metadata, OnboardingPage(), metadata, RegisterPage(), metadata, StatusCard(), VerifyPage(), AuthShell() (+5 more)

### Community 51 - "(main)/page.tsx"
Cohesion: 0.39
Nodes (6): MainLayout(), dynamic, HomePage(), getUserCommunities(), countUnreadNotifications(), getHomeFeed()

### Community 52 - "inline-alert.tsx"
Cohesion: 0.43
Nodes (6): resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), InlineAlert()

### Community 53 - "next"
Cohesion: 0.15
Nodes (14): nextConfig, projectRoot, next, loginAction(), LoginPage(), metadata, LoginForm(), handleSubmit() (+6 more)

### Community 54 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 55 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 56 - "mode-toggle.tsx"
Cohesion: 0.67
Nodes (3): ModeToggle(), noopSubscribe(), OPTIONS

### Community 57 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 313 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `Input`, `services/moderation.ts`, `styleguide-client.tsx`, `actions/moderation.ts`, `comment-thread.tsx`, `utils.ts`, `Runtime Dependencies`, `post-card.tsx`, `package.json`, `services/posts.ts`, `community-page-client.tsx`, `community-page-client.tsx`, `services/communities.ts`, `toast.tsx`, `notifications-client.tsx`, `Button`, `restrictions-tab.tsx`, `app-shell.tsx`, `actions/auth.ts`, `set-password/page.tsx`, `auth-shell.tsx`, `inline-alert.tsx`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/moderation.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12333333333333334 - nodes in this community are weakly interconnected._
- **Why does `react` connect `user-profile-client.tsx` to `Input`, `styleguide-client.tsx`, `comment-thread.tsx`, `utils.ts`, `Runtime Dependencies`, `post-card.tsx`, `package.json`, `pages-preview.tsx`, `community-page-client.tsx`, `community-page-client.tsx`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `create-event-form.tsx`, `reports-tab.tsx`, `cn`, `restrictions-tab.tsx`, `CommunityAvatar`, `app-shell.tsx`, `communities-page-client.tsx`, `set-password/page.tsx`, `auth-shell.tsx`, `next`, `mode-toggle.tsx`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `actions/moderation.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1251778093883357 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `Input`, `styleguide-client.tsx`, `actions/moderation.ts`, `comment-thread.tsx`, `utils.ts`, `markdown-content.tsx`, `user-profile-client.tsx`, `post-card.tsx`, `pages-preview.tsx`, `community-page-client.tsx`, `community-page-client.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `create-event-form.tsx`, `reports-tab.tsx`, `restrictions-tab.tsx`, `CommunityAvatar`, `app-shell.tsx`, `communities-page-client.tsx`, `set-password/page.tsx`, `auth-shell.tsx`, `inline-alert.tsx`, `mode-toggle.tsx`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `Moderation Panel Spec (TASK.md)` be split into smaller, more focused modules?**
  _Cohesion score 0.07549361207897794 - nodes in this community are weakly interconnected._