# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 302 files · ~154,095 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1946 nodes · 6831 edges · 93 communities (81 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 56 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `18aad2a8`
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
- pages-preview.tsx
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
- factories.ts
- src/auth.ts
- notifications-client.tsx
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
- result.ts
- chip.tsx
- auth
- health.ts
- loadSettings
- account.ts
- fixtures.ts
- auth-shell.tsx
- env
- CreateEventFormProps
- jobs
- media-draft-editor.tsx
- postgres
- ci.yaml
- actions/moderation.ts
- services/media.ts
- services/settings.ts
- community-page-client.tsx
- post.ts
- post-editor.tsx
- package.json
- ok
- link-preview-fetcher.ts
- app-shell.tsx
- media.test.ts
- post-media.tsx
- ioredis
- repository
- [name]/moderation/page.tsx
- link-previews.test.ts
- password-strength.ts
- settings-preview.tsx
- sanitizeRichText
- notifications.test.ts
- Chip
- preferences-settings.tsx
- markdown-content.tsx
- (main)/layout.tsx
- HomePageClient
- next-auth.d.ts
- communities/page.tsx
- mod-preview.tsx
- react-dom@^19.3.1
- @tiptap/react
- tw-animate-css@^1.4.0
- @zxcvbn-ts/core

## God Nodes (most connected - your core abstractions)
1. `cn()` - 165 edges
2. `Button()` - 114 edges
3. `react` - 100 edges
4. `lucide-react` - 67 edges
5. `ok()` - 66 edges
6. `auth` - 65 edges
7. `fail()` - 64 edges
8. `next` - 58 edges
9. `guard()` - 58 edges
10. `Chip()` - 54 edges

## Surprising Connections (you probably didn't know these)
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Jobs` --references--> `fetchLinkPreview()`  [INFERRED]
  docs/media/README.md → src/lib/media/link-preview-fetcher.ts
- `Security model` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (93 total, 12 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.14
Nodes (23): Cleanup, Jobs, bullmq, variantKeys(), failLinkPreview(), enqueueLinkPreview(), enqueueRelocateMedia(), globalForQueue (+15 more)

### Community 1 - "create-event-form.tsx"
Cohesion: 0.42
Nodes (8): addHours(), combine(), CreateEventForm(), DURATIONS, pad(), toDateValue(), EventTicket(), ToggleChip()

### Community 2 - "react"
Cohesion: 0.12
Nodes (21): class-variance-authority, react, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+13 more)

### Community 3 - "processor.ts"
Cohesion: 0.24
Nodes (12): isBlockedHash(), SHA256_PATTERN, sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), MediaRejectedError (+4 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (27): draftMedia(), apply(), postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isSafeHref() (+19 more)

### Community 5 - "profile-settings.tsx"
Cohesion: 0.09
Nodes (53): next, checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), registerAction(), requestPasswordResetAction() (+45 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.10
Nodes (42): useDemoVideoUrl(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n(), PostPreview() (+34 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0, lucide-react@^1.7.0 (+27 more)

### Community 8 - "post-card.ts"
Cohesion: 0.17
Nodes (17): publicMediaUrl(), displayUrl(), displayVariant(), MediaVariant, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, srcSet() (+9 more)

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
Nodes (18): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+10 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.15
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

### Community 21 - "editor-preview.tsx"
Cohesion: 0.09
Nodes (31): BASE_POST, Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a(), b (+23 more)

### Community 22 - "services/posts.ts"
Cohesion: 0.11
Nodes (35): requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, isMediaConfigured(), ensureLinkPreview(), queueFetch(), attachPostImages() (+27 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.11
Nodes (31): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), sendInviteAction() (+23 more)

### Community 27 - "cn"
Cohesion: 0.12
Nodes (25): CommentComposer(), CommunitiesPageClient(), CommunityItem, SORTERS, View, CreateCommunityForm(), nameProblem(), toCommunityName() (+17 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.13
Nodes (33): AuthPrompt(), BrandPanel(), CommentThread(), AboutColumn(), CommunityAvatar(), CommunityCard(), CommunityCardData, CommunityRule (+25 more)

### Community 29 - "[slug]/page.tsx"
Cohesion: 0.15
Nodes (17): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+9 more)

### Community 30 - "Button"
Cohesion: 0.09
Nodes (32): resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), InviteUserForm(), handleSubmit(), InviteUserFormProps (+24 more)

### Community 31 - "restrictions-tab.tsx"
Cohesion: 0.13
Nodes (37): Comment, CommentsTab(), CommentsTabProps, ModLogTab(), NoPermission(), UserAvatar(), Comment, ModerationPanel() (+29 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "factories.ts"
Cohesion: 0.21
Nodes (21): setup(), setup(), invite(), setup(), input(), ALL_PERMISSIONS, expectFail(), expectOk() (+13 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.23
Nodes (10): next-auth@5.0.0-beta.32, next-auth, logoutAction(), authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+2 more)

### Community 35 - "notifications-client.tsx"
Cohesion: 0.10
Nodes (28): respondToInviteAction(), markAllReadAction(), markReadAction(), EMPTY, Filter, FILTERS, InviteActions(), respond() (+20 more)

### Community 36 - "cn"
Cohesion: 0.08
Nodes (38): deletePostAction(), UserMenu(), CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread() (+30 more)

### Community 37 - "NotificationsClient"
Cohesion: 0.22
Nodes (12): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+4 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.08
Nodes (22): sharp@^0.35.6, sharp, mediaIdOfKey(), detectMime(), ProcessedImage, ProcessedRendition, ApplyProfileImagesSchema, CreateUploadSchema (+14 more)

### Community 41 - "notifications-client.tsx"
Cohesion: 0.09
Nodes (27): lucide-react, MONTH, TIME, WEEKDAY, ViewerArrow(), VoteValue, ACCEPT, DisplayNameCard() (+19 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.23
Nodes (26): removalAccess(), assignModerator(), deleteCommunity(), deleteRule(), findPendingReport(), findUserByUsername(), hasActiveRestriction(), InCommunity (+18 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.08
Nodes (35): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+27 more)

### Community 44 - "storage.ts"
Cohesion: 0.11
Nodes (29): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins, getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaStorageConfig (+21 more)

### Community 45 - "app/layout.tsx"
Cohesion: 0.23
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "result.ts"
Cohesion: 0.11
Nodes (20): createEventAction(), EventActionResult, CommunityPage(), dynamic, Params, SearchParams, handleSubmit(), NO_USER (+12 more)

### Community 48 - "chip.tsx"
Cohesion: 0.22
Nodes (13): AvatarProps, SIZES, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString(), isHexColor() (+5 more)

### Community 49 - "auth"
Cohesion: 0.14
Nodes (23): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+15 more)

### Community 50 - "health.ts"
Cohesion: 0.16
Nodes (11): vitest, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, adapter (+3 more)

### Community 51 - "loadSettings"
Cohesion: 0.15
Nodes (16): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+8 more)

### Community 52 - "account.ts"
Cohesion: 0.14
Nodes (20): bcryptjs, deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), completeOnboarding(), findLoginAccount(), registerUser() (+12 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (38): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+30 more)

### Community 54 - "auth-shell.tsx"
Cohesion: 0.11
Nodes (22): ConfirmEmailPage(), metadata, LoginPage(), metadata, metadata, OnboardingPage(), metadata, ResetPasswordPage() (+14 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "media-draft-editor.tsx"
Cohesion: 0.19
Nodes (15): radix-ui, LinkPopover(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+7 more)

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
Cohesion: 0.08
Nodes (35): Access levels, Evidence and retention, Flow, Removed media and evidence (#103), env(), envNumber(), evidenceRetentionDays(), formatBytes() (+27 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.13
Nodes (20): zod, ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, ResetPasswordSchema(), SetPasswordSchema (+12 more)

### Community 64 - "community-page-client.tsx"
Cohesion: 0.11
Nodes (19): rsvpEventAction(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle (+11 more)

### Community 65 - "post.ts"
Cohesion: 0.18
Nodes (15): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextDoc, BodyFields, COMMENT_LIMITS (+7 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.13
Nodes (22): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+14 more)

### Community 67 - "package.json"
Cohesion: 0.07
Nodes (27): author, bugs, url, clsx@^2.1.1, shadcn@^4.1.1, @tiptap/core@3.34.0, @tiptap/extensions@3.34.0, @tiptap/pm@3.34.0 (+19 more)

### Community 68 - "ok"
Cohesion: 0.09
Nodes (45): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), cancel() (+37 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.15
Nodes (19): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+11 more)

### Community 70 - "app-shell.tsx"
Cohesion: 0.22
Nodes (15): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+7 more)

### Community 71 - "media.test.ts"
Cohesion: 0.16
Nodes (13): makeImageUpload(), deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, Kind, photoPost(), renditionKeys() (+5 more)

### Community 72 - "post-media.tsx"
Cohesion: 0.14
Nodes (18): getRemovedPostMediaAction(), EditorPreview(), HiddenPhotos(), State, PhotoViewerPost, EXTERNAL, hostOf(), LinkEmbed() (+10 more)

### Community 74 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 75 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 76 - "link-previews.test.ts"
Cohesion: 0.15
Nodes (7): getPost(), enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 77 - "password-strength.ts"
Cohesion: 0.33
Nodes (7): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn, setInitialPassword()

### Community 78 - "settings-preview.tsx"
Cohesion: 0.27
Nodes (8): SettingsLayout(), MOCK, RoutedSettingsShell(), SETTINGS_SECTIONS, SettingsSection, SettingsShell(), PageHeader(), AccountSettings

### Community 79 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 80 - "notifications.test.ts"
Cohesion: 0.36
Nodes (7): getNotificationsAction(), dynamic, NotificationsPage(), listNotifications(), markAllNotificationsRead(), markNotificationRead(), SerializedNotification

### Community 81 - "Chip"
Cohesion: 0.27
Nodes (7): dynamic, GlobalModerationPage(), PhotoLightbox(), Chip(), chipVariants, getPlatformModerationOverview(), isGlobalModerator()

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 84 - "(main)/layout.tsx"
Cohesion: 0.39
Nodes (6): MainLayout(), ThemePreferenceSync(), countUnreadNotifications(), asTheme(), getThemePreference(), ThemePreference

### Community 85 - "HomePageClient"
Cohesion: 0.43
Nodes (6): dynamic, HomePage(), HomePageClient(), UpcomingEvents(), getUserCommunities(), getHomeFeed()

### Community 86 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 87 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 528 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `create-event-form.tsx`, `profile-settings.tsx`, `styleguide-client.tsx`, `dependencies`, `post-draft.ts`, `editor-preview.tsx`, `cn`, `user-profile-client.tsx`, `[slug]/page.tsx`, `Button`, `restrictions-tab.tsx`, `notifications-client.tsx`, `cn`, `NotificationsClient`, `notifications-client.tsx`, `upload-client.ts`, `app/layout.tsx`, `chip.tsx`, `auth-shell.tsx`, `media-draft-editor.tsx`, `community-page-client.tsx`, `post-editor.tsx`, `package.json`, `app-shell.tsx`, `post-media.tsx`, `settings-preview.tsx`, `(main)/layout.tsx`, `mod-preview.tsx`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `media-worker.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14461538461538462 - nodes in this community are weakly interconnected._
- **Why does `next` connect `profile-settings.tsx` to `dependencies`, `editor-preview.tsx`, `services/communities.ts`, `cn`, `user-profile-client.tsx`, `[slug]/page.tsx`, `Button`, `restrictions-tab.tsx`, `notifications-client.tsx`, `cn`, `notifications-client.tsx`, `upload-client.ts`, `app/layout.tsx`, `result.ts`, `auth`, `loadSettings`, `fixtures.ts`, `auth-shell.tsx`, `actions/moderation.ts`, `community-page-client.tsx`, `package.json`, `ok`, `app-shell.tsx`, `[name]/moderation/page.tsx`, `settings-preview.tsx`, `notifications.test.ts`, `Chip`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.12162162162162163 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `create-event-form.tsx`, `react`, `profile-settings.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `cn`, `user-profile-client.tsx`, `restrictions-tab.tsx`, `notifications-client.tsx`, `cn`, `notifications-client.tsx`, `auth-shell.tsx`, `media-draft-editor.tsx`, `actions/moderation.ts`, `community-page-client.tsx`, `post-editor.tsx`, `app-shell.tsx`, `post-media.tsx`, `settings-preview.tsx`, `Chip`, `HomePageClient`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08374384236453201 - nodes in this community are weakly interconnected._