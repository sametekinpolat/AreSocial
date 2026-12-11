# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 309 files · ~156,151 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1976 nodes · 7006 edges · 85 communities (72 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 59 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `c1ffb4b7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- create-event-form.tsx
- react
- processor.ts
- schema.ts
- profile-settings.tsx
- styleguide-client.tsx
- dependencies
- post-card.ts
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
- toActionState
- NPM Scripts
- editor-preview.tsx
- services/posts.ts
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- cn
- user-profile-client.tsx
- [slug]/page.tsx
- Button
- restrictions-tab.tsx
- safe-fetch.ts
- media.test.ts
- post-card.tsx
- notifications-client.tsx
- home-page-client.tsx
- panel.tsx
- AGENTS.md
- RulesEditor
- governance-tab.tsx
- overrides
- upload-client.ts
- storage.ts
- app/layout.tsx
- e2e-tests
- result.ts
- chip.tsx
- auth
- health.ts
- src/auth.ts
- prisma.ts
- fixtures.ts
- next
- env
- CreateEventFormProps
- jobs
- media-draft-editor.tsx
- postgres
- ci.yaml
- services/moderation.ts
- services/media.ts
- services/settings.ts
- community-page-client.tsx
- post.ts
- post-editor.tsx
- package.json
- file-type
- link-preview-fetcher.ts
- app-shell.tsx
- shadcn@^4.1.1
- @tiptap/extension-superscript
- repository
- link-previews.test.ts
- sanitizeRichText
- EmptyState
- preferences-settings.tsx
- markdown-content.tsx
- HomePageClient
- next-auth.d.ts
- react-dom@^19.3.1
- tw-animate-css@^1.4.0
- @zxcvbn-ts/core

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 120 edges
3. `react` - 101 edges
4. `ok()` - 69 edges
5. `lucide-react` - 69 edges
6. `auth` - 69 edges
7. `fail()` - 66 edges
8. `guard()` - 61 edges
9. `next` - 61 edges
10. `Chip()` - 54 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
- `Flow` --references--> `updatePost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Flow` --references--> `archiveEvidence()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (85 total, 13 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.13
Nodes (25): Access levels, Cleanup, Jobs, Removed media and evidence (#103), bullmq, variantKeys(), failLinkPreview(), enqueueLinkPreview() (+17 more)

### Community 1 - "create-event-form.tsx"
Cohesion: 0.26
Nodes (11): createEventAction(), ModPreview(), u(), addHours(), combine(), CreateEventForm(), handleSubmit(), DURATIONS (+3 more)

### Community 2 - "react"
Cohesion: 0.10
Nodes (30): react, SettingsLayout(), MOCK, SettingsPreview(), SHOWCASE, PreferencesSettings(), ACCEPT, DisplayNameCard() (+22 more)

### Community 3 - "processor.ts"
Cohesion: 0.12
Nodes (21): sharp@^0.35.6, sharp, isBlockedHash(), SHA256_PATTERN, sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult (+13 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (27): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+19 more)

### Community 5 - "profile-settings.tsx"
Cohesion: 0.14
Nodes (35): completeOnboardingAction(), resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), OnboardingForm(), handleSubmit(), LEVELS (+27 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.13
Nodes (26): COMMUNITIES, SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading() (+18 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (34): dependencies, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, clsx@^2.1.1, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1 (+26 more)

### Community 8 - "post-card.ts"
Cohesion: 0.10
Nodes (27): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR (+19 more)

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

### Community 15 - "post-draft.ts"
Cohesion: 0.17
Nodes (20): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+12 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.15
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "toActionState"
Cohesion: 0.17
Nodes (15): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), createCommunityAction(), CreatePostState, PostActionResult, updatePostAction() (+7 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (48): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), PostPreview() (+40 more)

### Community 22 - "services/posts.ts"
Cohesion: 0.15
Nodes (25): attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), deleteComment(), findOwnComment(), locationSelect (+17 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.12
Nodes (28): CommunityActionResult, respondToInviteAction(), CommunityPage(), dynamic, Params, SearchParams, respond(), getModerationContext() (+20 more)

### Community 27 - "cn"
Cohesion: 0.11
Nodes (31): lucide-react, radix-ui, useDemoVideoUrl(), ProfilePreview(), PALETTE, Posts, StyleguideClient(), EventTicket() (+23 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.13
Nodes (34): joinCommunityAction(), leaveCommunityAction(), AuthPrompt(), BrandPanel(), CommentItem(), CommentThread(), AboutColumn(), CommunityPageClient() (+26 more)

### Community 29 - "[slug]/page.tsx"
Cohesion: 0.15
Nodes (18): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+10 more)

### Community 30 - "Button"
Cohesion: 0.12
Nodes (21): metadata, ResetPasswordPage(), CommunitiesPreview(), FeedbackPreview(), BlockButton(), CommentComposer(), Ctx, MAX_INDENT (+13 more)

### Community 31 - "restrictions-tab.tsx"
Cohesion: 0.15
Nodes (36): Comment, CommentsTab(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved(), Post (+28 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "media.test.ts"
Cohesion: 0.12
Nodes (38): vitest, createComment(), reportComment(), getPost(), block(), setup(), setup(), setup() (+30 more)

### Community 34 - "post-card.tsx"
Cohesion: 0.19
Nodes (13): rsvpEventAction(), deletePostAction(), EventsPanel(), handleRsvp(), MarkdownContent(), announceRsvp(), PostBody(), PostCard() (+5 more)

### Community 35 - "notifications-client.tsx"
Cohesion: 0.12
Nodes (17): EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, Message(), Notification (+9 more)

### Community 36 - "home-page-client.tsx"
Cohesion: 0.11
Nodes (20): UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort, JoinedCommunity, PostComposer(), SORT_OPTIONS (+12 more)

### Community 37 - "panel.tsx"
Cohesion: 0.14
Nodes (12): Comment, Moderator, ModLogEntry, PanelProps, Post, Report, Restriction, Rule (+4 more)

### Community 39 - "RulesEditor"
Cohesion: 0.23
Nodes (11): addRuleAction(), refreshRules(), reorderRulesAction(), CommunitySettingsPage(), dynamic, Params, RulesEditor(), handleAdd() (+3 more)

### Community 41 - "governance-tab.tsx"
Cohesion: 0.10
Nodes (23): InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput(), Switch(), SwitchCard() (+15 more)

### Community 42 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 43 - "upload-client.ts"
Cohesion: 0.08
Nodes (41): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+33 more)

### Community 44 - "storage.ts"
Cohesion: 0.11
Nodes (29): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins, env(), envNumber(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS (+21 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.23
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "result.ts"
Cohesion: 0.12
Nodes (16): EventActionResult, findLinkPreview(), toLinkPreviewState(), linkPreviewRateLimit, BlockedUser, announcementBody(), getLinkPreviewState(), normalizeLinkUrl() (+8 more)

### Community 48 - "chip.tsx"
Cohesion: 0.17
Nodes (18): CommunityComposer(), Avatar(), AvatarProps, SIZES, ChipProps, chipVariants, initialsFrom(), channelToLinear() (+10 more)

### Community 49 - "auth"
Cohesion: 0.19
Nodes (17): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+9 more)

### Community 50 - "health.ts"
Cohesion: 0.11
Nodes (15): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+7 more)

### Community 51 - "src/auth.ts"
Cohesion: 0.06
Nodes (43): logoutAction(), getNotificationsAction(), markAllReadAction(), markReadAction(), CommunitiesPage(), dynamic, metadata, dynamic (+35 more)

### Community 52 - "prisma.ts"
Cohesion: 0.08
Nodes (48): bcryptjs, ioredis, deliver(), sendPasswordResetEmail(), sendVerificationEmail(), estimatePasswordStrength(), PasswordStrength, passwordStrengthError() (+40 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (39): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+31 more)

### Community 54 - "next"
Cohesion: 0.07
Nodes (41): next, next-auth, checkUsernameAvailability(), getIp(), loginAction(), loginWithGithub(), registerAction(), requestPasswordResetAction() (+33 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "media-draft-editor.tsx"
Cohesion: 0.17
Nodes (18): draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+10 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/moderation.ts"
Cohesion: 0.05
Nodes (86): sendInviteAction(), assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction() (+78 more)

### Community 62 - "services/media.ts"
Cohesion: 0.08
Nodes (66): Evidence and retention, Flow, cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction() (+58 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.11
Nodes (23): zod, MainLayout(), ThemePreferenceSync(), countUnreadNotifications(), ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema() (+15 more)

### Community 64 - "community-page-client.tsx"
Cohesion: 0.13
Nodes (13): CommunityEvent, CommunityInfo, CommunityPageClientProps, CommunityPost, ComposerHandle, Moderator, Rule, SHORT_MONTH (+5 more)

### Community 65 - "post.ts"
Cohesion: 0.19
Nodes (14): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RICH_TEXT_LIMITS, RichTextDoc, BodyFields (+6 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.12
Nodes (22): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+14 more)

### Community 67 - "package.json"
Cohesion: 0.08
Nodes (24): author, bugs, url, @auth/prisma-adapter@^2.11.1, class-variance-authority@^0.7.1, next-themes@^0.4.6, @tiptap/extensions@3.34.0, @tiptap/react@3.34.0 (+16 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.16
Nodes (18): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+10 more)

### Community 70 - "app-shell.tsx"
Cohesion: 0.10
Nodes (32): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+24 more)

### Community 74 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 76 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 79 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 81 - "EmptyState"
Cohesion: 0.14
Nodes (15): dynamic, GlobalModerationPage(), BlockedNotice(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry (+7 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 85 - "HomePageClient"
Cohesion: 0.43
Nodes (6): dynamic, HomePage(), HomePageClient(), UpcomingEvents(), getUserCommunities(), getHomeFeed()

### Community 86 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 530 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `react`, `profile-settings.tsx`, `dependencies`, `toActionState`, `editor-preview.tsx`, `services/communities.ts`, `cn`, `user-profile-client.tsx`, `[slug]/page.tsx`, `Button`, `restrictions-tab.tsx`, `post-card.tsx`, `notifications-client.tsx`, `home-page-client.tsx`, `RulesEditor`, `governance-tab.tsx`, `upload-client.ts`, `app/layout.tsx`, `result.ts`, `auth`, `src/auth.ts`, `fixtures.ts`, `services/moderation.ts`, `services/media.ts`, `community-page-client.tsx`, `package.json`, `app-shell.tsx`, `EmptyState`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `media-worker.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13227513227513227 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `create-event-form.tsx`, `schema.ts`, `profile-settings.tsx`, `styleguide-client.tsx`, `dependencies`, `post-draft.ts`, `toActionState`, `editor-preview.tsx`, `cn`, `user-profile-client.tsx`, `[slug]/page.tsx`, `Button`, `restrictions-tab.tsx`, `post-card.tsx`, `notifications-client.tsx`, `home-page-client.tsx`, `panel.tsx`, `governance-tab.tsx`, `upload-client.ts`, `app/layout.tsx`, `chip.tsx`, `next`, `media-draft-editor.tsx`, `services/moderation.ts`, `services/settings.ts`, `community-page-client.tsx`, `post-editor.tsx`, `package.json`, `app-shell.tsx`, `EmptyState`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.09795918367346938 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `create-event-form.tsx`, `react`, `schema.ts`, `profile-settings.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `user-profile-client.tsx`, `Button`, `restrictions-tab.tsx`, `post-card.tsx`, `notifications-client.tsx`, `home-page-client.tsx`, `panel.tsx`, `RulesEditor`, `governance-tab.tsx`, `app/layout.tsx`, `chip.tsx`, `auth`, `next`, `media-draft-editor.tsx`, `services/moderation.ts`, `community-page-client.tsx`, `post-editor.tsx`, `app-shell.tsx`, `EmptyState`, `markdown-content.tsx`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `processor.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12413793103448276 - nodes in this community are weakly interconnected._