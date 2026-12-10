# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 279 files · ~138,962 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1786 nodes · 6250 edges · 84 communities (64 shown, 20 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 41 edges (avg confidence: 0.87)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `d149c28e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- auth
- post-editor.tsx
- processor.ts
- schema.ts
- RoutedSettingsShell
- editor-preview.tsx
- dependencies
- [username]/page.tsx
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
- confirm-email/page.tsx
- NPM Scripts
- Button
- toActionState
- [slug]/page.tsx
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- page-skeletons.tsx
- ComposerHandle
- notifications-client.tsx
- react
- actions/moderation.ts
- CreateEventFormProps
- moderation.test.ts
- media-worker.ts
- cn
- community-page-client.tsx
- NotificationsClient
- AGENTS.md
- keys.ts
- cn
- services/moderation.ts
- upload-client.ts
- storage.ts
- @aws-sdk/s3-request-presigner
- e2e-tests
- services/posts.ts
- chip.tsx
- create-event-form.tsx
- validations/media.ts
- loadSettings
- [name]/moderation/page.tsx
- fixtures.ts
- login/page.tsx
- env
- lucide-react
- jobs
- app-shell.tsx
- postgres
- ci.yaml
- actions/moderation.ts
- services/media.ts
- services/settings.ts
- bullmq
- post.ts
- media-draft-editor.tsx
- package.json
- @prisma/client@^7.6.0
- validations.test.ts
- home-page-client.tsx
- rate-limiter-flexible
- profile-settings.tsx
- media-draft-editor.tsx
- format.ts
- pages-preview.tsx
- shadcn@^4.1.1
- tailwind-merge
- @tiptap/extension-superscript
- @tiptap/extensions
- ThreadContext
- preferences-settings.tsx
- use-membership.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 107 edges
3. `react` - 97 edges
4. `auth` - 65 edges
5. `lucide-react` - 63 edges
6. `ok()` - 56 edges
7. `fail()` - 55 edges
8. `next` - 55 edges
9. `Chip()` - 54 edges
10. `guard()` - 53 edges

## Surprising Connections (you probably didn't know these)
- `Access levels` --references--> `getRemovedPostMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (84 total, 20 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.16
Nodes (21): Access levels, Cleanup, Jobs, Removed media and evidence (#103), variantKeys(), enqueueRelocateMedia(), globalForQueue, MEDIA_QUEUE (+13 more)

### Community 1 - "auth"
Cohesion: 0.22
Nodes (14): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+6 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.08
Nodes (36): @tiptap/react, applyProfileImagesAction(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+28 more)

### Community 3 - "processor.ts"
Cohesion: 0.26
Nodes (11): isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia(), processMedia(), deleteRenditions(), deleteUploads() (+3 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (36): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, children(), isObj(), isRichTextEmpty() (+28 more)

### Community 6 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (47): getRemovedPostMediaAction(), BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+39 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (34): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, lucide-react@^1.7.0, next@^16.5.1, nodemailer@^10.6.5 (+26 more)

### Community 8 - "[username]/page.tsx"
Cohesion: 0.40
Nodes (4): dynamic, Params, UserProfilePage(), findProfileUser()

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
Cohesion: 0.20
Nodes (16): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+8 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "confirm-email/page.tsx"
Cohesion: 0.60
Nodes (3): ConfirmEmailPage(), metadata, SessionRefresh()

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "Button"
Cohesion: 0.08
Nodes (65): lucide-react, next, react, checkUsernameAvailability(), SetPasswordPage(), metadata, VerifyEmailPage(), MOCK (+57 more)

### Community 22 - "toActionState"
Cohesion: 0.23
Nodes (14): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), EmailCard() (+6 more)

### Community 23 - "[slug]/page.tsx"
Cohesion: 0.06
Nodes (45): zod, addRuleAction(), CommunityActionResult, refreshRules(), reorderRulesAction(), respondToInviteAction(), EventActionResult, CreatePostState (+37 more)

### Community 27 - "page-skeletons.tsx"
Cohesion: 0.07
Nodes (50): useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n(), PostPreview() (+42 more)

### Community 29 - "notifications-client.tsx"
Cohesion: 0.26
Nodes (8): next-auth@5.0.0-beta.32, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 30 - "react"
Cohesion: 0.09
Nodes (24): components, previewComponents, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+16 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.08
Nodes (59): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, Comment, CommentsTab(), CommentsTabProps, GovernanceTab() (+51 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.11
Nodes (41): vitest, adapter, globalForPrisma, pool, prisma, createComment(), reportComment(), getPost() (+33 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.23
Nodes (14): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), matches(), NotificationsClient(), markAllRead() (+6 more)

### Community 35 - "cn"
Cohesion: 0.08
Nodes (31): metadata, OnboardingPage(), metadata, RegisterPage(), metadata, StatusCard(), VerifyPage(), AuthShell() (+23 more)

### Community 36 - "community-page-client.tsx"
Cohesion: 0.05
Nodes (91): rsvpEventAction(), dynamic, GlobalModerationPage(), UserMenu(), AuthPrompt(), CommentComposer(), CommentBody(), CommentItem() (+83 more)

### Community 37 - "NotificationsClient"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 39 - "keys.ts"
Cohesion: 0.12
Nodes (16): sharp@^0.35.6, sharp, mediaIdOfKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+8 more)

### Community 41 - "cn"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.13
Nodes (49): Evidence and retention, removalAccess(), toggleSaveComment(), addRule(), leaveCommunity(), respondToInvite(), sendInvite(), createEvent() (+41 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.10
Nodes (27): Flow, Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout, completeUploadAction() (+19 more)

### Community 44 - "storage.ts"
Cohesion: 0.16
Nodes (23): getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, REQUIRED, UPLOAD_URL_TTL_SECONDS, BucketKind (+15 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.13
Nodes (25): requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, attachPostImages(), checkPostImages(), MediaAttachError, deleteComment() (+17 more)

### Community 48 - "chip.tsx"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 49 - "create-event-form.tsx"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 50 - "validations/media.ts"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 51 - "loadSettings"
Cohesion: 0.14
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 52 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (31): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+23 more)

### Community 54 - "login/page.tsx"
Cohesion: 0.52
Nodes (4): LoginPage(), metadata, loginHref(), safeCallbackUrl()

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "lucide-react"
Cohesion: 0.18
Nodes (15): createEventAction(), ModPreview(), u(), addHours(), combine(), CreateEventForm(), handleSubmit(), DURATIONS (+7 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "app-shell.tsx"
Cohesion: 0.08
Nodes (38): createCommunityAction(), CommunitiesPage(), dynamic, metadata, AppShell(), AppShellProps, Badge(), buildNavItems() (+30 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "actions/moderation.ts"
Cohesion: 0.11
Nodes (37): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+29 more)

### Community 62 - "services/media.ts"
Cohesion: 0.08
Nodes (36): env(), evidenceRetentionDays(), isMediaConfigured(), MediaNotConfiguredError, publicMediaUrl(), displayUrl(), displayVariant(), sourceKey() (+28 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.05
Nodes (67): bcryptjs, completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction() (+59 more)

### Community 65 - "post.ts"
Cohesion: 0.20
Nodes (15): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, RichTextInline, BodyFields (+7 more)

### Community 66 - "media-draft-editor.tsx"
Cohesion: 0.17
Nodes (18): radix-ui, draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+10 more)

### Community 67 - "package.json"
Cohesion: 0.08
Nodes (24): author, bugs, url, clsx@^2.1.1, file-type@^22.3.0, next-themes@^0.4.6, tw-animate-css@^1.4.0, @zxcvbn-ts/language-common@^4.2.0 (+16 more)

### Community 69 - "validations.test.ts"
Cohesion: 0.26
Nodes (10): MainLayout(), dynamic, HomePage(), HomePageClient(), UpcomingEvents(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications() (+2 more)

### Community 70 - "home-page-client.tsx"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 72 - "profile-settings.tsx"
Cohesion: 0.60
Nodes (4): Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 74 - "format.ts"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 86 - "use-membership.ts"
Cohesion: 0.80
Nodes (4): joinCommunityAction(), leaveCommunityAction(), useMembership(), toggle()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 487 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Button` to `auth`, `editor-preview.tsx`, `dependencies`, `[username]/page.tsx`, `confirm-email/page.tsx`, `toActionState`, `[slug]/page.tsx`, `react`, `actions/moderation.ts`, `media-worker.ts`, `cn`, `community-page-client.tsx`, `cn`, `upload-client.ts`, `validations/media.ts`, `loadSettings`, `[name]/moderation/page.tsx`, `fixtures.ts`, `login/page.tsx`, `app-shell.tsx`, `actions/moderation.ts`, `services/settings.ts`, `package.json`, `profile-settings.tsx`, `(main)/settings/page.tsx`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `post-editor.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07928118393234672 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Button` to `post-editor.tsx`, `editor-preview.tsx`, `dependencies`, `post-draft.ts`, `confirm-email/page.tsx`, `page-skeletons.tsx`, `react`, `actions/moderation.ts`, `cn`, `community-page-client.tsx`, `NotificationsClient`, `cn`, `upload-client.ts`, `chip.tsx`, `validations/media.ts`, `lucide-react`, `app-shell.tsx`, `media-draft-editor.tsx`, `package.json`, `validations.test.ts`, `use-membership.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08748615725359911 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `post-editor.tsx`, `media-draft-editor.tsx`, `community-page-client.tsx`, `NotificationsClient`, `editor-preview.tsx`, `cn`, `loadSettings`, `Button`, `lucide-react`, `app-shell.tsx`, `page-skeletons.tsx`, `react`, `actions/moderation.ts`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `editor-preview.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06662770309760374 - nodes in this community are weakly interconnected._