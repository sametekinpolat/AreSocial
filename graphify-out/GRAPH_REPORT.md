# Graph Report - arel_social  (2026-12-10)

## Corpus Check
- 255 files · ~122,982 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .toml 1, .prisma 1)

## Summary
- 1629 nodes · 5561 edges · 89 communities (83 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 28 edges (avg confidence: 0.85)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `14b85e63`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- postPath
- services/communities.ts
- post-editor.tsx
- sample-content.ts
- schema.ts
- src/auth.ts
- auth
- Runtime Dependencies
- editor-preview.tsx
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- post-draft.ts
- ER: Communities & Moderation
- seed.ts
- ER: Auth & User Profiles
- SegmentedControl
- NPM Scripts
- account-settings.tsx
- services/settings.ts
- prisma.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- toast.tsx
- utils.ts
- format.ts
- cn
- ioredis
- Moderation Panel #39
- moderation.test.ts
- notifications-client.tsx
- Button
- post-card.tsx
- Chip
- AGENTS.md
- communities-page-client.tsx
- community-page-client.tsx
- services/moderation.ts
- cn
- Input
- next
- e2e-tests
- services/posts.ts
- chip.tsx
- repository
- overrides
- loadSettings
- [name]/moderation/page.tsx
- fixtures.ts
- auth-shell.tsx
- env
- create-event-form.tsx
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- home-page-client.tsx
- [slug]/page.tsx
- actions/auth.ts
- next-auth.d.ts
- post.ts
- rich-text-content.tsx
- password-strength.ts
- sanitizeRichText
- (main)/layout.tsx
- react
- toActionState
- User Stories and Acceptance Criteria
- link-popover.tsx
- media-draft-editor.tsx
- RulesEditor
- [username]/page.tsx
- Implementation Tasks
- media.ts
- Epic 6: User Restrictions
- Epic 8: Community Governance for Owners and Global Moderators
- Roles
- Epic 10: Safety, Edge Cases, and Error Handling
- Epic 1: Access Control and Role-Aware Entry
- Epic 3: Reports Queue
- Epic 4: Post Moderation
- respondToInviteAction
- Branch Strategy
- Suggested GitHub Structure

## God Nodes (most connected - your core abstractions)
1. `cn()` - 160 edges
2. `Button()` - 103 edges
3. `react` - 93 edges
4. `lucide-react` - 62 edges
5. `auth` - 62 edges
6. `Chip()` - 54 edges
7. `next` - 53 edges
8. `ok()` - 48 edges
9. `fail()` - 47 edges
10. `guard()` - 46 edges

## Surprising Connections (you probably didn't know these)
- `Goal` --references--> `CommunityRule`  [INFERRED]
  TASK.md → src/components/community/community-rules.tsx
- `lastEmailToken()` --indirect_call--> `sendEmailChangeEmail()`  [INFERRED]
  tests/integration/settings.test.ts → src/lib/mail.ts
- `makeComment()` --calls--> `createComment()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/comments.ts
- `reported()` --calls--> `reportComment()`  [EXTRACTED]
  tests/integration/moderation.test.ts → src/lib/services/comments.ts
- `makeCommunity()` --calls--> `createCommunity()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/communities.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (89 total, 6 thin omitted)

### Community 0 - "postPath"
Cohesion: 0.60
Nodes (4): Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 1 - "services/communities.ts"
Cohesion: 0.12
Nodes (22): CommunityActionResult, CommunityPage(), dynamic, Params, SearchParams, addRule(), canEditRules(), getCommunityIdByName() (+14 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.17
Nodes (15): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+7 more)

### Community 3 - "sample-content.ts"
Cohesion: 0.11
Nodes (30): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+22 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (25): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isRichTextEmpty(), isSafeHref(), MARK_TYPES (+17 more)

### Community 5 - "src/auth.ts"
Cohesion: 0.29
Nodes (6): authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 6 - "auth"
Cohesion: 0.21
Nodes (15): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+7 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.05
Nodes (43): dependencies, @auth/prisma-adapter@^2.11.1, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32, next-themes@^0.4.6 (+35 more)

### Community 8 - "editor-preview.tsx"
Cohesion: 0.22
Nodes (12): CarouselArrow(), EXTERNAL, hostOf(), LinkEmbed(), PhotoCarousel(), PostMediaView(), PostVideoPlayer(), LinkPreview (+4 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.06
Nodes (43): eslintConfig, author, bugs, url, description, devDependencies, eslint@^9, eslint-config-next@^16.5.1 (+35 more)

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

### Community 15 - "post-draft.ts"
Cohesion: 0.23
Nodes (14): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+6 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "SegmentedControl"
Cohesion: 0.16
Nodes (13): SettingsLayout(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME (+5 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.20
Nodes (10): scripts, build, dev, lint, start, test, test:coverage, test:e2e (+2 more)

### Community 21 - "account-settings.tsx"
Cohesion: 0.18
Nodes (20): setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE, AccountSettings() (+12 more)

### Community 22 - "services/settings.ts"
Cohesion: 0.11
Nodes (31): zod, sendEmailChangeEmail(), invalid(), isUniqueViolation(), asTheme(), cancelEmailChange(), changePassword(), confirmEmailChange() (+23 more)

### Community 23 - "prisma.ts"
Cohesion: 0.10
Nodes (22): EventActionResult, adapter, globalForPrisma, pool, prisma, findPostCards(), NO_USER, postCardInclude() (+14 more)

### Community 27 - "toast.tsx"
Cohesion: 0.06
Nodes (50): body, code, display, metadata, RootLayout(), viewport, COMMUNITIES, SKELETONS (+42 more)

### Community 28 - "utils.ts"
Cohesion: 0.11
Nodes (42): joinCommunityAction(), leaveCommunityAction(), AuthPrompt(), BrandPanel(), AboutColumn(), CommunityPageClient(), CommunityAvatar(), CommunityCard() (+34 more)

### Community 29 - "format.ts"
Cohesion: 0.17
Nodes (11): dynamic, GlobalModerationPage(), FULL, AGE_BUCKETS, formatRelativeDate(), groupByAge(), MONTH_YEAR, SHORT_DATE (+3 more)

### Community 30 - "cn"
Cohesion: 0.12
Nodes (21): radix-ui, Logo(), LogoMark(), NotificationItem(), CornerBadge(), DropdownMenuCheckboxItem(), DropdownMenuLabel(), DropdownMenuRadioItem() (+13 more)

### Community 32 - "Moderation Panel #39"
Cohesion: 0.12
Nodes (15): Current Schema Notes, Git and Issue Planning, Goal, Moderation Panel #39, Open Product Decisions, Permission Matrix, Practical Recommendation For Your Current Situation, Product Principles (+7 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.22
Nodes (21): vitest, getPost(), setup(), setup(), setup(), input(), ALL_PERMISSIONS, expectFail() (+13 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.14
Nodes (21): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), EMPTY, Filter, FILTERS (+13 more)

### Community 35 - "Button"
Cohesion: 0.15
Nodes (19): lucide-react, resendVerificationEmailAction(), sendInviteAction(), metadata, VerifyEmailPage(), metadata, StatusCard(), VerifyPage() (+11 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.10
Nodes (31): deletePostAction(), updatePostAction(), votePostAction(), UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx (+23 more)

### Community 37 - "Chip"
Cohesion: 0.05
Nodes (98): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+90 more)

### Community 39 - "communities-page-client.tsx"
Cohesion: 0.22
Nodes (11): next-auth, createCommunityAction(), CommunitiesPageClient(), CommunityItem, SORTERS, View, CreateCommunityForm(), handleSubmit() (+3 more)

### Community 41 - "community-page-client.tsx"
Cohesion: 0.11
Nodes (20): rsvpEventAction(), CommunityEvent, CommunityInfo, CommunityPageClientProps, CommunityPost, ComposerHandle, EventsPanel(), handleRsvp() (+12 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.21
Nodes (32): reportComment(), toggleSaveComment(), leaveCommunity(), reorderRules(), respondToInvite(), toggleRsvp(), assignModerator(), deleteCommunity() (+24 more)

### Community 43 - "cn"
Cohesion: 0.13
Nodes (24): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n() (+16 more)

### Community 44 - "Input"
Cohesion: 0.26
Nodes (16): completeOnboardingAction(), getIp(), registerAction(), OnboardingForm(), handleSubmit(), RegisterForm(), handleSubmit(), Availability (+8 more)

### Community 45 - "next"
Cohesion: 0.15
Nodes (17): next, checkUsernameAvailability(), loginAction(), loginWithGithub(), logoutAction(), LoginPage(), metadata, signIn (+9 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.12
Nodes (28): CreatePostState, PostActionResult, createComment(), deleteComment(), editComment(), findOwnComment(), locationSelect, toLocation() (+20 more)

### Community 48 - "chip.tsx"
Cohesion: 0.17
Nodes (18): CommunityComposer(), Avatar(), AvatarProps, SIZES, ChipProps, chipVariants, initialsFrom(), channelToLinear() (+10 more)

### Community 49 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 50 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 51 - "loadSettings"
Cohesion: 0.12
Nodes (20): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+12 more)

### Community 52 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "auth-shell.tsx"
Cohesion: 0.18
Nodes (12): ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), AuthShell(), SHOWCASE (+4 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "create-event-form.tsx"
Cohesion: 0.26
Nodes (10): createEventAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS, pad() (+2 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.14
Nodes (23): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+15 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "home-page-client.tsx"
Cohesion: 0.21
Nodes (9): FeedPost, FeedSort, HomePageClient(), JoinedCommunity, PostComposer(), SORT_OPTIONS, UpcomingEvents(), useComposeRequest() (+1 more)

### Community 62 - "[slug]/page.tsx"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 63 - "actions/auth.ts"
Cohesion: 0.11
Nodes (27): bcryptjs@^3.0.3, nodemailer@^10.6.5, rate-limiter-flexible@^10.0.1, bcryptjs, nodemailer, rate-limiter-flexible, deliver(), sendVerificationEmail() (+19 more)

### Community 64 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 65 - "post.ts"
Cohesion: 0.26
Nodes (12): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, CommentBodySchema, CreatePostSchema (+4 more)

### Community 66 - "rich-text-content.tsx"
Cohesion: 0.22
Nodes (11): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), Spoiler() (+3 more)

### Community 67 - "password-strength.ts"
Cohesion: 0.19
Nodes (12): @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2, @zxcvbn-ts/core, @zxcvbn-ts/language-common, @zxcvbn-ts/language-en, estimatePasswordStrength(), PasswordStrength (+4 more)

### Community 68 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 69 - "(main)/layout.tsx"
Cohesion: 0.33
Nodes (7): MainLayout(), dynamic, HomePage(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications(), getHomeFeed()

### Community 70 - "react"
Cohesion: 0.35
Nodes (5): react, CommentComposer(), CharCount(), fieldClassName, Textarea()

### Community 71 - "toActionState"
Cohesion: 0.28
Nodes (12): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), cancel() (+4 more)

### Community 72 - "User Stories and Acceptance Criteria"
Cohesion: 0.15
Nodes (13): Epic 2: Permission-Aware UI, Epic 5: Comment Moderation, Epic 7: Community Settings Moderation, Epic 9: Auditability and Moderation History, Story 2.1, Story 2.2, Story 5.1, Story 5.2 (+5 more)

### Community 73 - "link-popover.tsx"
Cohesion: 0.33
Nodes (6): LinkPopover(), apply(), Popover(), PopoverContent(), PopoverTrigger(), normalizeHref()

### Community 74 - "media-draft-editor.tsx"
Cohesion: 0.46
Nodes (7): LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), VideoDraft(), LocalMediaFile, MediaDraft

### Community 75 - "RulesEditor"
Cohesion: 0.23
Nodes (11): addRuleAction(), refreshRules(), reorderRulesAction(), CommunitySettingsPage(), dynamic, Params, RulesEditor(), handleAdd() (+3 more)

### Community 76 - "[username]/page.tsx"
Cohesion: 0.40
Nodes (4): dynamic, Params, UserProfilePage(), findProfileUser()

### Community 77 - "Implementation Tasks"
Cohesion: 0.25
Nodes (8): A. Data Model and Migration Tasks, B. Authorization Layer Tasks, C. Backend Moderation Action Tasks, D. Frontend Panel Tasks, E. Community Owner Management Tasks, F. Community Closure Tasks, G. Testing Tasks, Implementation Tasks

### Community 78 - "media.ts"
Cohesion: 0.29
Nodes (6): MEDIA_KINDS, MEDIA_UPLOADS_ENABLED, MediaKind, PostMediaInput, PostMediaInputSchema, uploadId

### Community 79 - "Epic 6: User Restrictions"
Cohesion: 0.40
Nodes (5): Epic 6: User Restrictions, Story 6.1, Story 6.2, Story 6.3, Story 6.4

### Community 80 - "Epic 8: Community Governance for Owners and Global Moderators"
Cohesion: 0.40
Nodes (5): Epic 8: Community Governance for Owners and Global Moderators, Story 8.1, Story 8.2, Story 8.3, Story 8.4

### Community 81 - "Roles"
Cohesion: 0.50
Nodes (4): 1. Global Moderator, 2. Community Moderator, 3. Community Owner, Roles

### Community 82 - "Epic 10: Safety, Edge Cases, and Error Handling"
Cohesion: 0.50
Nodes (4): Epic 10: Safety, Edge Cases, and Error Handling, Story 10.1, Story 10.2, Story 10.3

### Community 83 - "Epic 1: Access Control and Role-Aware Entry"
Cohesion: 0.50
Nodes (4): Epic 1: Access Control and Role-Aware Entry, Story 1.1, Story 1.2, Story 1.3

### Community 84 - "Epic 3: Reports Queue"
Cohesion: 0.50
Nodes (4): Epic 3: Reports Queue, Story 3.1, Story 3.2, Story 3.3

### Community 85 - "Epic 4: Post Moderation"
Cohesion: 0.50
Nodes (4): Epic 4: Post Moderation, Story 4.1, Story 4.2, Story 4.3

### Community 86 - "respondToInviteAction"
Cohesion: 1.00
Nodes (3): respondToInviteAction(), InviteActions(), respond()

### Community 87 - "Branch Strategy"
Cohesion: 0.67
Nodes (3): Branch Strategy, Option A: Best for Solo Work, Option B: Best for Strong Traceability

### Community 88 - "Suggested GitHub Structure"
Cohesion: 0.67
Nodes (3): Parent Issue, Suggested Child Issues, Suggested GitHub Structure

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 481 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `post-editor.tsx`, `sample-content.ts`, `Runtime Dependencies`, `editor-preview.tsx`, `Dev Dependencies`, `post-draft.ts`, `SegmentedControl`, `account-settings.tsx`, `toast.tsx`, `utils.ts`, `cn`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `Chip`, `communities-page-client.tsx`, `community-page-client.tsx`, `cn`, `Input`, `next`, `chip.tsx`, `loadSettings`, `auth-shell.tsx`, `create-event-form.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `rich-text-content.tsx`, `(main)/layout.tsx`, `link-popover.tsx`, `media-draft-editor.tsx`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/communities.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1164021164021164 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `postPath`, `services/communities.ts`, `sample-content.ts`, `auth`, `Runtime Dependencies`, `Dev Dependencies`, `SegmentedControl`, `account-settings.tsx`, `prisma.ts`, `toast.tsx`, `utils.ts`, `format.ts`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `Chip`, `communities-page-client.tsx`, `community-page-client.tsx`, `Input`, `services/posts.ts`, `loadSettings`, `[name]/moderation/page.tsx`, `fixtures.ts`, `auth-shell.tsx`, `communities-page-client.tsx`, `home-page-client.tsx`, `[slug]/page.tsx`, `toActionState`, `RulesEditor`, `[username]/page.tsx`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Should `sample-content.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1066066066066066 - nodes in this community are weakly interconnected._
- **Why does `Moderation Panel #39` connect `Moderation Panel #39` to `User Stories and Acceptance Criteria`, `Implementation Tasks`, `Roles`, `Branch Strategy`, `Suggested GitHub Structure`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07862903225806452 - nodes in this community are weakly interconnected._