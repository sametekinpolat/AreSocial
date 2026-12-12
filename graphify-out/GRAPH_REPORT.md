# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 368 files · ~185,081 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2321 nodes · 8442 edges · 87 communities (81 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 56 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `84f0cbcf`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- report-sheet.tsx
- restrictions-tab.tsx
- services/evidence.ts
- services/posts.ts
- schema.ts
- InlineAlert
- pages-preview.tsx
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
- GovernanceTab
- ER: Auth & User Profiles
- report-summary.tsx
- NPM Scripts
- editor-preview.tsx
- notifications-client.tsx
- link-preview-fetcher.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- Input
- user-profile-client.tsx
- users.ts
- ok
- search.test.ts
- safe-fetch.ts
- media.test.ts
- link-preview-fetcher.ts
- styleguide-client.tsx
- comment-thread.tsx
- react
- AGENTS.md
- not-found-view.tsx
- evidence-search.tsx
- sanitizeRichText
- post-editor.tsx
- [name]/settings/page.tsx
- [slug]/page.tsx
- e2e-tests
- [name]/settings/page.tsx
- actions/comments.ts
- services/communities.ts
- loadSettings
- prisma.ts
- fixtures.ts
- overrides
- env
- package.json
- jobs
- community-theme.ts
- postgres
- ci.yaml
- src/auth.ts
- media-draft-editor.tsx
- actions/blocks.ts
- post-editor.tsx
- posts-tab.tsx
- profile-settings.tsx
- editor-extensions.ts
- styleguide-client.tsx
- Button
- actions/auth.ts
- services/media.ts
- media-worker.ts
- community-page-client.tsx
- services/settings.ts
- cn
- auth
- app-shell.tsx
- preferences-settings.tsx
- services/settings.ts
- next
- validations/media.ts
- Media uploads (#31, #100)
- reports-tab.tsx
- ioredis
- markdown-content.tsx
- governance-tab.tsx
- prisma/seed.ts

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 145 edges
3. `react` - 115 edges
4. `lucide-react` - 87 edges
5. `ok()` - 82 edges
6. `auth` - 81 edges
7. `fail()` - 78 edges
8. `next` - 73 edges
9. `guard()` - 67 edges
10. `Chip()` - 63 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Jobs` --references--> `fetchLinkPreview()`  [INFERRED]
  docs/media/README.md → src/lib/media/link-preview-fetcher.ts
- `Flow` --references--> `createUpload()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Flow` --references--> `mediaQuota()`  [INFERRED]
  docs/media/README.md → src/lib/media/config.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (87 total, 6 thin omitted)

### Community 0 - "report-sheet.tsx"
Cohesion: 0.14
Nodes (21): communitySelect, createReport(), getPlatformReports(), getReportOptions(), itemWhere(), moderatedCommunity(), NOUN, OPEN (+13 more)

### Community 1 - "restrictions-tab.tsx"
Cohesion: 0.07
Nodes (76): reviewPlatformReportAction(), dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps, ModLogTab() (+68 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.16
Nodes (25): dynamic, EvidencePage(), metadata, metadata, Params, PostRedirectPage(), presignGet(), accountIds() (+17 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.08
Nodes (42): Flow, EventActionResult, CreatePostState, PostActionResult, votePostAction(), requestMediaRelocation(), RestrictedAccess, WEAKER (+34 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (26): readBody(), blocksText(), blockText(), inlineText(), toPlainText(), isRichTextEmpty(), MARK_TYPES, MarkType (+18 more)

### Community 5 - "InlineAlert"
Cohesion: 0.17
Nodes (21): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+13 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.14
Nodes (29): CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading(), SearchLoading() (+21 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0, ioredis@^5.10.1 (+30 more)

### Community 8 - "services/search.ts"
Cohesion: 0.11
Nodes (29): searchRateLimit, searchSuggestRateLimit, communitiesFrom(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities() (+21 more)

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
Nodes (17): createPostAction(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData(), editToFormData() (+9 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "GovernanceTab"
Cohesion: 0.10
Nodes (42): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), dismissReportAction(), getRemovedPostMediaAction(), ModerationResult (+34 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-summary.tsx"
Cohesion: 0.21
Nodes (9): CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS, REPORT_LIMITS (+1 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (45): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+37 more)

### Community 22 - "notifications-client.tsx"
Cohesion: 0.11
Nodes (23): markReadAction(), COMMUNITIES, NotificationsPreview(), ago(), n(), PostPreview(), ago(), c() (+15 more)

### Community 23 - "link-preview-fetcher.ts"
Cohesion: 0.10
Nodes (32): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, linkPreviewKey(), mediaIdOfKey(), MediaVariant (+24 more)

### Community 27 - "Input"
Cohesion: 0.23
Nodes (19): checkUsernameAvailability(), completeOnboardingAction(), registerAction(), requestPasswordResetAction(), ForgotPasswordForm(), handleSubmit(), OnboardingForm(), handleSubmit() (+11 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.08
Nodes (38): AuthPrompt(), BrandPanel(), SHOWCASE, BlockedNotice(), Logo(), LogoMark(), CommentThread(), AboutColumn() (+30 more)

### Community 29 - "users.ts"
Cohesion: 0.11
Nodes (26): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, findUser, generateMetadata() (+18 more)

### Community 30 - "ok"
Cohesion: 0.16
Nodes (43): Access levels, removalAccess(), restrictMedia(), blockUser(), toggleSaveComment(), createEvent(), toggleRsvp(), applyProfileImages() (+35 more)

### Community 31 - "search.test.ts"
Cohesion: 0.18
Nodes (16): dynamic, generateMetadata(), SearchPage(), SearchParams, offsetFor(), pageCountFor(), search(), SearchResults (+8 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.08
Nodes (21): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+13 more)

### Community 33 - "media.test.ts"
Cohesion: 0.09
Nodes (53): vitest, adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), getPost() (+45 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.21
Nodes (11): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+3 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.16
Nodes (18): useSuggestions(), go(), submit(), canSuggest(), communityFromPath(), normalizeQuery(), plain(), searchHref() (+10 more)

### Community 36 - "comment-thread.tsx"
Cohesion: 0.07
Nodes (34): CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread(), PhotoLightbox(), ViewerArrow() (+26 more)

### Community 37 - "react"
Cohesion: 0.09
Nodes (31): lucide-react, react, SettingsLayout(), RulesSettingsClientProps, ACTIONS, DAY, FALLBACK, Group (+23 more)

### Community 39 - "not-found-view.tsx"
Cohesion: 0.27
Nodes (7): PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 41 - "evidence-search.tsx"
Cohesion: 0.08
Nodes (41): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+33 more)

### Community 42 - "sanitizeRichText"
Cohesion: 0.17
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.08
Nodes (42): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+34 more)

### Community 44 - "[name]/settings/page.tsx"
Cohesion: 0.14
Nodes (21): publicMediaUrl(), displayUrl(), displayVariant(), parseVariants(), srcSet(), ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL (+13 more)

### Community 45 - "[slug]/page.tsx"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "[name]/settings/page.tsx"
Cohesion: 0.40
Nodes (5): CommunitySettingsPage(), dynamic, generateMetadata(), Params, RulesSettingsClient()

### Community 48 - "actions/comments.ts"
Cohesion: 0.22
Nodes (14): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), CommunitiesPage() (+6 more)

### Community 49 - "services/communities.ts"
Cohesion: 0.07
Nodes (48): CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), CommunityModerationPage(), dynamic, generateMetadata(), Params (+40 more)

### Community 51 - "loadSettings"
Cohesion: 0.13
Nodes (18): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+10 more)

### Community 52 - "prisma.ts"
Cohesion: 0.09
Nodes (40): bcryptjs, metadata, ResetPasswordPage(), deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), checkRateLimit() (+32 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (39): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+31 more)

### Community 54 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (27): author, bugs, url, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, rate-limiter-flexible@^10.0.1, sharp@^0.35.6, @zxcvbn-ts/language-common@^4.2.0 (+19 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.15
Nodes (15): Error(), Error(), CreateEventFormProps, ErrorView(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle() (+7 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 62 - "src/auth.ts"
Cohesion: 0.20
Nodes (11): next-auth@5.0.0-beta.32, next-auth, ConfirmEmailPage(), metadata, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch() (+3 more)

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.20
Nodes (16): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+8 more)

### Community 64 - "actions/blocks.ts"
Cohesion: 0.26
Nodes (10): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), respondToInviteAction(), InviteActions(), respond(), useBlock() (+2 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.10
Nodes (23): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+15 more)

### Community 67 - "posts-tab.tsx"
Cohesion: 0.27
Nodes (11): fromPlainText(), PostMediaInput, PostMediaInputSchema, BodyFields, CommentBodySchema, CreatePostSchema, parseJsonField(), parseMedia() (+3 more)

### Community 68 - "profile-settings.tsx"
Cohesion: 0.22
Nodes (13): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), viewerId(), unstable_update, cancel() (+5 more)

### Community 70 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (15): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, @tiptap/core, @tiptap/extension-superscript, @tiptap/extension-table (+7 more)

### Community 71 - "styleguide-client.tsx"
Cohesion: 0.07
Nodes (51): radix-ui, createEventAction(), useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview() (+43 more)

### Community 72 - "Button"
Cohesion: 0.19
Nodes (13): class-variance-authority, AccessLog(), ACTION_LABEL, count(), describe(), text(), NoResults(), Pagination() (+5 more)

### Community 73 - "actions/auth.ts"
Cohesion: 0.20
Nodes (13): loginAction(), loginWithGithub(), logoutAction(), resendVerificationEmailAction(), metadata, VerifyEmailPage(), signIn, signOut (+5 more)

### Community 75 - "services/media.ts"
Cohesion: 0.08
Nodes (43): { config, s3 }, origins, env(), envNumber(), evidenceRetentionDays(), formatBytes(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS (+35 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.09
Nodes (31): Cleanup, Health and alerts (#102), Jobs, bullmq, dynamic, GET(), sameToken(), isMediaConfigured() (+23 more)

### Community 77 - "community-page-client.tsx"
Cohesion: 0.07
Nodes (49): rsvpEventAction(), deletePostAction(), updatePostAction(), UserMenu(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient() (+41 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.24
Nodes (10): updateThemeAction(), MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), getHomeFeed() (+2 more)

### Community 79 - "cn"
Cohesion: 0.16
Nodes (16): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), queryField (+8 more)

### Community 80 - "auth"
Cohesion: 0.24
Nodes (13): getNotificationsAction(), markAllReadAction(), dynamic, generateMetadata(), NotificationsPage(), markAllRead(), noBlockWith(), countUnreadNotifications() (+5 more)

### Community 81 - "app-shell.tsx"
Cohesion: 0.08
Nodes (45): getReportOptionsAction(), reportAction(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar() (+37 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 84 - "services/settings.ts"
Cohesion: 0.10
Nodes (30): zod, estimatePasswordStrength(), passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn, BCRYPT_ROUNDS, checkSessionToken() (+22 more)

### Community 85 - "next"
Cohesion: 0.10
Nodes (21): next, ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata, OnboardingPage(), metadata (+13 more)

### Community 86 - "validations/media.ts"
Cohesion: 0.12
Nodes (15): BARE_ID, EvidenceLookup, parseEvidenceQuery(), POST_LINK, ApplyProfileImagesSchema, CreateUploadInput, CreateUploadSchema, isPurposeEnabled() (+7 more)

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.12
Nodes (14): Evidence and retention, Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally, Scaling notes, Security model (+6 more)

### Community 90 - "reports-tab.tsx"
Cohesion: 0.23
Nodes (11): GET(), PRIVATE, STATUS, ServiceErrorCode, communityHits(), inOrder(), postHighlights(), postHits() (+3 more)

### Community 95 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "governance-tab.tsx"
Cohesion: 0.09
Nodes (28): addRuleAction(), refreshRules(), reorderRulesAction(), sendInviteAction(), deleteRuleAction(), BlockButton(), InviteUserForm(), handleSubmit() (+20 more)

### Community 100 - "prisma/seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 600 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button()` connect `Button` to `restrictions-tab.tsx`, `InlineAlert`, `GovernanceTab`, `editor-preview.tsx`, `notifications-client.tsx`, `Input`, `user-profile-client.tsx`, `comment-thread.tsx`, `react`, `not-found-view.tsx`, `evidence-search.tsx`, `post-editor.tsx`, `[name]/settings/page.tsx`, `prisma.ts`, `community-theme.ts`, `src/auth.ts`, `media-draft-editor.tsx`, `actions/blocks.ts`, `post-editor.tsx`, `profile-settings.tsx`, `styleguide-client.tsx`, `actions/auth.ts`, `community-page-client.tsx`, `app-shell.tsx`, `next`, `governance-tab.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `report-sheet.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `report-sheet.tsx`, `restrictions-tab.tsx`, `services/evidence.ts`, `services/posts.ts`, `InlineAlert`, `dependencies`, `GovernanceTab`, `editor-preview.tsx`, `notifications-client.tsx`, `Input`, `user-profile-client.tsx`, `users.ts`, `search.test.ts`, `styleguide-client.tsx`, `comment-thread.tsx`, `react`, `not-found-view.tsx`, `evidence-search.tsx`, `sanitizeRichText`, `post-editor.tsx`, `[name]/settings/page.tsx`, `actions/comments.ts`, `services/communities.ts`, `loadSettings`, `prisma.ts`, `fixtures.ts`, `package.json`, `src/auth.ts`, `actions/blocks.ts`, `profile-settings.tsx`, `actions/auth.ts`, `community-page-client.tsx`, `services/settings.ts`, `auth`, `app-shell.tsx`, `reports-tab.tsx`, `governance-tab.tsx`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `restrictions-tab.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0661512027491409 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `restrictions-tab.tsx`, `InlineAlert`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `GovernanceTab`, `editor-preview.tsx`, `notifications-client.tsx`, `Input`, `user-profile-client.tsx`, `users.ts`, `comment-thread.tsx`, `evidence-search.tsx`, `sanitizeRichText`, `post-editor.tsx`, `package.json`, `community-theme.ts`, `src/auth.ts`, `media-draft-editor.tsx`, `actions/blocks.ts`, `post-editor.tsx`, `styleguide-client.tsx`, `Button`, `actions/auth.ts`, `community-page-client.tsx`, `services/settings.ts`, `app-shell.tsx`, `next`, `governance-tab.tsx`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07831677381648158 - nodes in this community are weakly interconnected._