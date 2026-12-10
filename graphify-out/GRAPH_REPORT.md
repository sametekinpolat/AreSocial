# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 296 files · ~151,271 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1912 nodes · 6652 edges · 83 communities (70 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 52 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `3fe2087f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- styleguide-client.tsx
- panel.tsx
- processor.ts
- schema.ts
- profile-settings.tsx
- pages-preview.tsx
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
- pages-preview.tsx
- NPM Scripts
- actions/auth.ts
- services/posts.ts
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- governance-tab.tsx
- community-page-client.tsx
- auth
- Button
- restrictions-tab.tsx
- safe-fetch.ts
- moderation.test.ts
- src/auth.ts
- rich-text.test.ts
- cn
- NotificationsClient
- AGENTS.md
- validations/media.ts
- notifications-client.tsx
- services/moderation.ts
- upload-client.ts
- storage.ts
- app/layout.tsx
- e2e-tests
- services/comments.ts
- chip.tsx
- create-event-form.tsx
- health.ts
- loadSettings
- account.test.ts
- fixtures.ts
- react
- env
- CreateEventFormProps
- jobs
- @prisma/client@^7.6.0
- postgres
- ci.yaml
- actions/moderation.ts
- services/media.ts
- services/settings.ts
- reports-tab.tsx
- post.ts
- post-editor.tsx
- package.json
- account.ts
- link-preview-fetcher.ts
- cn
- verify/page.tsx
- hidden-photos.tsx
- ioredis
- repository
- @zxcvbn-ts/language-en
- file-type
- password-strength.ts
- @tiptap/extension-superscript
- sanitizeRichText
- @tiptap/pm@3.34.0
- preferences-settings.tsx
- @tiptap/core

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 108 edges
3. `react` - 98 edges
4. `auth` - 65 edges
5. `lucide-react` - 63 edges
6. `ok()` - 61 edges
7. `fail()` - 60 edges
8. `next` - 55 edges
9. `guard()` - 55 edges
10. `Chip()` - 54 edges

## Surprising Connections (you probably didn't know these)
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Flow` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Security model` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Flow` --references--> `unblockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (83 total, 13 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.18
Nodes (21): Jobs, bullmq, variantKeys(), fetchLinkPreview(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+13 more)

### Community 1 - "styleguide-client.tsx"
Cohesion: 0.09
Nodes (35): createEventAction(), useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), Section() (+27 more)

### Community 2 - "panel.tsx"
Cohesion: 0.10
Nodes (21): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME, Comment (+13 more)

### Community 3 - "processor.ts"
Cohesion: 0.22
Nodes (14): isBlockedHash(), SHA256_PATTERN, sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), MediaRejectedError (+6 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (23): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isSafeHref(), MARK_TYPES, MarkType (+15 more)

### Community 5 - "profile-settings.tsx"
Cohesion: 0.10
Nodes (44): checkUsernameAvailability(), setPasswordAction(), createCommunityAction(), SetPasswordPage(), handleSubmit(), LoginForm(), GithubIcon(), OAuthButtons() (+36 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.07
Nodes (54): buildMockPosts(), metadata, StyleguidePage(), COMMUNITIES, PostPreview(), ago(), c(), SKELETONS (+46 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^1.7.0, next@^16.5.1 (+27 more)

### Community 8 - "post-card.ts"
Cohesion: 0.13
Nodes (25): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), srcSet(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect (+17 more)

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
Nodes (16): createPostAction(), Status, usePostComposer(), reset(), submit(), draftToFormData(), editToFormData(), EMPTY_DRAFT (+8 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "pages-preview.tsx"
Cohesion: 0.22
Nodes (5): COMMENT_SORTS, CommentData, CommentNode, CommentSort, COMPARE

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "actions/auth.ts"
Cohesion: 0.21
Nodes (14): completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), signIn (+6 more)

### Community 22 - "services/posts.ts"
Cohesion: 0.10
Nodes (31): CreatePostState, PostActionResult, votePostAction(), CommunityPage(), dynamic, Params, SearchParams, Params (+23 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.10
Nodes (30): CommunityActionResult, CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, addRule() (+22 more)

### Community 27 - "governance-tab.tsx"
Cohesion: 0.18
Nodes (13): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS (+5 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.06
Nodes (71): joinCommunityAction(), leaveCommunityAction(), rsvpEventAction(), updatePostAction(), dynamic, GlobalModerationPage(), AuthPrompt(), AboutColumn() (+63 more)

### Community 29 - "auth"
Cohesion: 0.05
Nodes (64): reportCommentAction(), addRuleAction(), refreshRules(), respondToInviteAction(), getNotificationsAction(), markAllReadAction(), markReadAction(), deletePostAction() (+56 more)

### Community 30 - "Button"
Cohesion: 0.11
Nodes (22): lucide-react, next, radix-ui, reorderRulesAction(), metadata, VerifyEmailPage(), SettingsLayout(), ResendVerification() (+14 more)

### Community 31 - "restrictions-tab.tsx"
Cohesion: 0.17
Nodes (32): Comment, CommentsTab(), CommentsTabProps, NoPermission(), UserAvatar(), Filter, isRemoved(), Post (+24 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.11
Nodes (39): vitest, adapter, globalForPrisma, pool, prisma, reportComment(), getPost(), setup() (+31 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.12
Nodes (17): next-auth@5.0.0-beta.32, bcryptjs, next-auth, ConfirmEmailPage(), metadata, authConfig, githubIPv4Fetch(), handlers (+9 more)

### Community 35 - "rich-text.test.ts"
Cohesion: 0.20
Nodes (8): blocksText(), blockText(), inlineText(), toPlainText(), isRichTextEmpty(), RichTextBlock, RichTextDoc, RichTextInline

### Community 36 - "cn"
Cohesion: 0.08
Nodes (41): UserMenu(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+33 more)

### Community 37 - "NotificationsClient"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.06
Nodes (34): sharp, linkPreviewKey(), mediaIdOfKey(), MediaVariant, MediaVariants, PUBLIC_DIR, PUBLIC_DIRS, LINK_HTML_MAX_BYTES (+26 more)

### Community 41 - "notifications-client.tsx"
Cohesion: 0.08
Nodes (28): EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, Message(), Notification (+20 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.14
Nodes (47): Evidence and retention, removalAccess(), requestMediaRelocation(), restrictMedia(), createEvent(), toggleRsvp(), applyProfileImages(), blockMediaHash() (+39 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.07
Nodes (41): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+33 more)

### Community 44 - "storage.ts"
Cohesion: 0.15
Nodes (23): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins, getMediaConfig(), BucketKind, bucketName(), Clients (+15 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.23
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/comments.ts"
Cohesion: 0.10
Nodes (29): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), EventActionResult (+21 more)

### Community 48 - "chip.tsx"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 49 - "create-event-form.tsx"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 50 - "health.ts"
Cohesion: 0.25
Nodes (6): dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth

### Community 51 - "loadSettings"
Cohesion: 0.13
Nodes (17): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+9 more)

### Community 52 - "account.test.ts"
Cohesion: 0.33
Nodes (7): deliver(), sendEmailChangeEmail(), sendVerificationEmail(), setInitialPassword(), ip(), register(), lastEmailToken()

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (38): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+30 more)

### Community 54 - "react"
Cohesion: 0.11
Nodes (24): react, LoginPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), AuthShell() (+16 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "actions/moderation.ts"
Cohesion: 0.13
Nodes (36): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+28 more)

### Community 62 - "services/media.ts"
Cohesion: 0.07
Nodes (40): Access levels, Cleanup, Flow, Removed media and evidence (#103), RestrictedAccess, WEAKER, env(), envNumber() (+32 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.13
Nodes (22): zod, BCRYPT_ROUNDS, AccountSettings, emailChangeIdentifier(), LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema (+14 more)

### Community 64 - "reports-tab.tsx"
Cohesion: 0.29
Nodes (6): Report, ReportsTabProps, Status, STATUS_LABEL, USER_ACTIONS, ReportUserAction

### Community 65 - "post.ts"
Cohesion: 0.31
Nodes (10): fromPlainText(), BodyFields, COMMENT_LIMITS, CommentBodySchema, CreatePostSchema, parseJsonField(), parseMedia(), TitleSchema (+2 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.06
Nodes (54): class-variance-authority, @tiptap/react, BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, LinkPopover() (+46 more)

### Community 67 - "package.json"
Cohesion: 0.08
Nodes (24): author, bugs, url, @aws-sdk/s3-request-presigner@^3.1188.0, next-themes@^0.4.6, rate-limiter-flexible@^10.0.1, remark-gfm@^4.0.1, shadcn@^4.1.1 (+16 more)

### Community 68 - "account.ts"
Cohesion: 0.19
Nodes (15): checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce(), redisClient (+7 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.23
Nodes (10): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_TEXT_LIMITS, LinkMetadata, NAMED (+2 more)

### Community 70 - "cn"
Cohesion: 0.10
Nodes (33): CommunitiesPage(), dynamic, metadata, AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink() (+25 more)

### Community 71 - "verify/page.tsx"
Cohesion: 0.60
Nodes (4): metadata, StatusCard(), VerifyPage(), verifyEmailToken()

### Community 72 - "hidden-photos.tsx"
Cohesion: 0.50
Nodes (4): getRemovedPostMediaAction(), HiddenPhotos(), State, HiddenMediaItem

### Community 74 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 77 - "password-strength.ts"
Cohesion: 0.39
Nodes (6): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn

### Community 79 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 523 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `styleguide-client.tsx`, `panel.tsx`, `profile-settings.tsx`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `governance-tab.tsx`, `community-page-client.tsx`, `auth`, `Button`, `restrictions-tab.tsx`, `src/auth.ts`, `cn`, `NotificationsClient`, `notifications-client.tsx`, `upload-client.ts`, `app/layout.tsx`, `chip.tsx`, `reports-tab.tsx`, `post-editor.tsx`, `package.json`, `cn`, `hidden-photos.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `styleguide-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09292929292929293 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Button` to `profile-settings.tsx`, `pages-preview.tsx`, `dependencies`, `actions/auth.ts`, `services/posts.ts`, `services/communities.ts`, `governance-tab.tsx`, `community-page-client.tsx`, `auth`, `restrictions-tab.tsx`, `src/auth.ts`, `cn`, `notifications-client.tsx`, `upload-client.ts`, `app/layout.tsx`, `services/comments.ts`, `loadSettings`, `fixtures.ts`, `react`, `actions/moderation.ts`, `package.json`, `cn`, `verify/page.tsx`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `panel.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10256410256410256 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `moderation.test.ts` to `safe-fetch.ts`, `package.json`, `account.ts`, `rich-text.test.ts`, `validations/media.ts`, `Dev Dependencies`, `password-strength.ts`, `post-draft.ts`, `chip.tsx`, `services/comments.ts`, `pages-preview.tsx`, `account.test.ts`, `fixtures.ts`, `react`, `services/communities.ts`, `governance-tab.tsx`, `community-page-client.tsx`, `services/settings.ts`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09333333333333334 - nodes in this community are weakly interconnected._