# Graph Report - arel_social  (2026-12-09)

## Corpus Check
- 163 files · ~89,368 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1009 nodes · 3412 edges · 46 communities (41 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 26 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `af280b8b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lucide-react
- auth
- styleguide-client.tsx
- governance-tab.tsx
- Moderation Panel Spec (TASK.md)
- src/auth.ts
- utils.ts
- Runtime Dependencies
- actions/auth.ts
- Dev Dependencies
- shadcn Component Config
- post-card.tsx
- TypeScript Config
- ER: Content & Interactions
- CI Workflow
- utils.ts
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- rules-editor.tsx
- package.json
- [slug]/page.tsx
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- pages-preview.tsx
- community-page-client.tsx
- comment-thread.tsx
- create-event-form.tsx
- react
- toast.tsx
- cn
- home-page-client.tsx
- communities-page-client.tsx
- app-shell.tsx
- mode-toggle.tsx
- AGENTS.md
- overrides
- Button
- invite-user-form.tsx
- PostComposer
- lib/comments.ts
- next-auth.d.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 139 edges
2. `Button()` - 84 edges
3. `react` - 75 edges
4. `auth` - 71 edges
5. `lucide-react` - 49 edges
6. `next` - 46 edges
7. `Chip()` - 40 edges
8. `PostCard()` - 40 edges
9. `Input()` - 38 edges
10. `StyleguideClient()` - 33 edges

## Surprising Connections (you probably didn't know these)
- `PostRedirectPage()` --calls--> `slugify()`  [EXTRACTED]
  src/app/(main)/posts/[id]/page.tsx → src/lib/utils.ts
- `SheetDescription()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/sheet.tsx → src/lib/utils.ts
- `SheetFooter()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/sheet.tsx → src/lib/utils.ts
- `findUserByUsername()` --calls--> `normalizeUsername()`  [EXTRACTED]
  src/actions/moderation.ts → src/lib/username.ts
- `ReportsTab()` --calls--> `dismissReportAction()`  [EXTRACTED]
  src/components/moderation/reports-tab.tsx → src/actions/moderation.ts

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

## Communities (46 total, 5 thin omitted)

### Community 0 - "lucide-react"
Cohesion: 0.20
Nodes (24): lucide-react, checkUsernameAvailability(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LoginForm(), OAuthButtons(), OnboardingForm() (+16 more)

### Community 1 - "auth"
Cohesion: 0.08
Nodes (34): banUserAction(), dismissReportAction(), findUserByUsername(), ModerationResult, muteUserAction(), pinPostAction(), removeCommentAction(), removePostAction() (+26 more)

### Community 2 - "styleguide-client.tsx"
Cohesion: 0.19
Nodes (17): buildMockPosts(), metadata, StyleguidePage(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), PALETTE, Posts (+9 more)

### Community 3 - "governance-tab.tsx"
Cohesion: 0.17
Nodes (23): assignModeratorAction(), closeCommunityAction(), deleteCommunityAction(), removeModeratorAction(), reopenCommunityAction(), transferOwnershipAction(), updateModeratorPermissionsAction(), writeModLog() (+15 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "src/auth.ts"
Cohesion: 0.18
Nodes (12): @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, next-auth@5.0.0-beta.32, @auth/prisma-adapter, bcryptjs, next-auth, authConfig, githubIPv4Fetch() (+4 more)

### Community 6 - "utils.ts"
Cohesion: 0.09
Nodes (54): Comment, CommentsTab(), CommentsTabProps, ACTIONS, DAY, FALLBACK, Group, ModLogEntry (+46 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.07
Nodes (27): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1, nodemailer@^10.6.5, @prisma/client@^7.6.0 (+19 more)

### Community 8 - "actions/auth.ts"
Cohesion: 0.09
Nodes (32): completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), metadata (+24 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (25): devDependencies, @playwright/test@^1.59.1, prisma@^7.6.0, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20 (+17 more)

### Community 10 - "shadcn Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "post-card.tsx"
Cohesion: 0.10
Nodes (20): CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), components, MarkdownContent(), previewComponents (+12 more)

### Community 12 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "CI Workflow"
Cohesion: 0.08
Nodes (23): concurrency, cancel-in-progress, group, DATABASE_URL, jobs, test-and-lint, name, on (+15 more)

### Community 15 - "utils.ts"
Cohesion: 0.06
Nodes (51): nextConfig, projectRoot, next, respondToInviteAction(), getNotificationsAction(), markAllReadAction(), markReadAction(), SerializedNotification (+43 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.17
Nodes (6): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, pool, prisma, pg, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 20 - "NPM Scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

### Community 21 - "rules-editor.tsx"
Cohesion: 0.13
Nodes (15): zod@^4.3.6, zod, addRuleAction(), CommunityActionResult, reorderRulesAction(), deleteRuleAction(), RulesEditor(), handleAdd() (+7 more)

### Community 22 - "package.json"
Cohesion: 0.10
Nodes (19): author, bugs, url, tailwind-merge@^3.5.0, description, homepage, keywords, license (+11 more)

### Community 23 - "[slug]/page.tsx"
Cohesion: 0.10
Nodes (26): EventActionResult, dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params (+18 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.17
Nodes (24): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+16 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (75): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), dynamic, GlobalModerationPage(), ModPreview(), u(), AuthPrompt() (+67 more)

### Community 29 - "comment-thread.tsx"
Cohesion: 0.14
Nodes (23): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), reportCommentAction(), saveCommentAction(), voteCommentAction(), CommentComposer() (+15 more)

### Community 30 - "create-event-form.tsx"
Cohesion: 0.16
Nodes (15): createEventAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS, pad() (+7 more)

### Community 31 - "react"
Cohesion: 0.27
Nodes (8): react, createCommunityAction(), CreateCommunityForm(), handleSubmit(), nameProblem(), fieldClassName, Textarea(), useConfirm()

### Community 32 - "toast.tsx"
Cohesion: 0.09
Nodes (24): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+16 more)

### Community 33 - "cn"
Cohesion: 0.19
Nodes (13): radix-ui, Logo(), LogoMark(), CardAction(), DropdownMenuCheckboxItem(), DropdownMenuLabel(), DropdownMenuRadioItem(), DropdownMenuShortcut() (+5 more)

### Community 34 - "home-page-client.tsx"
Cohesion: 0.19
Nodes (13): UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort, JoinedCommunity, SORT_OPTIONS, DropdownMenu() (+5 more)

### Community 35 - "communities-page-client.tsx"
Cohesion: 0.20
Nodes (13): CommunitiesPageClient(), CommunityItem, SORTERS, View, toCommunityName(), Sheet(), SheetContent(), SheetDescription() (+5 more)

### Community 36 - "app-shell.tsx"
Cohesion: 0.19
Nodes (16): MainLayout(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+8 more)

### Community 37 - "mode-toggle.tsx"
Cohesion: 0.60
Nodes (4): ModeToggle(), noopSubscribe(), OPTIONS, ThemeSwitch()

### Community 39 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 41 - "Button"
Cohesion: 0.27
Nodes (8): GithubIcon(), EditableRule, RulesSettingsClient(), RulesSettingsClientProps, Button(), ButtonProps, buttonVariants, PageHeader()

### Community 42 - "invite-user-form.tsx"
Cohesion: 0.42
Nodes (6): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, HandleInput(), normalizeUsername()

### Community 43 - "PostComposer"
Cohesion: 0.38
Nodes (6): createPostAction(), getOrCreateDemoCommunity(), CommunityComposer(), handleSubmit(), PostComposer(), submitPost()

### Community 44 - "lib/comments.ts"
Cohesion: 0.29
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 45 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 300 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `cn` to `lucide-react`, `styleguide-client.tsx`, `governance-tab.tsx`, `utils.ts`, `post-card.tsx`, `utils.ts`, `rules-editor.tsx`, `pages-preview.tsx`, `community-page-client.tsx`, `comment-thread.tsx`, `create-event-form.tsx`, `react`, `toast.tsx`, `home-page-client.tsx`, `communities-page-client.tsx`, `app-shell.tsx`, `mode-toggle.tsx`, `Button`, `invite-user-form.tsx`, `PostComposer`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `auth` be split into smaller, more focused modules?**
  _Cohesion score 0.07928118393234672 - nodes in this community are weakly interconnected._
- **Why does `next` connect `utils.ts` to `lucide-react`, `auth`, `styleguide-client.tsx`, `governance-tab.tsx`, `utils.ts`, `Runtime Dependencies`, `actions/auth.ts`, `post-card.tsx`, `rules-editor.tsx`, `package.json`, `[slug]/page.tsx`, `community-page-client.tsx`, `comment-thread.tsx`, `react`, `toast.tsx`, `cn`, `home-page-client.tsx`, `app-shell.tsx`, `Button`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._
- **Should `Moderation Panel Spec (TASK.md)` be split into smaller, more focused modules?**
  _Cohesion score 0.07549361207897794 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `lucide-react`, `styleguide-client.tsx`, `governance-tab.tsx`, `utils.ts`, `Runtime Dependencies`, `actions/auth.ts`, `post-card.tsx`, `utils.ts`, `package.json`, `[slug]/page.tsx`, `pages-preview.tsx`, `community-page-client.tsx`, `comment-thread.tsx`, `create-event-form.tsx`, `toast.tsx`, `cn`, `home-page-client.tsx`, `communities-page-client.tsx`, `app-shell.tsx`, `mode-toggle.tsx`, `Button`, `invite-user-form.tsx`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `utils.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0886615515771526 - nodes in this community are weakly interconnected._