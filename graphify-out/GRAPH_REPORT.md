# Graph Report - peaceful-booth-da74bb  (2026-12-11)

## Corpus Check
- 305 files · ~155,548 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 1958 nodes · 6881 edges · 90 communities (79 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 56 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e6344b57`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- create-event-form.tsx
- react
- processor.ts
- schema.ts
- validations/auth.ts
- page-skeletons.tsx
- dependencies
- post-card.ts
- devDependencies
- components.json
- env
- compilerOptions
- users
- with
- post-draft.ts
- communities
- prisma
- users
- validations/media.ts
- scripts
- editor-preview.tsx
- services/posts.ts
- services/communities.ts
- postcss.config.mjs
- graphify skill (/graphify trigger)
- { GET, POST }
- cn
- user-profile-client.tsx
- users.ts
- governance-tab.tsx
- restrictions-tab.tsx
- safe-fetch.ts
- prisma.ts
- src/auth.ts
- styleguide-client.tsx
- post-card.tsx
- rich-text-content.tsx
- AGENTS.md
- media-processing.test.ts
- toast.tsx
- ok
- profile-settings.tsx
- storage.ts
- lucide-react
- e2e-tests
- services/events.ts
- Chip
- auth
- Input
- loadSettings
- password-reset.ts
- fixtures.ts
- Button
- integration-tests
- editor-extensions.ts
- jobs
- media-draft-editor.tsx
- postgres
- ci.yaml
- actions/moderation.ts
- services/media.ts
- validations.test.ts
- community-page-client.tsx
- post.ts
- post-editor.tsx
- package.json
- account-settings.tsx
- link-preview-fetcher.ts
- RulesEditor
- [slug]/page.tsx
- hidden-photos.tsx
- reports-tab.tsx
- repository
- Media uploads (#31, #100)
- postPath
- next
- settings-preview.tsx
- overrides
- NotificationsClient
- @auth/prisma-adapter
- eslint.config.mjs
- remark-gfm
- (main)/layout.tsx
- class-variance-authority
- next-auth.d.ts
- communities/page.tsx
- pg
- @tiptap/pm@3.34.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 114 edges
3. `react` - 100 edges
4. `lucide-react` - 67 edges
5. `ok()` - 66 edges
6. `auth` - 65 edges
7. `fail()` - 64 edges
8. `guard()` - 58 edges
9. `next` - 58 edges
10. `Chip()` - 54 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Flow` --references--> `archiveEvidence()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (90 total, 11 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.25
Nodes (12): bullmq, enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob, MEDIA_QUEUE, MediaJobName, mediaQueue() (+4 more)

### Community 1 - "create-event-form.tsx"
Cohesion: 0.16
Nodes (15): createCommunityAction(), createEventAction(), CreateCommunityForm(), handleSubmit(), nameProblem(), addHours(), combine(), CreateEventForm() (+7 more)

### Community 2 - "react"
Cohesion: 0.10
Nodes (26): react, SHOWCASE, components, previewComponents, ACTIONS, DAY, FALLBACK, Group (+18 more)

### Community 3 - "processor.ts"
Cohesion: 0.23
Nodes (14): isBlockedHash(), SHA256_PATTERN, sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia() (+6 more)

### Community 4 - "schema.ts"
Cohesion: 0.12
Nodes (29): children(), isObj(), isRichTextEmpty(), MARK_TYPES, MarkType, Obj, RichTextBlockquote, RichTextBulletList (+21 more)

### Community 5 - "validations/auth.ts"
Cohesion: 0.15
Nodes (24): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+16 more)

### Community 6 - "page-skeletons.tsx"
Cohesion: 0.22
Nodes (19): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), CommentSkeleton() (+11 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (32): dependencies, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, file-type@^22.3.0, ioredis@^5.10.1, lucide-react@^1.7.0, next@^16.5.1 (+24 more)

### Community 8 - "post-card.ts"
Cohesion: 0.14
Nodes (21): publicMediaUrl(), displayUrl(), displayVariant(), MediaVariant, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, srcSet() (+13 more)

### Community 9 - "devDependencies"
Cohesion: 0.08
Nodes (24): devDependencies, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2, @types/pg@^8.20.0 (+16 more)

### Community 10 - "components.json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 11 - "env"
Cohesion: 0.25
Nodes (9): env, DATABASE_URL, E2E_DATABASE_URL, E2E_REDIS_URL, REQUIRE_REDIS, TEST_DATABASE_URL, TEST_REDIS_URL, env (+1 more)

### Community 12 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "users"
Cohesion: 0.21
Nodes (17): comment_edit_history, comment_votes, comments, communities, community_invites, community_moderators, direct_messages, events (+9 more)

### Community 14 - "with"
Cohesion: 0.25
Nodes (14): steps, steps, if, name, run, uses, with, steps (+6 more)

### Community 15 - "post-draft.ts"
Cohesion: 0.19
Nodes (17): handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData(), editToFormData() (+9 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "validations/media.ts"
Cohesion: 0.09
Nodes (31): getLinkPreviewAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, LinkPreviewLookup, POLL_DELAYS, useLinkPreview(), findLinkPreview() (+23 more)

### Community 20 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (46): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+38 more)

### Community 22 - "services/posts.ts"
Cohesion: 0.13
Nodes (30): Flow, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), visiblePostWhere, deleteComment() (+22 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.11
Nodes (29): CommunityActionResult, CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, addRule() (+21 more)

### Community 27 - "cn"
Cohesion: 0.08
Nodes (42): radix-ui@^1.4.3, radix-ui, AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+34 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.09
Nodes (34): ModPreview(), u(), BrandPanel(), RulesSettingsClient(), RulesSettingsClientProps, CommunityAvatar(), CommunityCard(), CommunityCardData (+26 more)

### Community 29 - "users.ts"
Cohesion: 0.31
Nodes (7): dynamic, Params, UserProfilePage(), getJoinedAmong(), findProfileUser(), getUserProfile(), ProfileUser

### Community 30 - "governance-tab.tsx"
Cohesion: 0.15
Nodes (14): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS (+6 more)

### Community 31 - "restrictions-tab.tsx"
Cohesion: 0.14
Nodes (33): removeCommentAction(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, UserAvatar(), Filter, isRemoved() (+25 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.15
Nodes (14): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+6 more)

### Community 33 - "prisma.ts"
Cohesion: 0.11
Nodes (35): vitest, adapter, globalForPrisma, pool, prisma, createComment(), reportComment(), getPost() (+27 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.18
Nodes (12): next-auth@5.0.0-beta.32, next-auth, CommunitySettingsPage(), dynamic, Params, authConfig, githubIPv4Fetch(), handlers (+4 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.12
Nodes (27): useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n(), PostPreview() (+19 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.07
Nodes (47): UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+39 more)

### Community 37 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 39 - "media-processing.test.ts"
Cohesion: 0.15
Nodes (11): sharp@^0.35.6, sharp, detectMime(), MediaRejectedError, ProcessedImage, ProcessedRendition, processImage(), MEDIA_RULES (+3 more)

### Community 41 - "toast.tsx"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 42 - "ok"
Cohesion: 0.10
Nodes (59): Evidence and retention, SIGNED_OUT, removalAccess(), requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, toggleSaveComment() (+51 more)

### Community 43 - "profile-settings.tsx"
Cohesion: 0.11
Nodes (29): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), ACCEPT, ImagesCard(), pick() (+21 more)

### Community 44 - "storage.ts"
Cohesion: 0.15
Nodes (21): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins, getMediaConfig(), BucketKind, bucketName(), Clients (+13 more)

### Community 45 - "lucide-react"
Cohesion: 0.18
Nodes (16): lucide-react, requestPasswordResetAction(), resendVerificationEmailAction(), ForgotPasswordPage(), metadata, metadata, VerifyEmailPage(), ForgotPasswordForm() (+8 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/events.ts"
Cohesion: 0.16
Nodes (12): EventActionResult, CommunityPage(), dynamic, Params, SearchParams, NO_USER, announcementBody(), createEvent() (+4 more)

### Community 48 - "Chip"
Cohesion: 0.16
Nodes (19): dynamic, GlobalModerationPage(), AvatarProps, SIZES, Chip(), ChipProps, chipVariants, isGlobalModerator() (+11 more)

### Community 49 - "auth"
Cohesion: 0.15
Nodes (25): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+17 more)

### Community 50 - "Input"
Cohesion: 0.27
Nodes (15): completeOnboardingAction(), getIp(), registerAction(), updateProfileAction(), OnboardingForm(), handleSubmit(), RegisterForm(), handleSubmit() (+7 more)

### Community 51 - "loadSettings"
Cohesion: 0.15
Nodes (15): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+7 more)

### Community 52 - "password-reset.ts"
Cohesion: 0.06
Nodes (46): pool, prisma, bcryptjs, ioredis, deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail() (+38 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (38): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+30 more)

### Community 54 - "Button"
Cohesion: 0.15
Nodes (17): ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), metadata, ResetPasswordPage() (+9 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (15): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, @tiptap/core, @tiptap/extension-superscript, @tiptap/extension-table (+7 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "media-draft-editor.tsx"
Cohesion: 0.20
Nodes (15): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+7 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "actions/moderation.ts"
Cohesion: 0.17
Nodes (30): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), dismissReportAction(), ModerationResult, muteUserAction() (+22 more)

### Community 62 - "services/media.ts"
Cohesion: 0.05
Nodes (65): Access levels, Cleanup, Health and alerts (#102), Jobs, Removed media and evidence (#103), dynamic, GET(), sameToken() (+57 more)

### Community 63 - "validations.test.ts"
Cohesion: 0.16
Nodes (15): zod, OnboardingSchema, RegisterSchema, SetPasswordSchema, AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema (+7 more)

### Community 64 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (40): rsvpEventAction(), AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost (+32 more)

### Community 65 - "post.ts"
Cohesion: 0.14
Nodes (19): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, RichTextDoc, RichTextInline (+11 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.14
Nodes (17): @tiptap/react@3.34.0, @tiptap/react, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+9 more)

### Community 67 - "package.json"
Cohesion: 0.09
Nodes (22): author, bugs, url, clsx@^2.1.1, @prisma/client@^7.6.0, rate-limiter-flexible@^10.0.1, react-dom@^19.3.1, description (+14 more)

### Community 68 - "account-settings.tsx"
Cohesion: 0.26
Nodes (14): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), viewerId(), AccountSettings(), EmailCard(), cancel(), handleSubmit() (+6 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (19): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+11 more)

### Community 70 - "RulesEditor"
Cohesion: 0.23
Nodes (12): addRuleAction(), refreshRules(), reorderRulesAction(), deleteRuleAction(), EditableRule, RulesEditor(), handleAdd(), handleDelete() (+4 more)

### Community 71 - "[slug]/page.tsx"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 72 - "hidden-photos.tsx"
Cohesion: 0.50
Nodes (4): getRemovedPostMediaAction(), HiddenPhotos(), State, HiddenMediaItem

### Community 73 - "reports-tab.tsx"
Cohesion: 0.25
Nodes (7): Report, ReportsTabProps, Status, STATUS_LABEL, USER_ACTIONS, Label(), ReportUserAction

### Community 74 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 75 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 76 - "postPath"
Cohesion: 0.60
Nodes (4): Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 77 - "next"
Cohesion: 0.13
Nodes (19): next, checkUsernameAvailability(), loginAction(), loginWithGithub(), logoutAction(), LoginPage(), metadata, signIn (+11 more)

### Community 78 - "settings-preview.tsx"
Cohesion: 0.20
Nodes (13): SettingsLayout(), MOCK, SettingsPreview(), PreferencesSettings(), ProfileSettings(), RoutedSettingsShell(), SETTINGS_SECTIONS, SettingsSection (+5 more)

### Community 79 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 80 - "NotificationsClient"
Cohesion: 0.23
Nodes (14): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), matches(), NotificationsClient(), markAllRead() (+6 more)

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 84 - "(main)/layout.tsx"
Cohesion: 0.27
Nodes (9): updateThemeAction(), MainLayout(), dynamic, HomePage(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications(), getThemePreference() (+1 more)

### Community 86 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 87 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 529 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `create-event-form.tsx`, `validations/auth.ts`, `page-skeletons.tsx`, `dependencies`, `post-draft.ts`, `validations/media.ts`, `editor-preview.tsx`, `cn`, `user-profile-client.tsx`, `governance-tab.tsx`, `restrictions-tab.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `rich-text-content.tsx`, `toast.tsx`, `profile-settings.tsx`, `lucide-react`, `Chip`, `Input`, `Button`, `media-draft-editor.tsx`, `community-page-client.tsx`, `post-editor.tsx`, `package.json`, `account-settings.tsx`, `[slug]/page.tsx`, `hidden-photos.tsx`, `reports-tab.tsx`, `next`, `settings-preview.tsx`, `(main)/layout.tsx`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.09898989898989899 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `create-event-form.tsx`, `react`, `validations/auth.ts`, `page-skeletons.tsx`, `editor-preview.tsx`, `user-profile-client.tsx`, `governance-tab.tsx`, `restrictions-tab.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `rich-text-content.tsx`, `toast.tsx`, `lucide-react`, `Chip`, `Input`, `Button`, `media-draft-editor.tsx`, `actions/moderation.ts`, `community-page-client.tsx`, `post-editor.tsx`, `RulesEditor`, `reports-tab.tsx`, `settings-preview.tsx`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12043010752688173 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `create-event-form.tsx`, `react`, `validations/auth.ts`, `dependencies`, `validations/media.ts`, `editor-preview.tsx`, `services/communities.ts`, `cn`, `user-profile-client.tsx`, `users.ts`, `governance-tab.tsx`, `restrictions-tab.tsx`, `src/auth.ts`, `post-card.tsx`, `toast.tsx`, `ok`, `profile-settings.tsx`, `lucide-react`, `services/events.ts`, `Chip`, `auth`, `Input`, `loadSettings`, `fixtures.ts`, `Button`, `actions/moderation.ts`, `community-page-client.tsx`, `package.json`, `account-settings.tsx`, `[slug]/page.tsx`, `postPath`, `settings-preview.tsx`, `NotificationsClient`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `validations/auth.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14623655913978495 - nodes in this community are weakly interconnected._