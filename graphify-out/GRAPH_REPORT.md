# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 207 files · ~99,546 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1286 nodes · 4494 edges · 67 communities (59 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.86)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `2f304d26`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/settings.ts
- prisma.ts
- users.ts
- governance-tab.tsx
- Moderation Panel Spec (TASK.md)
- (main)/layout.tsx
- utils.ts
- Runtime Dependencies
- account.ts
- Dev Dependencies
- shadcn Component Config
- markdown-content.tsx
- TypeScript Config
- ER: Content & Interactions
- CI Workflow
- (main)/moderation/page.tsx
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- ESLint Config
- NPM Scripts
- account-settings.tsx
- validations.test.ts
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
- auth
- Button
- cn
- restrictions-tab.tsx
- AGENTS.md
- app-shell.tsx
- home-page-client.tsx
- fail
- notifications-client.tsx
- react
- actions/auth.ts
- src/auth.ts
- profile-settings.tsx
- chip.tsx
- overrides
- RulesEditor
- loadSettings
- Input
- next.config.ts
- AuthShell
- password-strength.ts
- [id]/page.tsx
- result.ts
- lucide-react
- reports-tab.tsx
- governance-tab.tsx
- format.ts
- [slug]/page.tsx
- invite-user-form.tsx
- next-auth.d.ts
- styleguide/page.tsx
- CreateEventFormProps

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
- `respond()` --calls--> `respondToInviteAction()`  [EXTRACTED]
  src/components/notifications/notifications-client.tsx → src/actions/communities.ts
- `dismiss()` --calls--> `dismissReportAction()`  [EXTRACTED]
  src/components/moderation/reports-tab.tsx → src/actions/moderation.ts
- `confirmResolve()` --calls--> `resolveReportWithActionAction()`  [EXTRACTED]
  src/components/moderation/reports-tab.tsx → src/actions/moderation.ts
- `handleDelete()` --calls--> `deleteRuleAction()`  [EXTRACTED]
  src/components/communities/rules-editor.tsx → src/actions/moderation.ts
- `handleSubmit()` --calls--> `changePasswordAction()`  [EXTRACTED]
  src/components/settings/account-settings.tsx → src/actions/settings.ts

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

## Communities (67 total, 8 thin omitted)

### Community 0 - "services/settings.ts"
Cohesion: 0.20
Nodes (19): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), cancel() (+11 more)

### Community 1 - "prisma.ts"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 2 - "users.ts"
Cohesion: 0.31
Nodes (7): dynamic, Params, UserProfilePage(), getJoinedAmong(), findProfileUser(), getUserProfile(), ProfileUser

### Community 3 - "governance-tab.tsx"
Cohesion: 0.13
Nodes (36): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+28 more)

### Community 4 - "Moderation Panel Spec (TASK.md)"
Cohesion: 0.08
Nodes (36): Shared server-side authorization helpers, Backend moderation server actions / route handlers, canManagePosts permission flag, canManageSettings permission flag, canRestrictUsers permission flag, Comment model, Comment Moderation (Epic 5), Community model (+28 more)

### Community 5 - "(main)/layout.tsx"
Cohesion: 0.26
Nodes (10): MainLayout(), dynamic, HomePage(), HomePageClient(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications(), getHomeFeed() (+2 more)

### Community 6 - "utils.ts"
Cohesion: 0.10
Nodes (31): rsvpEventAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), EventsPanel(), handleRsvp() (+23 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.07
Nodes (30): dependencies, @auth/prisma-adapter@^2.11.1, class-variance-authority@^0.7.1, clsx@^2.1.1, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1, nodemailer@^10.6.5 (+22 more)

### Community 8 - "account.ts"
Cohesion: 0.17
Nodes (18): deliver(), sendEmailChangeEmail(), sendVerificationEmail(), passwordStrengthError(), checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage() (+10 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.06
Nodes (41): author, bugs, url, description, devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4 (+33 more)

### Community 10 - "shadcn Component Config"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 12 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "ER: Content & Interactions"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "CI Workflow"
Cohesion: 0.07
Nodes (31): concurrency, cancel-in-progress, group, DATABASE_URL, jobs, test-and-lint, unit-tests, name (+23 more)

### Community 15 - "(main)/moderation/page.tsx"
Cohesion: 0.60
Nodes (4): dynamic, GlobalModerationPage(), getPlatformModerationOverview(), isGlobalModerator()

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
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, start, test, test:coverage, test:e2e (+1 more)

### Community 21 - "account-settings.tsx"
Cohesion: 0.20
Nodes (18): setPasswordAction(), SetPasswordPage(), handleSubmit(), PasswordInput(), PasswordStrengthMeter(), AccountSettings(), EmailCard(), LinkedAccountsCard() (+10 more)

### Community 22 - "validations.test.ts"
Cohesion: 0.12
Nodes (23): zod, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, SetPasswordSchema, usernameSchema, AddRuleSchema (+15 more)

### Community 23 - "services/posts.ts"
Cohesion: 0.09
Nodes (29): CommunityPage(), dynamic, Params, SearchParams, adapter, globalForPrisma, pool, prisma (+21 more)

### Community 27 - "pages-preview.tsx"
Cohesion: 0.10
Nodes (34): COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c(), SKELETONS (+26 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.10
Nodes (36): joinCommunityAction(), leaveCommunityAction(), AuthPrompt(), BrandPanel(), AboutColumn(), CommunityEvent, CommunityInfo, CommunityPageClient() (+28 more)

### Community 29 - "styleguide-client.tsx"
Cohesion: 0.18
Nodes (18): CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), SettingsPreview(), PALETTE, Posts, Section(), StyleguideClient() (+10 more)

### Community 30 - "panel.tsx"
Cohesion: 0.11
Nodes (19): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME, Comment (+11 more)

### Community 31 - "services/communities.ts"
Cohesion: 0.19
Nodes (18): CommunityActionResult, createCommunityAction(), respondToInviteAction(), handleSubmit(), addRule(), canEditRules(), createCommunity(), getCommunityIdByName() (+10 more)

### Community 32 - "toast.tsx"
Cohesion: 0.09
Nodes (24): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+16 more)

### Community 33 - "auth"
Cohesion: 0.18
Nodes (20): CommentActionResult, reportCommentAction(), saveCommentAction(), CommentLocation, createComment(), deleteComment(), editComment(), findOwnComment() (+12 more)

### Community 34 - "auth"
Cohesion: 0.24
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), auth, matches(), NotificationsClient() (+7 more)

### Community 35 - "Button"
Cohesion: 0.26
Nodes (11): class-variance-authority, resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), CreateCommunityForm(), nameProblem() (+3 more)

### Community 36 - "cn"
Cohesion: 0.10
Nodes (31): deleteCommentAction(), editCommentAction(), refreshPost(), voteCommentAction(), UserMenu(), CommentBody(), CommentItem(), CommentThread() (+23 more)

### Community 37 - "restrictions-tab.tsx"
Cohesion: 0.18
Nodes (27): EditableRule, Comment, CommentsTab(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved() (+19 more)

### Community 39 - "app-shell.tsx"
Cohesion: 0.08
Nodes (37): radix-ui@^1.4.3, radix-ui, CommunitiesPage(), dynamic, metadata, AppShell(), AppShellProps, Badge() (+29 more)

### Community 41 - "home-page-client.tsx"
Cohesion: 0.17
Nodes (14): createPostAction(), CommunityComposer(), handleSubmit(), FeedPost, FeedSort, JoinedCommunity, PostComposer(), submitPost() (+6 more)

### Community 42 - "fail"
Cohesion: 0.21
Nodes (31): leaveCommunity(), toggleRsvp(), assignModerator(), deleteCommunity(), deleteRule(), findPendingReport(), findUserByUsername(), hasActiveRestriction() (+23 more)

### Community 43 - "notifications-client.tsx"
Cohesion: 0.12
Nodes (19): LEVELS, TEXT_TONE, EMPTY, Filter, FILTERS, InviteActions(), respond(), Kind (+11 more)

### Community 44 - "react"
Cohesion: 0.11
Nodes (20): react, createCommentAction(), ModPreview(), u(), CommentComposer(), submit(), addHours(), combine() (+12 more)

### Community 45 - "actions/auth.ts"
Cohesion: 0.17
Nodes (17): checkUsernameAvailability(), getIp(), loginAction(), loginWithGithub(), logoutAction(), LoginPage(), metadata, signIn (+9 more)

### Community 46 - "src/auth.ts"
Cohesion: 0.26
Nodes (8): next-auth@5.0.0-beta.32, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 47 - "profile-settings.tsx"
Cohesion: 0.27
Nodes (10): ACCEPT, checkImage(), ImagesCard(), pick(), ProfileSettings(), ProfileSettingsData, useImagePreview(), ReadOnlyRow() (+2 more)

### Community 48 - "chip.tsx"
Cohesion: 0.24
Nodes (13): CommunityTheme(), ChipProps, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor() (+5 more)

### Community 49 - "overrides"
Cohesion: 0.27
Nodes (6): overrides, effect, nodemailer, repository, type, url

### Community 50 - "RulesEditor"
Cohesion: 0.23
Nodes (11): addRuleAction(), refreshRules(), reorderRulesAction(), CommunitySettingsPage(), dynamic, Params, RulesEditor(), handleAdd() (+3 more)

### Community 51 - "loadSettings"
Cohesion: 0.12
Nodes (20): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+12 more)

### Community 52 - "Input"
Cohesion: 0.33
Nodes (13): completeOnboardingAction(), registerAction(), OnboardingForm(), handleSubmit(), RegisterForm(), handleSubmit(), Availability, UsernameField() (+5 more)

### Community 54 - "AuthShell"
Cohesion: 0.16
Nodes (15): ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), metadata, StatusCard() (+7 more)

### Community 55 - "password-strength.ts"
Cohesion: 0.15
Nodes (13): @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2, vitest@^5.1.2, vitest, @zxcvbn-ts/core, @zxcvbn-ts/language-common, @zxcvbn-ts/language-en (+5 more)

### Community 56 - "[id]/page.tsx"
Cohesion: 0.67
Nodes (3): Params, PostRedirectPage(), getPostLocation()

### Community 57 - "result.ts"
Cohesion: 0.21
Nodes (7): createEventAction(), EventActionResult, handleSubmit(), ActionState, ServiceErrorCode, ServiceFail, ServiceOk

### Community 58 - "lucide-react"
Cohesion: 0.18
Nodes (11): lucide-react, next, SettingsLayout(), MOCK, RulesSettingsClientProps, RoutedSettingsShell(), SETTINGS_SECTIONS, SettingsSection (+3 more)

### Community 59 - "reports-tab.tsx"
Cohesion: 0.18
Nodes (11): Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status, STATUS_LABEL, USER_ACTIONS (+3 more)

### Community 60 - "governance-tab.tsx"
Cohesion: 0.22
Nodes (9): GovernanceTabProps, Moderator, Perms, PERMS, HandleInput(), ActionMessage, Switch(), SwitchCard() (+1 more)

### Community 61 - "format.ts"
Cohesion: 0.27
Nodes (7): AGE_BUCKETS, formatRelativeDate(), groupByAge(), initialsFrom(), MONTH_YEAR, SHORT_DATE, NOW

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 63 - "invite-user-form.tsx"
Cohesion: 0.52
Nodes (5): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, normalizeUsername()

### Community 64 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 65 - "styleguide/page.tsx"
Cohesion: 0.50
Nodes (3): buildMockPosts(), metadata, StyleguidePage()

## Knowledge Gaps
- **16 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+11 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 345 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `(main)/layout.tsx`, `utils.ts`, `Runtime Dependencies`, `Dev Dependencies`, `account-settings.tsx`, `pages-preview.tsx`, `community-page-client.tsx`, `styleguide-client.tsx`, `panel.tsx`, `toast.tsx`, `Button`, `cn`, `restrictions-tab.tsx`, `app-shell.tsx`, `home-page-client.tsx`, `notifications-client.tsx`, `actions/auth.ts`, `profile-settings.tsx`, `chip.tsx`, `loadSettings`, `Input`, `AuthShell`, `lucide-react`, `reports-tab.tsx`, `governance-tab.tsx`, `[slug]/page.tsx`, `invite-user-form.tsx`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _16 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `governance-tab.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13063063063063063 - nodes in this community are weakly interconnected._
- **Why does `next` connect `lucide-react` to `services/settings.ts`, `prisma.ts`, `users.ts`, `governance-tab.tsx`, `utils.ts`, `Runtime Dependencies`, `Dev Dependencies`, `(main)/moderation/page.tsx`, `account-settings.tsx`, `services/posts.ts`, `community-page-client.tsx`, `services/communities.ts`, `toast.tsx`, `auth`, `auth`, `Button`, `cn`, `restrictions-tab.tsx`, `app-shell.tsx`, `home-page-client.tsx`, `notifications-client.tsx`, `actions/auth.ts`, `profile-settings.tsx`, `RulesEditor`, `loadSettings`, `Input`, `next.config.ts`, `AuthShell`, `[id]/page.tsx`, `result.ts`, `governance-tab.tsx`, `[slug]/page.tsx`, `styleguide/page.tsx`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Should `Moderation Panel Spec (TASK.md)` be split into smaller, more focused modules?**
  _Cohesion score 0.07549361207897794 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `governance-tab.tsx`, `utils.ts`, `markdown-content.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `community-page-client.tsx`, `styleguide-client.tsx`, `panel.tsx`, `toast.tsx`, `Button`, `restrictions-tab.tsx`, `app-shell.tsx`, `home-page-client.tsx`, `notifications-client.tsx`, `react`, `chip.tsx`, `RulesEditor`, `loadSettings`, `Input`, `AuthShell`, `lucide-react`, `reports-tab.tsx`, `governance-tab.tsx`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `utils.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10359408033826638 - nodes in this community are weakly interconnected._