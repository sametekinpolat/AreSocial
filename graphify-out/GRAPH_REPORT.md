# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 289 files · ~147,703 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1877 nodes · 6546 edges · 84 communities (68 shown, 16 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 46 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `6df7fffe`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- styleguide-client.tsx
- post-editor.tsx
- processor.ts
- schema.ts
- Button
- editor-preview.tsx
- dependencies
- actions/media.ts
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
- auth
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- page-skeletons.tsx
- community-page-client.tsx
- actions/settings.ts
- next
- actions/moderation.ts
- safe-fetch.ts
- moderation.test.ts
- src/auth.ts
- ThreadContext
- post-card.tsx
- NotificationsClient
- AGENTS.md
- keys.ts
- notifications-client.tsx
- services/moderation.ts
- upload-client.ts
- storage.ts
- Media uploads (#31, #100)
- e2e-tests
- services/posts.ts
- chip.tsx
- create-event-form.tsx
- [slug]/page.tsx
- loadSettings
- RoutedSettingsShell
- fixtures.ts
- AuthShell
- env
- CreateEventFormProps
- jobs
- @prisma/client@^7.6.0
- postgres
- ci.yaml
- actions/moderation.ts
- services/media.ts
- services/settings.ts
- settings-preview.tsx
- post.ts
- media-draft-editor.tsx
- package.json
- account.ts
- link-preview-fetcher.ts
- cn
- @tiptap/extensions
- post-media.tsx
- ioredis
- @tiptap/react
- @zxcvbn-ts/language-en
- password-strength.ts
- ComposerHandle
- sanitizeRichText
- link-previews.test.ts
- markdown-content.tsx
- preferences-settings.tsx
- @tiptap/core

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 108 edges
3. `react` - 98 edges
4. `auth` - 65 edges
5. `lucide-react` - 63 edges
6. `ok()` - 59 edges
7. `fail()` - 58 edges
8. `next` - 55 edges
9. `Chip()` - 54 edges
10. `guard()` - 53 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
- `Flow` --references--> `updatePost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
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

## Communities (84 total, 16 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.15
Nodes (22): Cleanup, Jobs, bullmq, variantKeys(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+14 more)

### Community 1 - "styleguide-client.tsx"
Cohesion: 0.15
Nodes (21): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago(), c() (+13 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.14
Nodes (16): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+8 more)

### Community 3 - "processor.ts"
Cohesion: 0.17
Nodes (16): sharp@^0.35.6, sharp, isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime(), MediaRejectedError (+8 more)

### Community 4 - "schema.ts"
Cohesion: 0.07
Nodes (27): draftMedia(), apply(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isRichTextEmpty(), isSafeHref() (+19 more)

### Community 5 - "Button"
Cohesion: 0.09
Nodes (46): lucide-react, react, metadata, VerifyEmailPage(), LEVELS, TEXT_TONE, ResendVerification(), CommentComposer() (+38 more)

### Community 6 - "editor-preview.tsx"
Cohesion: 0.10
Nodes (32): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+24 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0 (+27 more)

### Community 8 - "actions/media.ts"
Cohesion: 0.13
Nodes (21): getLinkPreviewAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, LinkPreviewLookup, POLL_DELAYS, useLinkPreview(), findLinkPreview() (+13 more)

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
Nodes (17): createPostAction(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData(), editToFormData() (+9 more)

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
Cohesion: 0.13
Nodes (12): COMMUNITIES, NotificationsPreview(), ago(), n(), SKELETONS, buildCommentTree(), order(), COMMENT_SORTS (+4 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "actions/auth.ts"
Cohesion: 0.17
Nodes (23): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction() (+15 more)

### Community 22 - "auth"
Cohesion: 0.07
Nodes (50): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+42 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.07
Nodes (37): CommunityModerationPage(), dynamic, Params, CommunityPage(), dynamic, Params, SearchParams, CommunitySettingsPage() (+29 more)

### Community 27 - "page-skeletons.tsx"
Cohesion: 0.22
Nodes (19): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), CommentSkeleton() (+11 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (53): class-variance-authority, dynamic, GlobalModerationPage(), AuthPrompt(), BrandPanel(), SHOWCASE, AboutColumn(), CommunityEvent (+45 more)

### Community 29 - "actions/settings.ts"
Cohesion: 0.20
Nodes (15): cancelEmailChangeAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), MainLayout(), EmailCard() (+7 more)

### Community 30 - "next"
Cohesion: 0.22
Nodes (8): next, RulesEditor(), RulesSettingsClient(), RulesSettingsClientProps, SETTINGS_SECTIONS, SettingsShell(), PageHeader(), useConfirm()

### Community 31 - "actions/moderation.ts"
Cohesion: 0.08
Nodes (58): EditableRule, HomePageClient(), UpcomingEvents(), Comment, CommentsTab(), CommentsTabProps, ACTIONS, DAY (+50 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.16
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.11
Nodes (41): vitest, adapter, globalForPrisma, pool, prisma, createComment(), archiveEvidence(), getPlatformModerationOverview() (+33 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.06
Nodes (39): next-auth@5.0.0-beta.32, next-auth, getNotificationsAction(), markAllReadAction(), markReadAction(), ConfirmEmailPage(), metadata, body (+31 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.07
Nodes (49): rsvpEventAction(), UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, useThread() (+41 more)

### Community 37 - "NotificationsClient"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 39 - "keys.ts"
Cohesion: 0.17
Nodes (16): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+8 more)

### Community 41 - "notifications-client.tsx"
Cohesion: 0.08
Nodes (30): EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, Message(), Notification (+22 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.13
Nodes (48): Access levels, Evidence and retention, Removed media and evidence (#103), removalAccess(), addRule(), sendInvite(), createEvent(), toggleRsvp() (+40 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.14
Nodes (23): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), ImagesCard(), pick(), save() (+15 more)

### Community 44 - "storage.ts"
Cohesion: 0.11
Nodes (29): { config, s3 }, origins, env(), evidenceRetentionDays(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError (+21 more)

### Community 45 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Flow, Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.08
Nodes (41): requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, isMediaConfigured(), ensureLinkPreview(), queueFetch(), attachPostImages() (+33 more)

### Community 48 - "chip.tsx"
Cohesion: 0.29
Nodes (11): channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor(), readableForeground(), relativeLuminance() (+3 more)

### Community 49 - "create-event-form.tsx"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 50 - "[slug]/page.tsx"
Cohesion: 0.13
Nodes (20): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+12 more)

### Community 51 - "loadSettings"
Cohesion: 0.19
Nodes (12): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PrivacySettingsPage(), dynamic (+4 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "AuthShell"
Cohesion: 0.17
Nodes (13): LoginPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), metadata, StatusCard() (+5 more)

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
Cohesion: 0.11
Nodes (40): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+32 more)

### Community 62 - "services/media.ts"
Cohesion: 0.10
Nodes (21): BucketKind, canSee(), completeUpload(), EvidenceQuerySchema, EvidenceRecord, IN_FLIGHT, LegalHoldSchema, markFailed() (+13 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.11
Nodes (28): zod, sendEmailChangeEmail(), BCRYPT_ROUNDS, asTheme(), emailChangeIdentifier(), getAccountSettings(), parseEmailChangeIdentifier(), requestEmailChange() (+20 more)

### Community 64 - "settings-preview.tsx"
Cohesion: 0.20
Nodes (11): dynamic, metadata, PreferencesSettingsPage(), MOCK, PreferencesSettings(), SettingsSection, ModeToggle(), noopSubscribe() (+3 more)

### Community 65 - "post.ts"
Cohesion: 0.20
Nodes (16): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, RichTextInline, BodyFields (+8 more)

### Community 66 - "media-draft-editor.tsx"
Cohesion: 0.16
Nodes (18): radix-ui, LinkPopover(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+10 more)

### Community 67 - "package.json"
Cohesion: 0.07
Nodes (27): author, bugs, url, @aws-sdk/s3-request-presigner@^3.1188.0, rate-limiter-flexible@^10.0.1, @tiptap/extension-superscript@3.34.0, @tiptap/pm@3.34.0, tw-animate-css@^1.4.0 (+19 more)

### Community 68 - "account.ts"
Cohesion: 0.14
Nodes (22): bcryptjs, deliver(), sendVerificationEmail(), checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit (+14 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (20): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+12 more)

### Community 70 - "cn"
Cohesion: 0.08
Nodes (43): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+35 more)

### Community 72 - "post-media.tsx"
Cohesion: 0.13
Nodes (18): getRemovedPostMediaAction(), HiddenPhotos(), State, PhotoViewerPost, CarouselArrow(), EXTERNAL, hostOf(), LinkEmbed() (+10 more)

### Community 77 - "password-strength.ts"
Cohesion: 0.16
Nodes (19): setPasswordAction(), changePasswordAction(), SetPasswordPage(), handleSubmit(), PasswordInput(), PasswordStrengthMeter(), PasswordCard(), handleSubmit() (+11 more)

### Community 79 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 80 - "link-previews.test.ts"
Cohesion: 0.14
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 81 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 512 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Button` to `styleguide-client.tsx`, `post-editor.tsx`, `editor-preview.tsx`, `dependencies`, `actions/media.ts`, `post-draft.ts`, `pages-preview.tsx`, `actions/auth.ts`, `page-skeletons.tsx`, `community-page-client.tsx`, `actions/settings.ts`, `next`, `actions/moderation.ts`, `src/auth.ts`, `post-card.tsx`, `NotificationsClient`, `notifications-client.tsx`, `upload-client.ts`, `chip.tsx`, `[slug]/page.tsx`, `settings-preview.tsx`, `media-draft-editor.tsx`, `package.json`, `cn`, `post-media.tsx`, `password-strength.ts`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `media-worker.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14666666666666667 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `styleguide-client.tsx`, `post-editor.tsx`, `Button`, `actions/auth.ts`, `page-skeletons.tsx`, `community-page-client.tsx`, `next`, `actions/moderation.ts`, `src/auth.ts`, `post-card.tsx`, `NotificationsClient`, `notifications-client.tsx`, `AuthShell`, `actions/moderation.ts`, `settings-preview.tsx`, `media-draft-editor.tsx`, `post-media.tsx`, `password-strength.ts`, `markdown-content.tsx`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `post-editor.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `Button`, `editor-preview.tsx`, `dependencies`, `actions/media.ts`, `actions/auth.ts`, `auth`, `services/communities.ts`, `community-page-client.tsx`, `actions/settings.ts`, `actions/moderation.ts`, `src/auth.ts`, `post-card.tsx`, `notifications-client.tsx`, `[slug]/page.tsx`, `loadSettings`, `fixtures.ts`, `AuthShell`, `actions/moderation.ts`, `package.json`, `cn`, `(main)/settings/page.tsx`, `password-strength.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0748663101604278 - nodes in this community are weakly interconnected._