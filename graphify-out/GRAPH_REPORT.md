# Graph Report - arel_social  (2026-12-09)

## Corpus Check
- 108 files · ~76,555 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 767 nodes · 2104 edges · 41 communities (35 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.87)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `a4736855`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- post-page-client.tsx
- Moderation Actions & Panel
- Settings, Auth UI & Core Libs
- community-page-client.tsx
- Moderation Panel Spec (TASK.md)
- utils.ts
- Auth, Email & Rate Limiting
- Runtime Dependencies
- app/layout.tsx
- Dev Dependencies
- shadcn Component Config
- Package Metadata
- TypeScript Config
- ER: Content & Interactions
- CI Workflow
- Notifications
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- posts.ts
- Repository Info
- communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- rate-limit.ts
- cn
- Avatar
- post-card.tsx
- src/auth.ts
- actions/events.ts
- [slug]/page.tsx
- [username]/page.tsx
- markdown-content.tsx
- next-auth.d.ts
- next.config.ts
- AGENTS.md
- overrides

## God Nodes (most connected - your core abstractions)
1. `cn()` - 98 edges
2. `Button()` - 73 edges
3. `auth` - 64 edges
4. `react` - 47 edges
5. `next` - 35 edges
6. `PostCard()` - 33 edges
7. `Input()` - 30 edges
8. `StyleguideClient()` - 27 edges
9. `lucide-react` - 26 edges
10. `CommentThread()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `respondToInviteAction()` --calls--> `auth`  [EXTRACTED]
  src/actions/communities.ts → src/auth.ts
- `handleDeleteRule()` --calls--> `deleteRuleAction()`  [EXTRACTED]
  src/components/moderation/settings-tab.tsx → src/actions/moderation.ts
- `PostRedirectPage()` --calls--> `slugify()`  [EXTRACTED]
  src/app/(main)/posts/[id]/page.tsx → src/lib/utils.ts
- `loginAction()` --calls--> `checkRateLimit()`  [EXTRACTED]
  src/actions/auth.ts → src/lib/rate-limit.ts
- `handleSubmit()` --calls--> `loginAction()`  [EXTRACTED]
  src/app/(auth)/login/page.tsx → src/actions/auth.ts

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

## Communities (41 total, 6 thin omitted)

### Community 0 - "post-page-client.tsx"
Cohesion: 0.11
Nodes (38): CommentActionResult, CommentBodySchema, createCommentAction(), deleteCommentAction(), editCommentAction(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+30 more)

### Community 1 - "Moderation Actions & Panel"
Cohesion: 0.06
Nodes (71): assignModeratorAction(), banUserAction(), closeCommunityAction(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult, muteUserAction() (+63 more)

### Community 2 - "Settings, Auth UI & Core Libs"
Cohesion: 0.09
Nodes (58): lucide-react, next, radix-ui, checkUsernameAvailability(), setPasswordAction(), addRuleAction(), createCommunityAction(), reorderRulesAction() (+50 more)

### Community 3 - "community-page-client.tsx"
Cohesion: 0.11
Nodes (25): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), AboutColumn(), CommunityBanner(), CommunityEvent, CommunityInfo, CommunityPageClient() (+17 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "utils.ts"
Cohesion: 0.18
Nodes (12): react, CreateEventFormProps, FeedPost, FeedSort, HomePageClient(), JoinedCommunity, SORT_OPTIONS, UpcomingEvents() (+4 more)

### Community 6 - "Auth, Email & Rate Limiting"
Cohesion: 0.17
Nodes (18): completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), handleSubmit() (+10 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.08
Nodes (24): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1, nodemailer@^10.6.5, @prisma/client@^7.6.0 (+16 more)

### Community 8 - "app/layout.tsx"
Cohesion: 0.19
Nodes (10): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+2 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.09
Nodes (23): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+15 more)

### Community 10 - "shadcn Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "Package Metadata"
Cohesion: 0.12
Nodes (16): author, bugs, url, react-dom@^19.3.1, description, homepage, keywords, license (+8 more)

### Community 12 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "CI Workflow"
Cohesion: 0.08
Nodes (23): concurrency, cancel-in-progress, group, DATABASE_URL, jobs, test-and-lint, name, on (+15 more)

### Community 15 - "Notifications"
Cohesion: 0.23
Nodes (13): getNotificationsAction(), markAllReadAction(), markReadAction(), SerializedNotification, dynamic, NotificationsPage(), formatRelativeDate(), getIcon() (+5 more)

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

### Community 21 - "posts.ts"
Cohesion: 0.25
Nodes (10): createPostAction(), CreatePostSchema, CreatePostState, getOrCreateDemoCommunity(), PostActionResult, CommunityComposer(), handleSubmit(), PostComposer() (+2 more)

### Community 22 - "Repository Info"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 23 - "communities.ts"
Cohesion: 0.21
Nodes (9): CommunityActionResult, respondToInviteAction(), sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, AddRuleSchema, CreateCommunitySchema (+1 more)

### Community 27 - "rate-limit.ts"
Cohesion: 0.29
Nodes (8): checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), loginRateLimit, logRedisUnavailableOnce(), redisClient, registerRateLimit

### Community 28 - "cn"
Cohesion: 0.09
Nodes (36): MainLayout(), AppShell(), AppShellProps, Badge(), buildNavItems(), MobileTabBar(), renderItem(), NavItem (+28 more)

### Community 29 - "Avatar"
Cohesion: 0.15
Nodes (23): PALETTE, Posts, Section(), CommunityAvatar(), CommunityTheme(), VoteValue, Avatar(), AvatarProps (+15 more)

### Community 30 - "post-card.tsx"
Cohesion: 0.14
Nodes (17): deletePostAction(), updatePostAction(), EventTicket(), MONTH, TIME, WEEKDAY, PostCard(), handleDelete() (+9 more)

### Community 31 - "src/auth.ts"
Cohesion: 0.21
Nodes (10): @auth/prisma-adapter@^2.11.1, next-auth@5.0.0-beta.32, @auth/prisma-adapter, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch() (+2 more)

### Community 32 - "actions/events.ts"
Cohesion: 0.28
Nodes (6): zod, createEventAction(), EventActionResult, CreateEventForm(), handleSubmit(), CreateEventSchema

### Community 33 - "[slug]/page.tsx"
Cohesion: 0.13
Nodes (16): dynamic, Params, PostPage(), CommunityPage(), dynamic, getPostOrderBy(), Params, SearchParams (+8 more)

### Community 34 - "[username]/page.tsx"
Cohesion: 0.32
Nodes (5): dynamic, Params, UserProfilePage(), UserProfileClient(), UserProfileClientProps

### Community 35 - "markdown-content.tsx"
Cohesion: 0.25
Nodes (7): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents, Props

### Community 36 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 39 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 237 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Settings, Auth UI & Core Libs` to `post-page-client.tsx`, `actions/events.ts`, `Moderation Actions & Panel`, `[slug]/page.tsx`, `[username]/page.tsx`, `next.config.ts`, `Auth, Email & Rate Limiting`, `Runtime Dependencies`, `app/layout.tsx`, `community-page-client.tsx`, `utils.ts`, `Package Metadata`, `Notifications`, `posts.ts`, `communities.ts`, `cn`, `post-card.tsx`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `post-page-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11219512195121951 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `post-page-client.tsx`, `actions/events.ts`, `Moderation Actions & Panel`, `community-page-client.tsx`, `markdown-content.tsx`, `utils.ts`, `Settings, Auth UI & Core Libs`, `app/layout.tsx`, `Notifications`, `posts.ts`, `Avatar`, `post-card.tsx`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `Moderation Actions & Panel` be split into smaller, more focused modules?**
  _Cohesion score 0.05506549051055867 - nodes in this community are weakly interconnected._
- **Why does `react` connect `utils.ts` to `post-page-client.tsx`, `Moderation Actions & Panel`, `Settings, Auth UI & Core Libs`, `community-page-client.tsx`, `[username]/page.tsx`, `Runtime Dependencies`, `app/layout.tsx`, `Package Metadata`, `Notifications`, `communities.ts`, `cn`, `Avatar`, `post-card.tsx`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `Settings, Auth UI & Core Libs` be split into smaller, more focused modules?**
  _Cohesion score 0.09193438140806562 - nodes in this community are weakly interconnected._