# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 273 files · ~130,943 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1727 nodes · 5998 edges · 79 communities (70 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.85)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `db8dee0a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- styleguide-client.tsx
- services/settings.ts
- post-editor.tsx
- sample-content.ts
- schema.ts
- post-card.ts
- services/comments.ts
- dependencies
- storage.ts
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
- panel.tsx
- NPM Scripts
- set-password/page.tsx
- auth
- [slug]/page.tsx
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- toast.tsx
- community-page-client.tsx
- notifications-client.tsx
- cn
- actions/moderation.ts
- profile-settings.tsx
- moderation.test.ts
- media-worker.ts
- Button
- post-card.tsx
- posts-tab.tsx
- AGENTS.md
- restrictions-tab.tsx
- toast.tsx
- services/moderation.ts
- upload-client.ts
- processor.ts
- validations.test.ts
- e2e-tests
- services/posts.ts
- chip.tsx
- overrides
- validations/media.ts
- loadSettings
- services/communities.ts
- fixtures.ts
- next
- env
- account-settings.tsx
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- ioredis
- media-setup.ts
- actions/auth.ts
- lucide-react
- post.ts
- repository
- package.json
- sanitizeRichText
- validations.test.ts
- @prisma/client@^7.6.0
- @tiptap/starter-kit
- postPath
- media-draft-editor.tsx
- ActionAlert
- react-dom@^19.3.1
- Media uploads (#31, #100)
- eslint.config.mjs
- user-profile-client.tsx

## God Nodes (most connected - your core abstractions)
1. `cn()` - 162 edges
2. `Button()` - 104 edges
3. `react` - 95 edges
4. `auth` - 65 edges
5. `lucide-react` - 62 edges
6. `next` - 54 edges
7. `ok()` - 53 edges
8. `fail()` - 52 edges
9. `Chip()` - 52 edges
10. `guard()` - 50 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `lastEmailToken()` --indirect_call--> `sendEmailChangeEmail()`  [INFERRED]
  tests/integration/settings.test.ts → src/lib/mail.ts
- `makePost()` --calls--> `createPost()`  [EXTRACTED]
  tests/integration/factories.ts → src/lib/services/posts.ts
- `uploadThrough()` --calls--> `completeUpload()`  [EXTRACTED]
  tests/integration/media.test.ts → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (79 total, 9 thin omitted)

### Community 0 - "styleguide-client.tsx"
Cohesion: 0.19
Nodes (18): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), Section(), SettingsPreview() (+10 more)

### Community 1 - "services/settings.ts"
Cohesion: 0.26
Nodes (11): deliver(), sendEmailChangeEmail(), sendVerificationEmail(), checkRateLimit(), joinCommunity(), isUniqueViolation(), confirmEmailChange(), emailChangeIdentifier() (+3 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.13
Nodes (23): applyProfileImagesAction(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+15 more)

### Community 3 - "sample-content.ts"
Cohesion: 0.07
Nodes (49): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+41 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (23): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isSafeHref(), MARK_TYPES, MarkType (+15 more)

### Community 5 - "post-card.ts"
Cohesion: 0.14
Nodes (20): env(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaStorageConfig, publicMediaUrl(), REQUIRED, UPLOAD_URL_TTL_SECONDS (+12 more)

### Community 6 - "services/comments.ts"
Cohesion: 0.17
Nodes (22): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+14 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (39): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0, lucide-react@^1.7.0 (+31 more)

### Community 8 - "storage.ts"
Cohesion: 0.28
Nodes (14): getMediaConfig(), Clients, clients(), deleteKeys(), deleteRenditions(), deleteUploads(), globalForMedia, headUpload() (+6 more)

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
Cohesion: 0.19
Nodes (17): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+9 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "panel.tsx"
Cohesion: 0.11
Nodes (19): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME, Comment (+11 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "set-password/page.tsx"
Cohesion: 0.13
Nodes (22): setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordStrengthMeter(), TEXT_TONE, loadStrength(), PasswordStrengthState (+14 more)

### Community 22 - "auth"
Cohesion: 0.07
Nodes (52): reportCommentAction(), addRuleAction(), CommunityActionResult, createCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction(), createEventAction() (+44 more)

### Community 23 - "[slug]/page.tsx"
Cohesion: 0.16
Nodes (16): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+8 more)

### Community 27 - "toast.tsx"
Cohesion: 0.08
Nodes (46): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), COMMUNITIES, NotificationsPreview(), ago() (+38 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (28): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps (+20 more)

### Community 29 - "notifications-client.tsx"
Cohesion: 0.10
Nodes (20): components, previewComponents, EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS (+12 more)

### Community 30 - "cn"
Cohesion: 0.10
Nodes (28): radix-ui, react, BrandPanel(), SHOWCASE, Logo(), LogoMark(), CarouselArrow(), PhotoCarousel() (+20 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (37): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+29 more)

### Community 32 - "profile-settings.tsx"
Cohesion: 0.19
Nodes (10): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+2 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.13
Nodes (32): bcryptjs, vitest, adapter, globalForPrisma, pool, prisma, ip(), register() (+24 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.22
Nodes (11): Cleanup, globalForQueue, MEDIA_QUEUE, MediaJobName, mediaQueue(), ProcessMediaJob, redisConnection(), cleanupMedia() (+3 more)

### Community 35 - "Button"
Cohesion: 0.15
Nodes (19): lucide-react, resendVerificationEmailAction(), metadata, VerifyEmailPage(), SettingsLayout(), ResendVerification(), resend(), EditableRule (+11 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.10
Nodes (32): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+24 more)

### Community 37 - "posts-tab.tsx"
Cohesion: 0.18
Nodes (23): pinPostAction(), removeCommentAction(), removePostAction(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, NoPermission() (+15 more)

### Community 39 - "restrictions-tab.tsx"
Cohesion: 0.15
Nodes (23): resolveReportWithActionAction(), Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status, STATUS_LABEL (+15 more)

### Community 41 - "toast.tsx"
Cohesion: 0.17
Nodes (15): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+7 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.17
Nodes (37): CommunityModerationPage(), dynamic, Params, createComment(), reportComment(), leaveCommunity(), respondToInvite(), toggleRsvp() (+29 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.16
Nodes (19): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), useMediaUploads(), putFile() (+11 more)

### Community 44 - "processor.ts"
Cohesion: 0.14
Nodes (16): sharp@^0.35.6, sharp, isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime(), MediaRejectedError (+8 more)

### Community 45 - "validations.test.ts"
Cohesion: 0.23
Nodes (15): completeOnboardingAction(), registerAction(), metadata, OnboardingPage(), GithubIcon(), OAuthButtons(), OnboardingForm(), handleSubmit() (+7 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.08
Nodes (35): CommunityPage(), dynamic, Params, SearchParams, Params, PostRedirectPage(), attachPostImages(), checkPostImages() (+27 more)

### Community 48 - "chip.tsx"
Cohesion: 0.21
Nodes (15): Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle() (+7 more)

### Community 49 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 50 - "validations/media.ts"
Cohesion: 0.14
Nodes (13): ApplyProfileImagesSchema, CreateUploadInput, CreateUploadSchema, MEDIA_KINDS, MEDIA_PURPOSES, MediaKind, MediaRule, PHOTO_UPLOADS_ENABLED (+5 more)

### Community 51 - "loadSettings"
Cohesion: 0.14
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 52 - "services/communities.ts"
Cohesion: 0.10
Nodes (24): CommunitySettingsPage(), dynamic, Params, CommunitiesPage(), dynamic, metadata, getModerationContext(), getModeratorScope() (+16 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "next"
Cohesion: 0.13
Nodes (17): next, ConfirmEmailPage(), metadata, LoginPage(), metadata, metadata, RegisterPage(), metadata (+9 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "account-settings.tsx"
Cohesion: 0.13
Nodes (24): CreateCommunityForm(), nameProblem(), addHours(), combine(), CreateEventForm(), CreateEventFormProps, DURATIONS, pad() (+16 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.10
Nodes (32): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+24 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 63 - "actions/auth.ts"
Cohesion: 0.11
Nodes (25): checkUsernameAvailability(), getIp(), loginAction(), loginWithGithub(), logoutAction(), signIn, signOut, handleSubmit() (+17 more)

### Community 64 - "lucide-react"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 65 - "post.ts"
Cohesion: 0.15
Nodes (17): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, RichTextDoc, RichTextInline (+9 more)

### Community 66 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 67 - "package.json"
Cohesion: 0.06
Nodes (30): author, bugs, url, @aws-sdk/client-s3@^3.1188.0, clsx@^2.1.1, nodemailer@^10.6.5, react-markdown@^10.1.0, @tiptap/extensions@3.34.0 (+22 more)

### Community 68 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 69 - "validations.test.ts"
Cohesion: 0.17
Nodes (14): zod, passwordSchema(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, CreateEventSchema, ChangePasswordSchema (+6 more)

### Community 72 - "postPath"
Cohesion: 0.16
Nodes (13): next-auth, MOCK, authConfig, ACCEPT, DisplayNameCard(), ProfileSettings(), ProfileSettingsData, SaveStep (+5 more)

### Community 73 - "media-draft-editor.tsx"
Cohesion: 0.21
Nodes (15): LinkPopover(), apply(), AltTextButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+7 more)

### Community 74 - "ActionAlert"
Cohesion: 0.38
Nodes (7): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, HandleInput(), ActionAlert(), normalizeUsername()

### Community 78 - "react-dom@^19.3.1"
Cohesion: 0.21
Nodes (14): MediaNotConfiguredError, sourceKey(), enqueueProcessMedia(), applyProfileImages(), completeUpload(), createUpload(), getUploadStatuses(), IN_FLIGHT (+6 more)

### Community 80 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Flow, Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 86 - "user-profile-client.tsx"
Cohesion: 0.12
Nodes (36): class-variance-authority, dynamic, GlobalModerationPage(), AuthPrompt(), CommentComposer(), AboutColumn(), CommunityAvatar(), CommunityCard() (+28 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 471 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `cn` to `styleguide-client.tsx`, `post-editor.tsx`, `sample-content.ts`, `dependencies`, `post-draft.ts`, `panel.tsx`, `set-password/page.tsx`, `auth`, `[slug]/page.tsx`, `toast.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `actions/moderation.ts`, `profile-settings.tsx`, `Button`, `post-card.tsx`, `posts-tab.tsx`, `restrictions-tab.tsx`, `toast.tsx`, `upload-client.ts`, `validations.test.ts`, `chip.tsx`, `next`, `account-settings.tsx`, `communities-page-client.tsx`, `package.json`, `postPath`, `media-draft-editor.tsx`, `ActionAlert`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `post-editor.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12561576354679804 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `sample-content.ts`, `services/comments.ts`, `dependencies`, `set-password/page.tsx`, `auth`, `[slug]/page.tsx`, `toast.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `cn`, `actions/moderation.ts`, `profile-settings.tsx`, `Button`, `post-card.tsx`, `posts-tab.tsx`, `services/moderation.ts`, `upload-client.ts`, `validations.test.ts`, `services/posts.ts`, `loadSettings`, `services/communities.ts`, `fixtures.ts`, `account-settings.tsx`, `communities-page-client.tsx`, `actions/auth.ts`, `package.json`, `postPath`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **Should `sample-content.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0672316384180791 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `styleguide-client.tsx`, `post-editor.tsx`, `sample-content.ts`, `panel.tsx`, `set-password/page.tsx`, `toast.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `actions/moderation.ts`, `profile-settings.tsx`, `Button`, `post-card.tsx`, `posts-tab.tsx`, `restrictions-tab.tsx`, `toast.tsx`, `validations.test.ts`, `chip.tsx`, `next`, `account-settings.tsx`, `communities-page-client.tsx`, `media-draft-editor.tsx`, `ActionAlert`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09333333333333334 - nodes in this community are weakly interconnected._