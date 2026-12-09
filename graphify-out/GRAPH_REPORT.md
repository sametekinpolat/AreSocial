# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 197 files · ~96,304 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1246 nodes · 4373 edges · 61 communities (55 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `13c5e05e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- toActionState
- prisma.ts
- [slug]/page.tsx
- governance-tab.tsx
- Moderation Panel Spec (TASK.md)
- services/settings.ts
- post-card.tsx
- Runtime Dependencies
- actions/auth.ts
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
- account-settings.tsx
- package.json
- services/posts.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- pages-preview.tsx
- community-page-client.tsx
- styleguide-client.tsx
- panel.tsx
- services/communities.ts
- toast.tsx
- auth
- notifications-client.tsx
- Button
- cn
- restrictions-tab.tsx
- AGENTS.md
- app-shell.tsx
- post-page-client.tsx
- fail
- utils.ts
- create-event-form.tsx
- next
- src/auth.ts
- profile-settings.tsx
- chip.tsx
- repository
- RulesEditor
- loadSettings
- Input
- next.config.ts
- AuthShell
- community-card.tsx
- actions/events.ts
- overrides
- settings-shell.tsx
- event-ticket.tsx
- preferences-settings.tsx

## God Nodes (most connected - your core abstractions)
1. `cn()` - 139 edges
2. `Button()` - 92 edges
3. `react` - 83 edges
4. `auth` - 62 edges
5. `lucide-react` - 56 edges
6. `next` - 53 edges
7. `Chip()` - 47 edges
8. `ok()` - 47 edges
9. `fail()` - 46 edges
10. `guard()` - 45 edges

## Surprising Connections (you probably didn't know these)
- `handleSubmit()` --calls--> `loginAction()`  [EXTRACTED]
  src/components/auth/login-form.tsx → src/actions/auth.ts
- `CardAction()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/card.tsx → src/lib/utils.ts
- `SheetFooter()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/sheet.tsx → src/lib/utils.ts
- `SheetDescription()` --calls--> `cn()`  [EXTRACTED]
  src/components/ui/sheet.tsx → src/lib/utils.ts
- `LoginForm()` --calls--> `loginAction()`  [EXTRACTED]
  src/components/auth/login-form.tsx → src/actions/auth.ts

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

## Communities (61 total, 6 thin omitted)

### Community 0 - "toActionState"
Cohesion: 0.11
Nodes (29): createPostAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), cancelEmailChangeAction(), changePasswordAction() (+21 more)

### Community 1 - "prisma.ts"
Cohesion: 0.18
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), ModerationContext, adapter, globalForPrisma, pool (+3 more)

### Community 2 - "[slug]/page.tsx"
Cohesion: 0.16
Nodes (16): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+8 more)

### Community 3 - "governance-tab.tsx"
Cohesion: 0.08
Nodes (47): sendInviteAction(), assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), dismissReportAction(), muteUserAction() (+39 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "services/settings.ts"
Cohesion: 0.11
Nodes (26): updateThemeAction(), MainLayout(), dynamic, HomePage(), HomePageClient(), UpcomingEvents(), ThemePreferenceSync(), deliver() (+18 more)

### Community 6 - "post-card.tsx"
Cohesion: 0.15
Nodes (18): CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+10 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.06
Nodes (31): dependencies, class-variance-authority@^0.7.1, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32, next-themes@^0.4.6, nodemailer@^10.6.5 (+23 more)

### Community 8 - "actions/auth.ts"
Cohesion: 0.10
Nodes (34): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), signIn (+26 more)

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
Cohesion: 0.21
Nodes (15): dynamic, GlobalModerationPage(), Chip(), EmptyState(), SplitBar(), KarmaPanel(), ModeratesPanel(), ProfileComment (+7 more)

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

### Community 21 - "account-settings.tsx"
Cohesion: 0.14
Nodes (25): setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE, AccountSettings() (+17 more)

### Community 22 - "package.json"
Cohesion: 0.10
Nodes (20): author, bugs, url, @auth/prisma-adapter@^2.11.1, clsx@^2.1.1, react-dom@^19.3.1, description, homepage (+12 more)

### Community 23 - "services/posts.ts"
Cohesion: 0.08
Nodes (30): CommunityPage(), dynamic, Params, SearchParams, findPostCards(), NO_USER, postCardInclude(), PostCardRow (+22 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.15
Nodes (27): COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c(), SKELETONS (+19 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (29): CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle, Moderator (+21 more)

### Community 29 - "styleguide-client.tsx"
Cohesion: 0.13
Nodes (23): buildMockPosts(), metadata, StyleguidePage(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), PALETTE, Posts (+15 more)

### Community 30 - "panel.tsx"
Cohesion: 0.15
Nodes (13): ModLogTab(), Comment, ModerationPanel(), Moderator, ModLogEntry, PanelProps, Post, Report (+5 more)

### Community 31 - "services/communities.ts"
Cohesion: 0.14
Nodes (22): CommunityActionResult, createCommunityAction(), respondToInviteAction(), handleSubmit(), respond(), addRule(), canEditRules(), createCommunity() (+14 more)

### Community 32 - "toast.tsx"
Cohesion: 0.17
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 33 - "auth"
Cohesion: 0.17
Nodes (24): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+16 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.10
Nodes (32): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), EMPTY, Filter, FILTERS (+24 more)

### Community 35 - "Button"
Cohesion: 0.16
Nodes (19): lucide-react, react, resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), CommunityItem (+11 more)

### Community 36 - "cn"
Cohesion: 0.15
Nodes (19): radix-ui@^1.4.3, radix-ui, UserMenu(), MembershipActions(), CommunityPicker(), PostComposer(), DropdownMenu(), DropdownMenuCheckboxItem() (+11 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.15
Nodes (35): Comment, CommentsTab(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved(), Post (+27 more)

### Community 39 - "app-shell.tsx"
Cohesion: 0.12
Nodes (26): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+18 more)

### Community 41 - "post-page-client.tsx"
Cohesion: 0.16
Nodes (17): AuthPrompt(), AboutColumn(), CommunityRule, CommunityRulesCard(), PostPageClient(), PostPageCommunity, SORT_OPTIONS, SectionCard() (+9 more)

### Community 42 - "fail"
Cohesion: 0.20
Nodes (33): ModerationResult, NOT_SIGNED_IN, leaveCommunity(), AssignedModerator, assignModerator(), deleteCommunity(), deleteRule(), findPendingReport() (+25 more)

### Community 43 - "utils.ts"
Cohesion: 0.19
Nodes (12): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, Segment, StatTileProps (+4 more)

### Community 44 - "create-event-form.tsx"
Cohesion: 0.18
Nodes (13): createEventAction(), ModPreview(), u(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps (+5 more)

### Community 45 - "next"
Cohesion: 0.20
Nodes (10): next, LoginPage(), metadata, LoginForm(), handleSubmit(), GithubIcon(), OAuthButtons(), useFinishSignIn() (+2 more)

### Community 46 - "src/auth.ts"
Cohesion: 0.08
Nodes (24): next-auth, body, code, display, metadata, RootLayout(), viewport, CommunitiesPage() (+16 more)

### Community 47 - "profile-settings.tsx"
Cohesion: 0.19
Nodes (15): updateProfileAction(), MOCK, SettingsPreview(), ACCEPT, checkImage(), DisplayNameCard(), handleSubmit(), ImagesCard() (+7 more)

### Community 48 - "chip.tsx"
Cohesion: 0.20
Nodes (14): BrandPanel(), SHOWCASE, CommunityTheme(), ChipProps, chipVariants, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+6 more)

### Community 49 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 50 - "RulesEditor"
Cohesion: 0.17
Nodes (14): addRuleAction(), refreshRules(), reorderRulesAction(), deleteRuleAction(), CommunitySettingsPage(), dynamic, Params, EditableRule (+6 more)

### Community 51 - "loadSettings"
Cohesion: 0.19
Nodes (11): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PrivacySettingsPage(), dynamic (+3 more)

### Community 52 - "Input"
Cohesion: 0.36
Nodes (10): metadata, OnboardingPage(), OnboardingForm(), RegisterForm(), Availability, UsernameField(), useUsernameAvailability(), CharCount() (+2 more)

### Community 54 - "AuthShell"
Cohesion: 0.22
Nodes (10): ConfirmEmailPage(), metadata, metadata, RegisterPage(), metadata, StatusCard(), VerifyPage(), AuthShell() (+2 more)

### Community 55 - "community-card.tsx"
Cohesion: 0.42
Nodes (7): joinCommunityAction(), leaveCommunityAction(), CommunityCard(), CommunityCardData, JoinButton(), useMembership(), toggle()

### Community 56 - "actions/events.ts"
Cohesion: 0.29
Nodes (8): EventActionResult, rsvpEventAction(), Params, PostRedirectPage(), toggleRsvp(), getPostLocation(), ActionState, postPath()

### Community 57 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 58 - "settings-shell.tsx"
Cohesion: 0.33
Nodes (7): SettingsLayout(), RoutedSettingsShell(), SETTINGS_SECTIONS, SettingsSection, SettingsShell(), IconBadge(), iconBadgeVariants

### Community 59 - "event-ticket.tsx"
Cohesion: 0.29
Nodes (7): EventsPanel(), handleRsvp(), announceRsvp(), MONTH, TIME, WEEKDAY, handleRsvp()

### Community 60 - "preferences-settings.tsx"
Cohesion: 0.47
Nodes (4): dynamic, metadata, PreferencesSettingsPage(), PreferencesSettings()

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 332 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `toActionState`, `prisma.ts`, `[slug]/page.tsx`, `governance-tab.tsx`, `post-card.tsx`, `Runtime Dependencies`, `actions/auth.ts`, `user-profile-client.tsx`, `account-settings.tsx`, `package.json`, `services/posts.ts`, `community-page-client.tsx`, `styleguide-client.tsx`, `services/communities.ts`, `auth`, `notifications-client.tsx`, `Button`, `restrictions-tab.tsx`, `app-shell.tsx`, `post-page-client.tsx`, `fail`, `src/auth.ts`, `profile-settings.tsx`, `chip.tsx`, `RulesEditor`, `loadSettings`, `Input`, `next.config.ts`, `AuthShell`, `community-card.tsx`, `actions/events.ts`, `settings-shell.tsx`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `toActionState` be split into smaller, more focused modules?**
  _Cohesion score 0.10967741935483871 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `governance-tab.tsx`, `post-card.tsx`, `markdown-content.tsx`, `user-profile-client.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `community-page-client.tsx`, `styleguide-client.tsx`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `Button`, `restrictions-tab.tsx`, `app-shell.tsx`, `post-page-client.tsx`, `utils.ts`, `create-event-form.tsx`, `src/auth.ts`, `profile-settings.tsx`, `chip.tsx`, `RulesEditor`, `Input`, `AuthShell`, `community-card.tsx`, `settings-shell.tsx`, `event-ticket.tsx`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._
- **Should `governance-tab.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07617051013277429 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `[slug]/page.tsx`, `governance-tab.tsx`, `services/settings.ts`, `post-card.tsx`, `Runtime Dependencies`, `user-profile-client.tsx`, `account-settings.tsx`, `package.json`, `pages-preview.tsx`, `community-page-client.tsx`, `styleguide-client.tsx`, `panel.tsx`, `toast.tsx`, `notifications-client.tsx`, `cn`, `restrictions-tab.tsx`, `app-shell.tsx`, `post-page-client.tsx`, `utils.ts`, `create-event-form.tsx`, `next`, `src/auth.ts`, `profile-settings.tsx`, `chip.tsx`, `Input`, `AuthShell`, `community-card.tsx`, `settings-shell.tsx`, `event-ticket.tsx`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Should `Moderation Panel Spec (TASK.md)` be split into smaller, more focused modules?**
  _Cohesion score 0.07549361207897794 - nodes in this community are weakly interconnected._