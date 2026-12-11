# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 309 files · ~157,091 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1979 nodes · 7037 edges · 81 communities (74 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 59 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `cf5db3ef`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- account-settings.tsx
- react
- processor.ts
- schema.ts
- set-password/page.tsx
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
- services/notifications.ts
- NPM Scripts
- editor-preview.tsx
- services/posts.ts
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- styleguide-client.tsx
- user-profile-client.tsx
- [slug]/page.tsx
- Input
- restrictions-tab.tsx
- safe-fetch.ts
- media.test.ts
- AuthShell
- comment-thread.tsx
- cn
- validations/auth.ts
- AGENTS.md
- services/events.ts
- lucide-react
- overrides
- post-editor.tsx
- services/media.ts
- app/layout.tsx
- e2e-tests
- actions/media.ts
- chip.tsx
- auth
- Media uploads (#31, #100)
- loadSettings
- prisma.ts
- fixtures.ts
- login-form.tsx
- env
- CreateEventFormProps
- jobs
- media-draft-editor.tsx
- postgres
- ci.yaml
- services/moderation.ts
- services/media.ts
- services/settings.ts
- actions/auth.ts
- post.ts
- editor-extensions.ts
- package.json
- lib/comments.ts
- link-preview-fetcher.ts
- app-shell.tsx
- media-setup.ts
- NotificationsPreview
- ioredis
- repository
- sanitizeRichText
- upload-client.ts
- preferences-settings.tsx
- markdown-content.tsx
- src/auth.ts
- next-auth.d.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 120 edges
3. `react` - 101 edges
4. `lucide-react` - 70 edges
5. `ok()` - 69 edges
6. `auth` - 69 edges
7. `fail()` - 66 edges
8. `guard()` - 61 edges
9. `next` - 61 edges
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
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (81 total, 7 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.12
Nodes (20): Health and alerts (#102), bullmq, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth (+12 more)

### Community 1 - "account-settings.tsx"
Cohesion: 0.19
Nodes (18): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), updateProfileAction(), viewerId(), AccountSettings(), EmailCard(), cancel() (+10 more)

### Community 2 - "react"
Cohesion: 0.09
Nodes (32): react, SettingsLayout(), MOCK, BrandPanel(), SHOWCASE, Logo(), LogoMark(), ACTIONS (+24 more)

### Community 3 - "processor.ts"
Cohesion: 0.12
Nodes (28): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), MediaVariants, renditionKey() (+20 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (26): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), MARK_TYPES (+18 more)

### Community 5 - "set-password/page.tsx"
Cohesion: 0.22
Nodes (15): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+7 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.22
Nodes (19): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), CommentSkeleton() (+11 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0, ioredis@^5.10.1, lucide-react@^1.7.0 (+27 more)

### Community 8 - "post-card.ts"
Cohesion: 0.15
Nodes (17): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+9 more)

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
Nodes (18): handleEditSubmit(), Status, usePostComposer(), reset(), submit(), moveById(), draftProblem(), draftToFormData() (+10 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.15
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "services/notifications.ts"
Cohesion: 0.16
Nodes (21): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), Params, PostRedirectPage(), matches() (+13 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.06
Nodes (50): Link previews (#104), BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata (+42 more)

### Community 22 - "services/posts.ts"
Cohesion: 0.12
Nodes (31): requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages() (+23 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.10
Nodes (31): addRuleAction(), CommunityActionResult, joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction(), sendInviteAction() (+23 more)

### Community 27 - "styleguide-client.tsx"
Cohesion: 0.12
Nodes (28): useDemoVideoUrl(), ModPreview(), u(), FeedbackPreview(), ProfilePreview(), SettingsPreview(), PALETTE, Posts (+20 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.13
Nodes (25): CommentComposer(), AboutColumn(), CommunityCard(), CommunityCardData, CommunityRule, CommunityRulesCard(), JoinButton(), PostPageClient() (+17 more)

### Community 29 - "[slug]/page.tsx"
Cohesion: 0.13
Nodes (24): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+16 more)

### Community 30 - "Input"
Cohesion: 0.27
Nodes (15): completeOnboardingAction(), requestPasswordResetAction(), metadata, OnboardingPage(), ForgotPasswordForm(), handleSubmit(), OnboardingForm(), handleSubmit() (+7 more)

### Community 31 - "restrictions-tab.tsx"
Cohesion: 0.09
Nodes (54): class-variance-authority, EditableRule, Comment, CommentsTab(), CommentsTabProps, ModLogTab(), NoPermission(), UserAvatar() (+46 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "media.test.ts"
Cohesion: 0.10
Nodes (43): vitest, adapter, globalForPrisma, pool, prisma, createCommunity(), getPost(), setup() (+35 more)

### Community 34 - "AuthShell"
Cohesion: 0.17
Nodes (12): ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, RegisterPage(), ResetPasswordPage(), metadata (+4 more)

### Community 35 - "comment-thread.tsx"
Cohesion: 0.08
Nodes (38): dynamic, GlobalModerationPage(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread() (+30 more)

### Community 36 - "cn"
Cohesion: 0.06
Nodes (52): UserMenu(), CommunityEvent, CommunityInfo, CommunityPageClientProps, CommunityPost, ComposerHandle, EventsPanel(), handleRsvp() (+44 more)

### Community 37 - "validations/auth.ts"
Cohesion: 0.17
Nodes (13): estimatePasswordStrength(), SITE_WORDS, userInputWords(), zxcvbn, AUTH_LIMITS, ForgotPasswordSchema, LoginSchema, OnboardingSchema (+5 more)

### Community 39 - "services/events.ts"
Cohesion: 0.19
Nodes (10): CommunityPage(), dynamic, Params, SearchParams, NO_USER, getCommunityOverview(), getUpcomingEvents(), getCommunityPosts() (+2 more)

### Community 41 - "lucide-react"
Cohesion: 0.08
Nodes (35): lucide-react, metadata, VerifyEmailPage(), ResendVerification(), BlockButton(), BlockedNotice(), InviteUserForm(), InviteUserFormProps (+27 more)

### Community 42 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 43 - "post-editor.tsx"
Cohesion: 0.08
Nodes (36): applyProfileImagesAction(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+28 more)

### Community 44 - "services/media.ts"
Cohesion: 0.08
Nodes (50): Jobs, SHA256_PATTERN, env(), envNumber(), evidenceRetentionDays(), formatBytes(), getMediaConfig(), isMediaConfigured() (+42 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.20
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "actions/media.ts"
Cohesion: 0.15
Nodes (17): Result, SIGNED_OUT, ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, queueFetch() (+9 more)

### Community 48 - "chip.tsx"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 49 - "auth"
Cohesion: 0.10
Nodes (37): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction() (+29 more)

### Community 50 - "Media uploads (#31, #100)"
Cohesion: 0.17
Nodes (10): Access levels, Cleanup, Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally, Scaling notes, Security model (+2 more)

### Community 51 - "loadSettings"
Cohesion: 0.16
Nodes (14): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+6 more)

### Community 52 - "prisma.ts"
Cohesion: 0.11
Nodes (36): bcryptjs, deliver(), sendPasswordResetEmail(), sendVerificationEmail(), passwordStrengthError(), checkRateLimit(), emailRateLimit, ensureRedisReady() (+28 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (39): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+31 more)

### Community 54 - "login-form.tsx"
Cohesion: 0.22
Nodes (11): loginAction(), LoginPage(), metadata, LoginForm(), handleSubmit(), GithubIcon(), OAuthButtons(), useFinishSignIn() (+3 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "media-draft-editor.tsx"
Cohesion: 0.12
Nodes (25): getLinkPreviewAction(), requestLinkPreviewAction(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+17 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/moderation.ts"
Cohesion: 0.06
Nodes (81): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+73 more)

### Community 62 - "services/media.ts"
Cohesion: 0.15
Nodes (38): Evidence and retention, Flow, SIGNED_OUT, sendEmailChangeEmail(), blockUser(), announcementBody(), createEvent(), toggleRsvp() (+30 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.17
Nodes (14): zod, updateThemeAction(), ThemePreferenceSync(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, ChangePasswordSchema (+6 more)

### Community 64 - "actions/auth.ts"
Cohesion: 0.24
Nodes (11): checkUsernameAvailability(), getIp(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), signIn, signOut (+3 more)

### Community 65 - "post.ts"
Cohesion: 0.16
Nodes (16): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextDoc, PostMediaInput, BodyFields (+8 more)

### Community 66 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (15): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, @tiptap/core, @tiptap/extension-superscript, @tiptap/extension-table (+7 more)

### Community 67 - "package.json"
Cohesion: 0.07
Nodes (26): author, bugs, url, @aws-sdk/s3-request-presigner@^3.1188.0, clsx@^2.1.1, sharp@^0.35.6, @tiptap/pm@3.34.0, @zxcvbn-ts/core@^4.3.0 (+18 more)

### Community 68 - "lib/comments.ts"
Cohesion: 0.20
Nodes (7): buildCommentTree(), order(), COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 70 - "app-shell.tsx"
Cohesion: 0.07
Nodes (48): next, radix-ui, metadata, COMMUNITIES, CommunitiesPreview(), SKELETONS, AppShell(), AppShellProps (+40 more)

### Community 71 - "media-setup.ts"
Cohesion: 0.29
Nodes (4): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins

### Community 72 - "NotificationsPreview"
Cohesion: 1.00
Nodes (3): NotificationsPreview(), ago(), n()

### Community 74 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 79 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 81 - "upload-client.ts"
Cohesion: 0.16
Nodes (16): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), run(), useMediaUploads(), putFile(), schedule() (+8 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 85 - "src/auth.ts"
Cohesion: 0.17
Nodes (13): CommunitiesPage(), dynamic, metadata, MainLayout(), dynamic, HomePage(), githubIPv4Fetch(), handlers (+5 more)

### Community 86 - "next-auth.d.ts"
Cohesion: 0.22
Nodes (8): next-auth, authConfig, config, next-auth, next-auth/jwt, JWT, Session, User

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 530 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `app-shell.tsx` to `account-settings.tsx`, `react`, `set-password/page.tsx`, `dependencies`, `services/notifications.ts`, `editor-preview.tsx`, `services/communities.ts`, `user-profile-client.tsx`, `[slug]/page.tsx`, `Input`, `restrictions-tab.tsx`, `AuthShell`, `comment-thread.tsx`, `cn`, `services/events.ts`, `lucide-react`, `app/layout.tsx`, `actions/media.ts`, `auth`, `loadSettings`, `fixtures.ts`, `login-form.tsx`, `services/moderation.ts`, `services/media.ts`, `actions/auth.ts`, `package.json`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `media-worker.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11576354679802955 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `react`, `schema.ts`, `set-password/page.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `styleguide-client.tsx`, `user-profile-client.tsx`, `Input`, `restrictions-tab.tsx`, `AuthShell`, `comment-thread.tsx`, `lucide-react`, `post-editor.tsx`, `app/layout.tsx`, `auth`, `media-draft-editor.tsx`, `services/moderation.ts`, `app-shell.tsx`, `markdown-content.tsx`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.08748114630467571 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `account-settings.tsx`, `schema.ts`, `set-password/page.tsx`, `styleguide-client.tsx`, `dependencies`, `post-draft.ts`, `editor-preview.tsx`, `styleguide-client.tsx`, `user-profile-client.tsx`, `[slug]/page.tsx`, `Input`, `restrictions-tab.tsx`, `AuthShell`, `comment-thread.tsx`, `cn`, `lucide-react`, `post-editor.tsx`, `app/layout.tsx`, `chip.tsx`, `login-form.tsx`, `media-draft-editor.tsx`, `services/moderation.ts`, `services/settings.ts`, `package.json`, `app-shell.tsx`, `upload-client.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `processor.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11586452762923351 - nodes in this community are weakly interconnected._