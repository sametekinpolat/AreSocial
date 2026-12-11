# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 322 files · ~165,414 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2065 nodes · 7415 edges · 98 communities (87 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 59 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `8e76473f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- posts-tab.tsx
- create-event-form.tsx
- services/posts.ts
- schema.ts
- account-settings.tsx
- styleguide-client.tsx
- dependencies
- result.ts
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- post-draft.ts
- ER: Communities & Moderation
- prisma.ts
- ER: Auth & User Profiles
- validations/media.ts
- NPM Scripts
- editor-preview.tsx
- app/layout.tsx
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- react
- user-profile-client.tsx
- blocks.test.ts
- services/blocks.ts
- (main)/layout.tsx
- safe-fetch.ts
- media.test.ts
- AuthShell
- styleguide-client.tsx
- post-card.tsx
- utils.ts
- AGENTS.md
- services/events.ts
- toast.tsx
- overrides
- post-editor.tsx
- services/media.ts
- InlineAlert
- e2e-tests
- post-card.ts
- chip.tsx
- auth
- EmptyState
- loadSettings
- password-reset.ts
- fixtures.ts
- next
- env
- package.json
- jobs
- Chip
- postgres
- ci.yaml
- services/moderation.ts
- config.ts
- services/settings.ts
- post.ts
- reports-tab.tsx
- PostEditor
- overrides
- actions/settings.ts
- link-preview-fetcher.ts
- link-popover.tsx
- rich-text-content.tsx
- cn
- media.test.ts
- restrictions-tab.tsx
- services/media.ts
- media-worker.ts
- format.ts
- react
- sanitizeRichText
- notifications-client.tsx
- Button
- preferences-settings.tsx
- link-previews.test.ts
- useConfirm
- src/auth.ts
- next-auth.d.ts
- Media uploads (#31, #100)
- ok
- [name]/page.tsx
- prisma
- repository
- session-version.ts
- clsx
- ioredis
- @prisma/client@^7.6.0
- rate-limiter-flexible
- @tiptap/extensions

## God Nodes (most connected - your core abstractions)
1. `cn()` - 167 edges
2. `Button()` - 124 edges
3. `react` - 103 edges
4. `ok()` - 74 edges
5. `auth` - 72 edges
6. `lucide-react` - 72 edges
7. `fail()` - 71 edges
8. `guard()` - 63 edges
9. `next` - 63 edges
10. `Chip()` - 59 edges

## Surprising Connections (you probably didn't know these)
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Flow` --references--> `createPost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts
- `Flow` --references--> `updatePost()`  [INFERRED]
  docs/media/README.md → src/lib/services/posts.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (98 total, 11 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.08
Nodes (41): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), Choice, ChoiceStep(), submit(), OptionRow() (+33 more)

### Community 1 - "posts-tab.tsx"
Cohesion: 0.16
Nodes (26): pinPostAction(), removeCommentAction(), removePostAction(), CommentsTab(), handleRemove(), UserAvatar(), Filter, isRemoved() (+18 more)

### Community 2 - "create-event-form.tsx"
Cohesion: 0.18
Nodes (13): addHours(), combine(), CreateEventForm(), CreateEventFormProps, DURATIONS, pad(), toDateValue(), EventTicket() (+5 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.10
Nodes (34): requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages() (+26 more)

### Community 4 - "schema.ts"
Cohesion: 0.10
Nodes (22): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isSafeHref(), MARK_TYPES, MarkType (+14 more)

### Community 5 - "account-settings.tsx"
Cohesion: 0.12
Nodes (31): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), metadata, ResetPasswordPage(), LEVELS, PasswordInput() (+23 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.11
Nodes (29): getRemovedPostMediaAction(), COMMUNITIES, SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading() (+21 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (36): dependencies, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0, lucide-react@^1.7.0, next@^16.5.1 (+28 more)

### Community 8 - "result.ts"
Cohesion: 0.16
Nodes (12): createEventAction(), EventActionResult, handleSubmit(), NO_USER, announcementBody(), createEvent(), toggleRsvp(), ActionState (+4 more)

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
Cohesion: 0.18
Nodes (18): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), moveById(), draftProblem() (+10 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "prisma.ts"
Cohesion: 0.10
Nodes (28): vitest, adapter, globalForPrisma, pool, prisma, checkRateLimit(), emailRateLimit, ensureRedisReady() (+20 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "validations/media.ts"
Cohesion: 0.14
Nodes (13): ApplyProfileImagesSchema, CreateUploadInput, CreateUploadSchema, LINK_URL_MAX, MEDIA_KINDS, MEDIA_PURPOSES, MediaKind, PHOTO_UPLOADS_ENABLED (+5 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.09
Nodes (35): BASE_POST, Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a(), b (+27 more)

### Community 22 - "app/layout.tsx"
Cohesion: 0.19
Nodes (10): next-themes@^0.4.6, next-themes, body, code, display, metadata, RootLayout(), viewport (+2 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.12
Nodes (28): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), CommunitySettingsPage() (+20 more)

### Community 27 - "react"
Cohesion: 0.30
Nodes (10): react, Availability, UsernameField(), DisplayNameCard(), ButtonProps, CharCount(), Field(), fieldClassName (+2 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.09
Nodes (45): AuthPrompt(), BrandPanel(), SHOWCASE, AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient() (+37 more)

### Community 29 - "blocks.test.ts"
Cohesion: 0.15
Nodes (20): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+12 more)

### Community 30 - "services/blocks.ts"
Cohesion: 0.26
Nodes (10): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), blockUser(), unblockUser(), isUniqueViolation(), confirmEmailChange() (+2 more)

### Community 31 - "(main)/layout.tsx"
Cohesion: 0.31
Nodes (8): MainLayout(), dynamic, HomePage(), ThemePreferenceSync(), getUserCommunities(), countUnreadNotifications(), getHomeFeed(), getThemePreference()

### Community 32 - "safe-fetch.ts"
Cohesion: 0.15
Nodes (14): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+6 more)

### Community 33 - "media.test.ts"
Cohesion: 0.16
Nodes (28): getPost(), reportComment(), setup(), setup(), setup(), input(), ALL_PERMISSIONS, expectFail() (+20 more)

### Community 34 - "AuthShell"
Cohesion: 0.20
Nodes (10): CommunitiesPage(), dynamic, metadata, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+2 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.09
Nodes (34): useDemoVideoUrl(), ModPreview(), u(), FeedbackPreview(), PostPreview(), ago(), c(), ProfilePreview() (+26 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.08
Nodes (35): rsvpEventAction(), UserMenu(), EventsPanel(), handleRsvp(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort (+27 more)

### Community 37 - "utils.ts"
Cohesion: 0.19
Nodes (12): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, Segment, StatTileProps (+4 more)

### Community 39 - "services/events.ts"
Cohesion: 0.10
Nodes (26): sharp@^0.35.6, sharp, isBlockedHash(), SHA256_PATTERN, sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult (+18 more)

### Community 41 - "toast.tsx"
Cohesion: 0.17
Nodes (14): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+6 more)

### Community 42 - "overrides"
Cohesion: 0.19
Nodes (34): ModerationResult, NOT_SIGNED_IN, removalAccess(), leaveCommunity(), AssignedModerator, assignModerator(), deleteCommunity(), deleteRule() (+26 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.13
Nodes (24): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+16 more)

### Community 44 - "services/media.ts"
Cohesion: 0.15
Nodes (22): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins, getMediaConfig(), BucketKind, bucketName(), Clients (+14 more)

### Community 45 - "InlineAlert"
Cohesion: 0.11
Nodes (28): completeOnboardingAction(), getIp(), registerAction(), requestPasswordResetAction(), resendVerificationEmailAction(), ForgotPasswordPage(), metadata, metadata (+20 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "post-card.ts"
Cohesion: 0.14
Nodes (20): publicMediaUrl(), displayVariant(), linkPreviewKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+12 more)

### Community 48 - "chip.tsx"
Cohesion: 0.22
Nodes (14): Avatar(), AvatarProps, SIZES, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString() (+6 more)

### Community 49 - "auth"
Cohesion: 0.17
Nodes (19): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), auth (+11 more)

### Community 50 - "EmptyState"
Cohesion: 0.18
Nodes (15): dynamic, GlobalModerationPage(), Comment, CommentsTabProps, NoPermission(), communityChip(), PlatformReports(), Status (+7 more)

### Community 51 - "loadSettings"
Cohesion: 0.16
Nodes (14): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+6 more)

### Community 52 - "password-reset.ts"
Cohesion: 0.14
Nodes (22): bcryptjs, deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), checkPasswordResetToken(), findAccountByEmail(), findResetTarget() (+14 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (39): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy() (+31 more)

### Community 54 - "next"
Cohesion: 0.13
Nodes (20): next, checkUsernameAvailability(), loginAction(), loginWithGithub(), logoutAction(), LoginPage(), metadata, signIn (+12 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (28): author, bugs, url, @auth/prisma-adapter@^2.11.1, nodemailer@^10.6.5, react-markdown@^10.1.0, remark-gfm@^4.0.1, @tiptap/core@3.34.0 (+20 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "Chip"
Cohesion: 0.11
Nodes (27): class-variance-authority, EditorPreview(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft() (+19 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/moderation.ts"
Cohesion: 0.13
Nodes (31): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), muteUserAction(), refresh() (+23 more)

### Community 62 - "config.ts"
Cohesion: 0.12
Nodes (15): pool, prisma, dynamic, GET(), sameToken(), env(), envNumber(), isMediaConfigured() (+7 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.16
Nodes (17): zod, asTheme(), emailChangeIdentifier(), getAccountSettings(), parseEmailChangeIdentifier(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema (+9 more)

### Community 64 - "post.ts"
Cohesion: 0.18
Nodes (15): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextDoc, BodyFields, COMMENT_LIMITS (+7 more)

### Community 65 - "reports-tab.tsx"
Cohesion: 0.17
Nodes (15): dismissReportAction(), resolveReportWithActionAction(), Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status (+7 more)

### Community 66 - "PostEditor"
Cohesion: 0.13
Nodes (21): applyProfileImagesAction(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+13 more)

### Community 67 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 68 - "actions/settings.ts"
Cohesion: 0.13
Nodes (25): CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction() (+17 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (16): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+8 more)

### Community 70 - "link-popover.tsx"
Cohesion: 0.22
Nodes (11): @tiptap/react, draftMedia(), LinkPopover(), apply(), CaptionButton(), Popover(), PopoverContent(), PopoverTrigger() (+3 more)

### Community 71 - "rich-text-content.tsx"
Cohesion: 0.22
Nodes (12): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+4 more)

### Community 72 - "cn"
Cohesion: 0.11
Nodes (36): radix-ui@^1.4.3, radix-ui, AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+28 more)

### Community 73 - "media.test.ts"
Cohesion: 0.18
Nodes (11): deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, Kind, renditionKeys(), Row, store (+3 more)

### Community 74 - "restrictions-tab.tsx"
Cohesion: 0.24
Nodes (10): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, Kind, MUTE_DURATIONS, Restriction, RestrictionsTabProps (+2 more)

### Community 75 - "services/media.ts"
Cohesion: 0.09
Nodes (37): Access levels, Evidence and retention, Flow, Removed media and evidence (#103), evidenceRetentionDays(), formatBytes(), MediaNotConfiguredError, mediaQuota() (+29 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.12
Nodes (26): Cleanup, Jobs, bullmq, getMediaHealth(), HEALTH_LIMITS, MediaHealth, variantKeys(), fetchLinkPreview() (+18 more)

### Community 77 - "format.ts"
Cohesion: 0.23
Nodes (8): FULL, AGE_BUCKETS, formatRelativeDate(), groupByAge(), initialsFrom(), MONTH_YEAR, SHORT_DATE, NOW

### Community 78 - "react"
Cohesion: 0.17
Nodes (15): lucide-react, SettingsLayout(), MOCK, SettingsPreview(), ACCEPT, ProfileSettings(), ProfileSettingsData, SaveStep (+7 more)

### Community 79 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 80 - "notifications-client.tsx"
Cohesion: 0.07
Nodes (38): respondToInviteAction(), getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), Params, PostRedirectPage() (+30 more)

### Community 81 - "Button"
Cohesion: 0.10
Nodes (25): next-auth, ConfirmEmailPage(), metadata, metadata, StatusCard(), VerifyPage(), CommunitiesPreview(), CommunitiesPageClient() (+17 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 84 - "useConfirm"
Cohesion: 0.31
Nodes (4): BlockButton(), useBlock(), run(), useConfirm()

### Community 85 - "src/auth.ts"
Cohesion: 0.20
Nodes (10): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), db (+2 more)

### Community 86 - "next-auth.d.ts"
Cohesion: 0.40
Nodes (4): next-auth, next-auth/jwt, JWT, Session

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.20
Nodes (9): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+1 more)

### Community 88 - "ok"
Cohesion: 0.36
Nodes (8): ensureLinkPreview(), findLinkPreview(), toLinkPreviewState(), toggleSaveComment(), getLinkPreviewState(), normalizeLinkUrl(), requestLinkPreview(), ok()

### Community 89 - "[name]/page.tsx"
Cohesion: 0.33
Nodes (8): CommunityPage(), dynamic, Params, SearchParams, getCommunityOverview(), getUpcomingEvents(), getCommunityPosts(), parseCommunityPostSort()

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 92 - "session-version.ts"
Cohesion: 0.31
Nodes (9): checkSessionToken(), issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign(), later(), makePasswordUser() (+1 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 552 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `services/reports.ts`, `posts-tab.tsx`, `account-settings.tsx`, `dependencies`, `result.ts`, `editor-preview.tsx`, `app/layout.tsx`, `services/communities.ts`, `react`, `user-profile-client.tsx`, `blocks.test.ts`, `services/blocks.ts`, `post-card.tsx`, `overrides`, `post-editor.tsx`, `InlineAlert`, `auth`, `EmptyState`, `loadSettings`, `fixtures.ts`, `package.json`, `Chip`, `services/moderation.ts`, `reports-tab.tsx`, `actions/settings.ts`, `cn`, `react`, `notifications-client.tsx`, `Button`, `src/auth.ts`, `[name]/page.tsx`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07547169811320754 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `services/reports.ts`, `posts-tab.tsx`, `create-event-form.tsx`, `account-settings.tsx`, `styleguide-client.tsx`, `editor-preview.tsx`, `react`, `user-profile-client.tsx`, `blocks.test.ts`, `styleguide-client.tsx`, `post-card.tsx`, `InlineAlert`, `auth`, `EmptyState`, `next`, `Chip`, `services/moderation.ts`, `reports-tab.tsx`, `PostEditor`, `link-popover.tsx`, `cn`, `restrictions-tab.tsx`, `react`, `notifications-client.tsx`, `useConfirm`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10404040404040404 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `services/reports.ts`, `posts-tab.tsx`, `create-event-form.tsx`, `account-settings.tsx`, `styleguide-client.tsx`, `app/layout.tsx`, `react`, `user-profile-client.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `utils.ts`, `toast.tsx`, `InlineAlert`, `chip.tsx`, `auth`, `EmptyState`, `Chip`, `services/moderation.ts`, `reports-tab.tsx`, `PostEditor`, `link-popover.tsx`, `rich-text-content.tsx`, `restrictions-tab.tsx`, `notifications-client.tsx`, `Button`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09782608695652174 - nodes in this community are weakly interconnected._