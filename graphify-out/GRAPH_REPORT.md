# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 312 files · ~158,598 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1991 nodes · 7087 edges · 91 communities (84 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 59 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `8c2d4fa9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- notifications-client.tsx
- cn
- services/posts.ts
- schema.ts
- account-settings.tsx
- styleguide-client.tsx
- dependencies
- guard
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
- services/comments.ts
- ok
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- Button
- user-profile-client.tsx
- [slug]/page.tsx
- restrictions-tab.tsx
- posts-tab.tsx
- safe-fetch.ts
- media.test.ts
- AuthShell
- comment-thread.tsx
- home-page-client.tsx
- panel.tsx
- AGENTS.md
- services/events.ts
- lucide-react
- overrides
- post-editor.tsx
- services/media.ts
- Input
- e2e-tests
- [name]/page.tsx
- chip.tsx
- comment-thread.tsx
- post-card.tsx
- loadSettings
- password-reset.ts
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
- post-page-client.tsx
- post.ts
- editor-extensions.ts
- package.json
- actions/settings.ts
- link-preview-fetcher.ts
- Chip
- media-setup.ts
- app-shell.tsx
- reports-tab.tsx
- community-page-client.tsx
- link-preview-store.ts
- media-worker.ts
- format.ts
- IconBadge
- sanitizeRichText
- auth
- useConfirm
- preferences-settings.tsx
- markdown-content.tsx
- services/notifications.ts
- src/auth.ts
- next-auth.d.ts
- Media uploads (#31, #100)
- password-strength.ts
- prisma.ts
- ioredis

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
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Flow` --references--> `blockMediaHash()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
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

## Communities (91 total, 7 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.17
Nodes (14): getMediaHealth(), HEALTH_LIMITS, MediaHealth, enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+6 more)

### Community 1 - "notifications-client.tsx"
Cohesion: 0.13
Nodes (27): respondToInviteAction(), markAllReadAction(), EMPTY, Filter, FILTERS, InviteActions(), respond(), Kind (+19 more)

### Community 2 - "cn"
Cohesion: 0.10
Nodes (34): react, createEventAction(), CommentComposer(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps (+26 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.15
Nodes (24): Flow, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), voteComment(), COMMUNITY_POST_ORDER (+16 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (32): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+24 more)

### Community 5 - "account-settings.tsx"
Cohesion: 0.12
Nodes (41): checkUsernameAvailability(), completeOnboardingAction(), getIp(), loginWithGithub(), logoutAction(), registerAction(), resetPasswordAction(), setPasswordAction() (+33 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.17
Nodes (23): COMMUNITIES, SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading() (+15 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (36): dependencies, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, lucide-react@^1.7.0 (+28 more)

### Community 8 - "guard"
Cohesion: 0.14
Nodes (21): Evidence and retention, blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), EventActionResult, blockUser(), unblockUser() (+13 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (26): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+18 more)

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
Cohesion: 0.16
Nodes (19): createPostAction(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData(), EMPTY_DRAFT (+11 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "services/notifications.ts"
Cohesion: 0.10
Nodes (29): getLinkPreviewAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId(), LinkPreviewLookup, POLL_DELAYS, useLinkPreview() (+21 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.06
Nodes (47): Link previews (#104), BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata (+39 more)

### Community 22 - "services/comments.ts"
Cohesion: 0.09
Nodes (27): RestrictedAccess, WEAKER, findPostCards(), NO_USER, postCardInclude(), PostCardRow, toPostCardData(), visiblePostWhere (+19 more)

### Community 23 - "ok"
Cohesion: 0.14
Nodes (27): addRuleAction(), CommunityActionResult, createCommunityAction(), refreshRules(), reorderRulesAction(), handleSubmit(), handleAdd(), move() (+19 more)

### Community 27 - "Button"
Cohesion: 0.10
Nodes (34): lucide-react, radix-ui, resendVerificationEmailAction(), metadata, VerifyEmailPage(), AuthPrompt(), ResendVerification(), resend() (+26 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.19
Nodes (20): joinCommunityAction(), leaveCommunityAction(), BrandPanel(), CommunityAvatar(), CommunityCard(), CommunityCardData, JoinButton(), Cover() (+12 more)

### Community 29 - "[slug]/page.tsx"
Cohesion: 0.29
Nodes (9): dynamic, Params, UserProfilePage(), hasBlocked(), isBlockedBy(), getJoinedAmong(), findProfileUser(), getUserProfile() (+1 more)

### Community 30 - "restrictions-tab.tsx"
Cohesion: 0.20
Nodes (17): sendInviteAction(), banUserAction(), muteUserAction(), revokeRestrictionAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, Kind (+9 more)

### Community 31 - "posts-tab.tsx"
Cohesion: 0.24
Nodes (13): pinPostAction(), removePostAction(), HiddenPhotos(), Filter, isRemoved(), Post, PostsTab(), handlePin() (+5 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "media.test.ts"
Cohesion: 0.12
Nodes (38): vitest, getPost(), block(), setup(), setup(), setup(), invite(), setup() (+30 more)

### Community 34 - "AuthShell"
Cohesion: 0.26
Nodes (8): @auth/prisma-adapter@^2.11.1, @auth/prisma-adapter, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 35 - "comment-thread.tsx"
Cohesion: 0.13
Nodes (25): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n() (+17 more)

### Community 36 - "home-page-client.tsx"
Cohesion: 0.10
Nodes (25): dynamic, HomePage(), UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort, HomePageClient() (+17 more)

### Community 37 - "panel.tsx"
Cohesion: 0.11
Nodes (22): CommentsTab(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry, ModLogTab(), TIME (+14 more)

### Community 39 - "services/events.ts"
Cohesion: 0.10
Nodes (25): sharp@^0.35.6, sharp, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, mediaIdOfKey() (+17 more)

### Community 41 - "lucide-react"
Cohesion: 0.09
Nodes (24): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+16 more)

### Community 42 - "overrides"
Cohesion: 0.15
Nodes (36): Access levels, Removed media and evidence (#103), getRemovedPostMediaAction(), ModerationResult, NOT_SIGNED_IN, removalAccess(), requestMediaRelocation(), restrictMedia() (+28 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.13
Nodes (26): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getUploadStatusesAction(), ACCEPT, ImagesCard(), pick(), save() (+18 more)

### Community 44 - "services/media.ts"
Cohesion: 0.14
Nodes (22): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins, MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS, BucketKind (+14 more)

### Community 45 - "Input"
Cohesion: 0.29
Nodes (7): requestPasswordResetAction(), ForgotPasswordPage(), metadata, ForgotPasswordForm(), handleSubmit(), fieldClassName, Input()

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "[name]/page.tsx"
Cohesion: 0.33
Nodes (8): CommunityPage(), dynamic, Params, SearchParams, getCommunityOverview(), getUpcomingEvents(), getCommunityPosts(), parseCommunityPostSort()

### Community 48 - "chip.tsx"
Cohesion: 0.23
Nodes (14): Avatar(), AvatarProps, SIZES, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString() (+6 more)

### Community 49 - "comment-thread.tsx"
Cohesion: 0.14
Nodes (19): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction() (+11 more)

### Community 50 - "post-card.tsx"
Cohesion: 0.16
Nodes (20): rsvpEventAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), EventsPanel(), handleRsvp() (+12 more)

### Community 51 - "loadSettings"
Cohesion: 0.11
Nodes (22): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+14 more)

### Community 52 - "password-reset.ts"
Cohesion: 0.09
Nodes (40): deliver(), sendPasswordResetEmail(), sendVerificationEmail(), checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit (+32 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (38): nextConfig, projectRoot, pg@^8.20.0, vite@^8.4.2, { databaseUrl, redisUrl }, pg, vite, contentSecurityPolicy() (+30 more)

### Community 54 - "next"
Cohesion: 0.09
Nodes (28): next, next-auth, loginAction(), ConfirmEmailPage(), metadata, LoginPage(), metadata, metadata (+20 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "CreateEventFormProps"
Cohesion: 0.12
Nodes (15): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, @tiptap/core, @tiptap/extension-superscript, @tiptap/extension-table (+7 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "media-draft-editor.tsx"
Cohesion: 0.27
Nodes (12): CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), Popover() (+4 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/moderation.ts"
Cohesion: 0.16
Nodes (27): assignModeratorAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), refresh(), removeCommentAction(), removeModeratorAction() (+19 more)

### Community 62 - "services/media.ts"
Cohesion: 0.10
Nodes (20): pool, prisma, SHA256_PATTERN, formatBytes(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, sourceKey(), presignUpload() (+12 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.12
Nodes (25): bcryptjs, zod, sendEmailChangeEmail(), asTheme(), emailChangeIdentifier(), getAccountSettings(), getThemePreference(), parseEmailChangeIdentifier() (+17 more)

### Community 64 - "post-page-client.tsx"
Cohesion: 0.14
Nodes (16): AboutColumn(), CommunityRule, CommunityRulesCard(), PostPageClient(), PostPageCommunity, SORT_OPTIONS, SectionCard(), StatTile() (+8 more)

### Community 65 - "post.ts"
Cohesion: 0.23
Nodes (12): PostMediaInput, PostMediaInputSchema, BodyFields, COMMENT_LIMITS, CommentBodySchema, CreatePostSchema, parseJsonField(), parseMedia() (+4 more)

### Community 66 - "editor-extensions.ts"
Cohesion: 0.13
Nodes (17): LinkPopover(), apply(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+9 more)

### Community 67 - "package.json"
Cohesion: 0.07
Nodes (28): author, bugs, url, nodemailer@^10.6.5, rate-limiter-flexible@^10.0.1, react-dom@^19.3.1, @tiptap/pm@3.34.0, description (+20 more)

### Community 68 - "actions/settings.ts"
Cohesion: 0.18
Nodes (19): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), unstable_update (+11 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (18): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+10 more)

### Community 70 - "Chip"
Cohesion: 0.18
Nodes (14): dynamic, GlobalModerationPage(), Comment, CommentsTabProps, NoPermission(), SettingsTab(), SettingsTabProps, Chip() (+6 more)

### Community 71 - "media-setup.ts"
Cohesion: 0.29
Nodes (10): dynamic, findPost, generateMetadata(), Params, PostPage(), BlockedNotice(), getPostComments(), getCommunitySummary() (+2 more)

### Community 72 - "app-shell.tsx"
Cohesion: 0.19
Nodes (17): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+9 more)

### Community 73 - "reports-tab.tsx"
Cohesion: 0.22
Nodes (11): dismissReportAction(), resolveReportWithActionAction(), Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status (+3 more)

### Community 74 - "community-page-client.tsx"
Cohesion: 0.12
Nodes (14): CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle, Moderator (+6 more)

### Community 75 - "link-preview-store.ts"
Cohesion: 0.11
Nodes (26): dynamic, GET(), sameToken(), env(), envNumber(), evidenceRetentionDays(), getMediaConfig(), isMediaConfigured() (+18 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.31
Nodes (12): Cleanup, Jobs, variantKeys(), fetchLinkPreview(), archiveEvidence(), cleanupMedia(), expireEvidence(), purgeDeletedMedia() (+4 more)

### Community 77 - "format.ts"
Cohesion: 0.23
Nodes (8): FULL, AGE_BUCKETS, formatRelativeDate(), groupByAge(), initialsFrom(), MONTH_YEAR, SHORT_DATE, NOW

### Community 78 - "IconBadge"
Cohesion: 0.39
Nodes (6): SettingsLayout(), RoutedSettingsShell(), SETTINGS_SECTIONS, SettingsShell(), IconBadge(), iconBadgeVariants

### Community 79 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 80 - "auth"
Cohesion: 0.18
Nodes (14): getNotificationsAction(), markReadAction(), CommunitySettingsPage(), dynamic, Params, CommunitiesPage(), dynamic, metadata (+6 more)

### Community 81 - "useConfirm"
Cohesion: 0.31
Nodes (4): BlockButton(), useBlock(), run(), useConfirm()

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 84 - "services/notifications.ts"
Cohesion: 0.24
Nodes (11): MainLayout(), Params, PostRedirectPage(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications(), listNotifications(), markAllNotificationsRead() (+3 more)

### Community 85 - "src/auth.ts"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 86 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Health and alerts (#102), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 88 - "password-strength.ts"
Cohesion: 0.39
Nodes (6): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn

### Community 92 - "prisma.ts"
Cohesion: 0.18
Nodes (13): adapter, globalForPrisma, pool, prisma, checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion() (+5 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 531 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `cn` to `notifications-client.tsx`, `schema.ts`, `account-settings.tsx`, `styleguide-client.tsx`, `dependencies`, `guard`, `post-draft.ts`, `services/notifications.ts`, `editor-preview.tsx`, `Button`, `user-profile-client.tsx`, `restrictions-tab.tsx`, `posts-tab.tsx`, `comment-thread.tsx`, `home-page-client.tsx`, `panel.tsx`, `lucide-react`, `post-editor.tsx`, `Input`, `chip.tsx`, `comment-thread.tsx`, `post-card.tsx`, `loadSettings`, `next`, `media-draft-editor.tsx`, `services/moderation.ts`, `post-page-client.tsx`, `editor-extensions.ts`, `package.json`, `Chip`, `media-setup.ts`, `app-shell.tsx`, `reports-tab.tsx`, `community-page-client.tsx`, `IconBadge`, `useConfirm`, `services/notifications.ts`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `notifications-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `notifications-client.tsx`, `account-settings.tsx`, `dependencies`, `guard`, `services/notifications.ts`, `editor-preview.tsx`, `ok`, `Button`, `user-profile-client.tsx`, `[slug]/page.tsx`, `posts-tab.tsx`, `home-page-client.tsx`, `lucide-react`, `overrides`, `post-editor.tsx`, `Input`, `[name]/page.tsx`, `comment-thread.tsx`, `post-card.tsx`, `loadSettings`, `fixtures.ts`, `services/moderation.ts`, `post-page-client.tsx`, `package.json`, `actions/settings.ts`, `Chip`, `media-setup.ts`, `app-shell.tsx`, `community-page-client.tsx`, `IconBadge`, `auth`, `services/notifications.ts`, `src/auth.ts`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `cn` be split into smaller, more focused modules?**
  _Cohesion score 0.10025062656641603 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `notifications-client.tsx`, `schema.ts`, `account-settings.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `Button`, `user-profile-client.tsx`, `restrictions-tab.tsx`, `comment-thread.tsx`, `home-page-client.tsx`, `panel.tsx`, `lucide-react`, `Input`, `chip.tsx`, `comment-thread.tsx`, `post-card.tsx`, `next`, `media-draft-editor.tsx`, `services/moderation.ts`, `post-page-client.tsx`, `editor-extensions.ts`, `Chip`, `app-shell.tsx`, `reports-tab.tsx`, `community-page-client.tsx`, `IconBadge`, `markdown-content.tsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1455026455026455 - nodes in this community are weakly interconnected._