# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 177 files · ~91,554 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1150 nodes · 3968 edges · 44 communities (38 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `c27d1a24`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- auth
- services/moderation.ts
- [slug]/page.tsx
- actions/moderation.ts
- Moderation Panel Spec (TASK.md)
- NotificationsClient
- posts-tab.tsx
- Runtime Dependencies
- actions/auth.ts
- Dev Dependencies
- shadcn Component Config
- markdown-content.tsx
- TypeScript Config
- ER: Content & Interactions
- CI Workflow
- Chip
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- zod
- package.json
- services/posts.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- pages-preview.tsx
- community-page-client.tsx
- panel.tsx
- services/communities.ts
- toast.tsx
- services/comments.ts
- notifications-client.tsx
- Button
- restrictions-tab.tsx
- AGENTS.md
- cn
- fail
- src/auth.ts
- repository
- next.config.ts
- overrides

## God Nodes (most connected - your core abstractions)
1. `cn()` - 139 edges
2. `Button()` - 84 edges
3. `react` - 76 edges
4. `auth` - 56 edges
5. `lucide-react` - 49 edges
6. `next` - 46 edges
7. `fail()` - 42 edges
8. `PostCard()` - 40 edges
9. `Chip()` - 40 edges
10. `ok()` - 40 edges

## Surprising Connections (you probably didn't know these)
- `dismiss()` --calls--> `dismissReportAction()`  [EXTRACTED]
  src/components/moderation/reports-tab.tsx → src/actions/moderation.ts
- `confirmResolve()` --calls--> `resolveReportWithActionAction()`  [EXTRACTED]
  src/components/moderation/reports-tab.tsx → src/actions/moderation.ts
- `handleRemove()` --calls--> `removePostAction()`  [EXTRACTED]
  src/components/moderation/posts-tab.tsx → src/actions/moderation.ts
- `handleRemove()` --calls--> `removeCommentAction()`  [EXTRACTED]
  src/components/moderation/comments-tab.tsx → src/actions/moderation.ts
- `handlePin()` --calls--> `pinPostAction()`  [EXTRACTED]
  src/components/moderation/posts-tab.tsx → src/actions/moderation.ts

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

## Communities (44 total, 6 thin omitted)

### Community 0 - "auth"
Cohesion: 0.14
Nodes (26): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+18 more)

### Community 1 - "services/moderation.ts"
Cohesion: 0.10
Nodes (21): CommunityModerationPage(), dynamic, Params, handleSubmit(), getModerationContext(), ModerationContext, prisma, AssignedModerator (+13 more)

### Community 2 - "[slug]/page.tsx"
Cohesion: 0.16
Nodes (16): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+8 more)

### Community 3 - "actions/moderation.ts"
Cohesion: 0.17
Nodes (31): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+23 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "NotificationsClient"
Cohesion: 0.23
Nodes (14): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), matches(), NotificationsClient(), markAllRead() (+6 more)

### Community 6 - "posts-tab.tsx"
Cohesion: 0.18
Nodes (19): Comment, CommentsTab(), handleRemove(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved() (+11 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.07
Nodes (28): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1, nodemailer@^10.6.5, @prisma/client@^7.6.0 (+20 more)

### Community 8 - "actions/auth.ts"
Cohesion: 0.07
Nodes (44): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction() (+36 more)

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

### Community 15 - "Chip"
Cohesion: 0.29
Nodes (9): dynamic, GlobalModerationPage(), Chip(), ChipProps, chipVariants, EmptyState(), getPlatformModerationOverview(), isGlobalModerator() (+1 more)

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

### Community 21 - "zod"
Cohesion: 0.22
Nodes (7): zod@^4.3.6, zod, AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema

### Community 22 - "package.json"
Cohesion: 0.11
Nodes (18): author, bugs, url, @auth/prisma-adapter@^2.11.1, shadcn@^4.1.1, description, homepage, keywords (+10 more)

### Community 23 - "services/posts.ts"
Cohesion: 0.08
Nodes (29): CommunityPage(), dynamic, Params, SearchParams, Params, PostRedirectPage(), adapter, globalForPrisma (+21 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.07
Nodes (49): ModPreview(), u(), buildMockPosts(), metadata, StyleguidePage(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview() (+41 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (82): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), AuthPrompt(), BrandPanel(), SHOWCASE, AboutColumn(), CommunityEvent (+74 more)

### Community 30 - "panel.tsx"
Cohesion: 0.11
Nodes (19): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME, Comment (+11 more)

### Community 31 - "services/communities.ts"
Cohesion: 0.19
Nodes (16): addRuleAction(), CommunityActionResult, refreshRules(), reorderRulesAction(), handleAdd(), move(), addRule(), canEditRules() (+8 more)

### Community 32 - "toast.tsx"
Cohesion: 0.09
Nodes (24): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+16 more)

### Community 33 - "services/comments.ts"
Cohesion: 0.27
Nodes (12): CommentLocation, deleteComment(), editComment(), findOwnComment(), locationSelect, toLocation(), voteComment(), votePost() (+4 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.13
Nodes (20): respondToInviteAction(), MarkdownContent(), EMPTY, Filter, FILTERS, InviteActions(), respond(), Kind (+12 more)

### Community 35 - "Button"
Cohesion: 0.05
Nodes (93): lucide-react, next, react, createEventAction(), createPostAction(), LoginPage(), metadata, metadata (+85 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.16
Nodes (22): Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status, STATUS_LABEL, USER_ACTIONS (+14 more)

### Community 39 - "cn"
Cohesion: 0.05
Nodes (68): radix-ui@^1.4.3, radix-ui, CommunitiesPage(), dynamic, metadata, AppShell(), AppShellProps, Badge() (+60 more)

### Community 42 - "fail"
Cohesion: 0.23
Nodes (33): createComment(), reportComment(), toggleSaveComment(), leaveCommunity(), respondToInvite(), sendInvite(), createEvent(), toggleRsvp() (+25 more)

### Community 46 - "src/auth.ts"
Cohesion: 0.09
Nodes (25): next-auth@5.0.0-beta.32, next-auth, CommunitySettingsPage(), dynamic, Params, MainLayout(), dynamic, HomePage() (+17 more)

### Community 49 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 57 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 316 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `auth`, `services/moderation.ts`, `[slug]/page.tsx`, `actions/moderation.ts`, `NotificationsClient`, `posts-tab.tsx`, `Runtime Dependencies`, `actions/auth.ts`, `Chip`, `package.json`, `services/posts.ts`, `pages-preview.tsx`, `community-page-client.tsx`, `services/communities.ts`, `toast.tsx`, `notifications-client.tsx`, `cn`, `src/auth.ts`, `next.config.ts`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `auth` be split into smaller, more focused modules?**
  _Cohesion score 0.13709677419354838 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `toast.tsx`, `auth`, `notifications-client.tsx`, `Button`, `actions/moderation.ts`, `restrictions-tab.tsx`, `markdown-content.tsx`, `Chip`, `pages-preview.tsx`, `community-page-client.tsx`, `panel.tsx`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._
- **Should `services/moderation.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10344827586206896 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `toast.tsx`, `[slug]/page.tsx`, `notifications-client.tsx`, `restrictions-tab.tsx`, `posts-tab.tsx`, `cn`, `Runtime Dependencies`, `Chip`, `package.json`, `pages-preview.tsx`, `community-page-client.tsx`, `panel.tsx`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **Should `Moderation Panel Spec (TASK.md)` be split into smaller, more focused modules?**
  _Cohesion score 0.07549361207897794 - nodes in this community are weakly interconnected._