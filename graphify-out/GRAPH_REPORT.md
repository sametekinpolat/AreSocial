# Graph Report - arel_social  (2026-12-09)

## Corpus Check
- 107 files · ~76,243 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 2, .graphify-bak 1, .toml 1)

## Summary
- 749 nodes · 2083 edges · 29 communities (24 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.87)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `a9d7468a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- utils.ts
- Moderation Actions & Panel
- Settings, Auth UI & Core Libs
- Moderation Panel Spec (TASK.md)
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
- Prisma Seed Script
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- Prisma Config
- Repository Info
- communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- cn
- community-page-client.tsx
- markdown-content.tsx

## God Nodes (most connected - your core abstractions)
1. `cn()` - 98 edges
2. `Button()` - 73 edges
3. `auth` - 64 edges
4. `react` - 47 edges
5. `next` - 35 edges
6. `PostCard()` - 33 edges
7. `Input()` - 30 edges
8. `StyleguideClient()` - 27 edges
9. `CommentThread()` - 26 edges
10. `lucide-react` - 26 edges

## Surprising Connections (you probably didn't know these)
- `handleDeleteRule()` --calls--> `deleteRuleAction()`  [EXTRACTED]
  src/components/moderation/settings-tab.tsx → src/actions/moderation.ts
- `respondToInviteAction()` --calls--> `auth`  [EXTRACTED]
  src/actions/communities.ts → src/auth.ts
- `CommunitiesPage()` --calls--> `CommunitiesPageClient()`  [EXTRACTED]
  src/app/(main)/communities/page.tsx → src/components/communities/communities-page-client.tsx
- `StyleguidePage()` --calls--> `StyleguideClient()`  [EXTRACTED]
  src/app/styleguide/page.tsx → src/app/styleguide/styleguide-client.tsx
- `StyleguideClient()` --calls--> `AppShell()`  [EXTRACTED]
  src/app/styleguide/styleguide-client.tsx → src/components/app-shell.tsx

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

## Communities (29 total, 5 thin omitted)

### Community 0 - "utils.ts"
Cohesion: 0.05
Nodes (59): zod@^4.3.6, zod, CommentActionResult, CommentBodySchema, createCommentAction(), deleteCommentAction(), editCommentAction(), reportCommentAction() (+51 more)

### Community 1 - "Moderation Actions & Panel"
Cohesion: 0.05
Nodes (72): assignModeratorAction(), banUserAction(), closeCommunityAction(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult, muteUserAction() (+64 more)

### Community 2 - "Settings, Auth UI & Core Libs"
Cohesion: 0.11
Nodes (51): lucide-react, react, checkUsernameAvailability(), loginWithGithub(), setPasswordAction(), createCommunityAction(), sendInviteAction(), LoginPage() (+43 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 6 - "Auth, Email & Rate Limiting"
Cohesion: 0.06
Nodes (42): @auth/prisma-adapter@^2.11.1, next-auth@5.0.0-beta.31, @auth/prisma-adapter, next-auth, completeOnboardingAction(), getIp(), loginAction(), logoutAction() (+34 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.08
Nodes (24): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^1.7.0, next@16.2.4, nodemailer@^7.0.13, pg@^8.20.0, @prisma/adapter-pg@^7.6.0 (+16 more)

### Community 8 - "app/layout.tsx"
Cohesion: 0.19
Nodes (10): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+2 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.09
Nodes (23): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^7.0.11 (+15 more)

### Community 10 - "shadcn Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "Package Metadata"
Cohesion: 0.12
Nodes (16): author, bugs, url, ioredis@^5.10.1, description, homepage, keywords, license (+8 more)

### Community 12 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "CI Workflow"
Cohesion: 0.12
Nodes (15): jobs, test-and-lint, name, on, pull_request, push, branches, branches (+7 more)

### Community 15 - "Notifications"
Cohesion: 0.14
Nodes (18): nextConfig, next, getNotificationsAction(), markAllReadAction(), markReadAction(), SerializedNotification, dynamic, NotificationsPage() (+10 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "Prisma Seed Script"
Cohesion: 0.25
Nodes (5): bcryptjs@^3.0.3, @prisma/client@^7.6.0, prisma, bcryptjs, @prisma/client

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.2.4, eslint, eslint-config-next

### Community 20 - "NPM Scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

### Community 22 - "Repository Info"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 23 - "communities.ts"
Cohesion: 0.13
Nodes (17): addRuleAction(), CommunityActionResult, reorderRulesAction(), respondToInviteAction(), CommunitySettingsPage(), dynamic, Params, RulesSettingsClient() (+9 more)

### Community 28 - "cn"
Cohesion: 0.06
Nodes (60): radix-ui@^1.4.3, radix-ui, MainLayout(), AppShell(), AppShellProps, Badge(), buildNavItems(), MobileTabBar() (+52 more)

### Community 29 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (64): joinCommunityAction(), leaveCommunityAction(), createEventAction(), createPostAction(), deletePostAction(), getOrCreateDemoCommunity(), updatePostAction(), AboutColumn() (+56 more)

### Community 36 - "markdown-content.tsx"
Cohesion: 0.25
Nodes (7): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents, Props

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 226 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Notifications` to `utils.ts`, `Moderation Actions & Panel`, `Settings, Auth UI & Core Libs`, `Auth, Email & Rate Limiting`, `Runtime Dependencies`, `app/layout.tsx`, `Package Metadata`, `communities.ts`, `cn`, `community-page-client.tsx`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `utils.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.053946053946053944 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `utils.ts`, `Moderation Actions & Panel`, `Settings, Auth UI & Core Libs`, `markdown-content.tsx`, `app/layout.tsx`, `Notifications`, `communities.ts`, `community-page-client.tsx`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `Moderation Actions & Panel` be split into smaller, more focused modules?**
  _Cohesion score 0.054858934169279 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Settings, Auth UI & Core Libs` to `utils.ts`, `Moderation Actions & Panel`, `Runtime Dependencies`, `app/layout.tsx`, `Package Metadata`, `Notifications`, `cn`, `community-page-client.tsx`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `Settings, Auth UI & Core Libs` be split into smaller, more focused modules?**
  _Cohesion score 0.11167945439045183 - nodes in this community are weakly interconnected._