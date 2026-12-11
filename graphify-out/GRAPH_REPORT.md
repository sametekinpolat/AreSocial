# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 340 files · ~175,761 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2199 nodes · 7923 edges · 104 communities (86 shown, 18 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.89)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `e45e2d95`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- Chip
- Input
- services/posts.ts
- schema.ts
- Input
- styleguide-client.tsx
- dependencies
- services/search.ts
- Dev Dependencies
- shadcn Component Config
- env
- TypeScript Config
- ER: Content & Interactions
- with
- post-draft.ts
- ER: Communities & Moderation
- notifications-client.tsx
- ER: Auth & User Profiles
- report-summary.tsx
- NPM Scripts
- editor-preview.tsx
- react
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- auth
- community-page-client.tsx
- blocks.test.ts
- services/moderation.ts
- services/notifications.ts
- safe-fetch.ts
- media.test.ts
- post-card.ts
- styleguide-client.tsx
- post-card.tsx
- utils.ts
- AGENTS.md
- validations/media.ts
- actions/auth.ts
- profile-settings.tsx
- post-editor.tsx
- services/media.ts
- AuthShell
- e2e-tests
- post-card.ts
- services/comments.ts
- auth
- media.test.ts
- loadSettings
- prisma.ts
- fixtures.ts
- Button
- env
- package.json
- jobs
- Chip
- postgres
- ci.yaml
- services/blocks.ts
- src/auth.ts
- validations/media.ts
- useBlock
- rich-text-content.tsx
- PostEditor
- post.ts
- actions/settings.ts
- link-preview-fetcher.ts
- link-popover.tsx
- fetchLinkPreview
- search-page-client.tsx
- sanitizeRichText
- governance-tab.tsx
- services/media.ts
- media-worker.ts
- media-draft-editor.tsx
- services/settings.ts
- validations/search.ts
- pages-preview.tsx
- PostPreview
- preferences-settings.tsx
- password-strength.ts
- validations/auth.ts
- next
- prisma/seed.ts
- Media uploads (#31, #100)
- @zxcvbn-ts/language-en
- query.ts
- prisma
- repository
- search.test.ts
- @prisma/client@^7.6.0
- ioredis
- @prisma/client@^7.6.0
- lucide-react
- repository
- react-dom@^19.3.1
- @tiptap/extensions
- tw-animate-css@^1.4.0
- @tiptap/pm@3.34.0
- @zxcvbn-ts/language-en
- @zxcvbn-ts/language-common

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 130 edges
3. `react` - 106 edges
4. `ok()` - 78 edges
5. `auth` - 76 edges
6. `fail()` - 75 edges
7. `lucide-react` - 74 edges
8. `next` - 68 edges
9. `guard()` - 63 edges
10. `Chip()` - 61 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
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

## Communities (104 total, 18 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.10
Nodes (19): RestrictedAccess, WEAKER, communitySelect, itemWhere(), moderatedCommunity(), NOUN, OPEN, PlatformReport (+11 more)

### Community 1 - "Chip"
Cohesion: 0.10
Nodes (52): reviewPlatformReportAction(), BlockedNotice(), Comment, CommentsTab(), CommentsTabProps, ModLogTab(), NoPermission(), UserAvatar() (+44 more)

### Community 2 - "Input"
Cohesion: 0.18
Nodes (20): EditorPreview(), useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), NotificationsPreview(), ago(), n(), ProfilePreview() (+12 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.11
Nodes (26): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, HomePage(), attachPostImages() (+18 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (25): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isRichTextEmpty(), isSafeHref(), MARK_TYPES (+17 more)

### Community 5 - "Input"
Cohesion: 0.11
Nodes (41): checkUsernameAvailability(), completeOnboardingAction(), loginWithGithub(), logoutAction(), registerAction(), resetPasswordAction(), setPasswordAction(), metadata (+33 more)

### Community 6 - "styleguide-client.tsx"
Cohesion: 0.20
Nodes (20): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+12 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (34): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, clsx@^2.1.1, file-type@^22.3.0 (+26 more)

### Community 8 - "services/search.ts"
Cohesion: 0.11
Nodes (30): communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts(), countUsers() (+22 more)

### Community 9 - "Dev Dependencies"
Cohesion: 0.08
Nodes (25): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+17 more)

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
Nodes (17): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+9 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "notifications-client.tsx"
Cohesion: 0.09
Nodes (25): EMPTY, Filter, FILTERS, InviteActions(), Kind, KINDS, Message(), Notification (+17 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-summary.tsx"
Cohesion: 0.12
Nodes (22): zod, getReportOptionsAction(), reportAction(), Choice, ChoiceStep(), submit(), OptionRow(), ReportForm() (+14 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.14
Nodes (20): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+12 more)

### Community 22 - "react"
Cohesion: 0.13
Nodes (24): react, CommentComposer(), CreateCommunityForm(), nameProblem(), addHours(), combine(), CreateEventForm(), CreateEventFormProps (+16 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.09
Nodes (25): CommunityPage(), dynamic, Params, SearchParams, CommunitySettingsPage(), dynamic, Params, CommunitiesPage() (+17 more)

### Community 27 - "auth"
Cohesion: 0.10
Nodes (35): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction() (+27 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (44): AboutColumn(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle (+36 more)

### Community 29 - "blocks.test.ts"
Cohesion: 0.18
Nodes (14): dynamic, Params, UserProfilePage(), visiblePostWhere, BlockedUser, hasBlocked(), isBlockedBetween(), isBlockedBy() (+6 more)

### Community 30 - "services/moderation.ts"
Cohesion: 0.11
Nodes (39): CommunityModerationPage(), dynamic, Params, removalAccess(), requestMediaRelocation(), restrictMedia(), getModerationContext(), getModeratorScope() (+31 more)

### Community 31 - "services/notifications.ts"
Cohesion: 0.16
Nodes (20): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), Params, PostRedirectPage(), matches() (+12 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "media.test.ts"
Cohesion: 0.11
Nodes (44): vitest, adapter, globalForPrisma, pool, prisma, getPost(), reportComment(), setup() (+36 more)

### Community 34 - "post-card.ts"
Cohesion: 0.12
Nodes (24): MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, publicMediaUrl(), REQUIRED, displayUrl(), displayVariant(), MediaVariant, parseVariants() (+16 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.13
Nodes (28): Fetched, GROUPS, LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown() (+20 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.07
Nodes (47): rsvpEventAction(), UserMenu(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+39 more)

### Community 37 - "utils.ts"
Cohesion: 0.09
Nodes (28): ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME, Comment, Moderator (+20 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.15
Nodes (12): sharp@^0.35.6, sharp, mediaIdOfKey(), detectMime(), MediaRejectedError, ProcessedImage, ProcessedRendition, processImage() (+4 more)

### Community 41 - "actions/auth.ts"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 42 - "profile-settings.tsx"
Cohesion: 0.13
Nodes (20): updateProfileAction(), SettingsLayout(), dynamic, metadata, ProfileSettingsPage(), MOCK, SettingsPreview(), ACCEPT (+12 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.12
Nodes (25): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+17 more)

### Community 44 - "services/media.ts"
Cohesion: 0.13
Nodes (20): { config, s3 }, origins, getMediaConfig(), MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS, BucketKind, bucketName() (+12 more)

### Community 45 - "AuthShell"
Cohesion: 0.13
Nodes (20): BASE_POST, Start, STARTS, MOCK_LINK_PREVIEW_IMAGE, MOCK_PHOTO_DRAFTS, MOCK_VIDEO_POSTER, PhotoViewerPost, CarouselArrow() (+12 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "post-card.ts"
Cohesion: 0.16
Nodes (12): ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, redisClient, registerRateLimit (+4 more)

### Community 48 - "services/comments.ts"
Cohesion: 0.18
Nodes (20): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+12 more)

### Community 49 - "auth"
Cohesion: 0.21
Nodes (12): GET(), PRIVATE, STATUS, ServiceErrorCode, communityHits(), inOrder(), postHighlights(), postHits() (+4 more)

### Community 50 - "media.test.ts"
Cohesion: 0.24
Nodes (13): isBlockedHash(), SHA256_PATTERN, sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia() (+5 more)

### Community 51 - "loadSettings"
Cohesion: 0.18
Nodes (13): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+5 more)

### Community 52 - "prisma.ts"
Cohesion: 0.13
Nodes (28): deliver(), sendPasswordResetEmail(), sendVerificationEmail(), checkRateLimit(), emailRateLimit, BCRYPT_ROUNDS, completeOnboarding(), findLoginAccount() (+20 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (38): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+30 more)

### Community 54 - "Button"
Cohesion: 0.17
Nodes (15): resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), BlockButton(), EditableRule, RulesEditor() (+7 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.08
Nodes (25): author, bugs, url, pg@^8.20.0, rate-limiter-flexible@^10.0.1, tailwind-merge@^3.5.0, @tiptap/core@3.34.0, description (+17 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "Chip"
Cohesion: 0.14
Nodes (21): dynamic, GlobalModerationPage(), ModPreview(), u(), CommunityTheme(), ModerationPanel(), Chip(), ChipProps (+13 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/blocks.ts"
Cohesion: 0.10
Nodes (44): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+36 more)

### Community 62 - "src/auth.ts"
Cohesion: 0.11
Nodes (23): next-auth@5.0.0-beta.32, bcryptjs, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch (+15 more)

### Community 63 - "validations/media.ts"
Cohesion: 0.12
Nodes (21): draftMedia(), apply(), findLinkPreview(), toLinkPreviewState(), normalizeHref(), getLinkPreviewState(), normalizeLinkUrl(), requestLinkPreview() (+13 more)

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (11): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+3 more)

### Community 66 - "PostEditor"
Cohesion: 0.12
Nodes (23): applyProfileImagesAction(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+15 more)

### Community 67 - "post.ts"
Cohesion: 0.23
Nodes (14): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), BodyFields, COMMENT_LIMITS, CommentBodySchema (+6 more)

### Community 68 - "actions/settings.ts"
Cohesion: 0.29
Nodes (11): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, viewerId(), unstable_update, EmailCard(), cancel() (+3 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (18): linkPreviewKey(), MediaVariants, absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES (+10 more)

### Community 70 - "link-popover.tsx"
Cohesion: 0.35
Nodes (6): LinkPopover(), CaptionButton(), Popover(), PopoverContent(), PopoverTrigger(), ToolbarButton()

### Community 71 - "fetchLinkPreview"
Cohesion: 0.25
Nodes (14): Cleanup, Jobs, variantKeys(), fetchLinkPreview(), deleteObjects(), deleteRenditions(), moveObjects(), archiveEvidence() (+6 more)

### Community 72 - "search-page-client.tsx"
Cohesion: 0.23
Nodes (13): AuthPrompt(), NoResults(), Pagination(), ResultList(), SearchPageClient(), go(), submit(), SORT_ICONS (+5 more)

### Community 73 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 74 - "governance-tab.tsx"
Cohesion: 0.18
Nodes (12): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+4 more)

### Community 75 - "services/media.ts"
Cohesion: 0.08
Nodes (62): Access levels, Evidence and retention, Flow, Removed media and evidence (#103), env(), envNumber(), evidenceRetentionDays(), formatBytes() (+54 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.14
Nodes (18): bullmq, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, enqueueLinkPreview() (+10 more)

### Community 77 - "media-draft-editor.tsx"
Cohesion: 0.38
Nodes (9): LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), moveById(), useSortable() (+1 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.17
Nodes (21): updateThemeAction(), MainLayout(), ThemePreferenceSync(), sendEmailChangeEmail(), countUnreadNotifications(), asTheme(), confirmEmailChange(), emailChangeIdentifier() (+13 more)

### Community 79 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 80 - "pages-preview.tsx"
Cohesion: 0.25
Nodes (7): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, MOCK_PHOTOS, SAMPLE_DOC

### Community 81 - "PostPreview"
Cohesion: 0.10
Nodes (38): radix-ui, AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem() (+30 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "password-strength.ts"
Cohesion: 0.39
Nodes (6): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn

### Community 84 - "validations/auth.ts"
Cohesion: 0.16
Nodes (13): ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, ResetPasswordSchema(), SetPasswordSchema, usernameSchema (+5 more)

### Community 85 - "next"
Cohesion: 0.23
Nodes (9): next, loginAction(), LoginPage(), metadata, LoginForm(), handleSubmit(), useFinishSignIn(), loginHref() (+1 more)

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 89 - "query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 92 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, parseSearchParams(), communityNames(), ip() (+5 more)

### Community 95 - "@prisma/client@^7.6.0"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "lucide-react"
Cohesion: 0.12
Nodes (21): lucide-react, requestPasswordResetAction(), ConfirmEmailPage(), metadata, ForgotPasswordPage(), metadata, metadata, RegisterPage() (+13 more)

### Community 97 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 580 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `Chip`, `services/posts.ts`, `Input`, `dependencies`, `notifications-client.tsx`, `report-summary.tsx`, `editor-preview.tsx`, `react`, `services/communities.ts`, `auth`, `community-page-client.tsx`, `blocks.test.ts`, `services/moderation.ts`, `services/notifications.ts`, `styleguide-client.tsx`, `post-card.tsx`, `actions/auth.ts`, `profile-settings.tsx`, `post-editor.tsx`, `services/comments.ts`, `auth`, `loadSettings`, `fixtures.ts`, `Button`, `package.json`, `Chip`, `services/blocks.ts`, `actions/settings.ts`, `search-page-client.tsx`, `governance-tab.tsx`, `PostPreview`, `search.test.ts`, `lucide-react`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09852216748768473 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Chip`, `Input`, `services/posts.ts`, `Input`, `styleguide-client.tsx`, `dependencies`, `post-draft.ts`, `notifications-client.tsx`, `report-summary.tsx`, `auth`, `community-page-client.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `utils.ts`, `actions/auth.ts`, `profile-settings.tsx`, `post-editor.tsx`, `AuthShell`, `Button`, `package.json`, `Chip`, `services/blocks.ts`, `rich-text-content.tsx`, `PostEditor`, `link-popover.tsx`, `search-page-client.tsx`, `governance-tab.tsx`, `media-draft-editor.tsx`, `services/settings.ts`, `pages-preview.tsx`, `PostPreview`, `next`, `lucide-react`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.09814563545906829 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `PostPreview` to `Chip`, `Input`, `Input`, `styleguide-client.tsx`, `notifications-client.tsx`, `report-summary.tsx`, `react`, `community-page-client.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `utils.ts`, `actions/auth.ts`, `AuthShell`, `Button`, `Chip`, `services/blocks.ts`, `rich-text-content.tsx`, `PostEditor`, `link-popover.tsx`, `search-page-client.tsx`, `governance-tab.tsx`, `media-draft-editor.tsx`, `@prisma/client@^7.6.0`, `lucide-react`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11397849462365592 - nodes in this community are weakly interconnected._