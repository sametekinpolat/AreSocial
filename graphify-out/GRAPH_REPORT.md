# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 355 files · ~182,506 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2281 nodes · 8329 edges · 104 communities (91 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `4db8d9f8`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- panel.tsx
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
- actions/moderation.ts
- ER: Auth & User Profiles
- report-summary.tsx
- NPM Scripts
- editor-preview.tsx
- report-sheet.tsx
- processor.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- react
- user-profile-client.tsx
- post-card.ts
- [name]/moderation/page.tsx
- [id]/page.tsx
- safe-fetch.ts
- media.test.ts
- link-preview-fetcher.ts
- styleguide-client.tsx
- post-card.tsx
- react
- AGENTS.md
- validations/media.ts
- actions/auth.ts
- app/layout.tsx
- post-editor.tsx
- media-setup.ts
- [slug]/page.tsx
- e2e-tests
- reports-tab.tsx
- auth
- services/communities.ts
- format.ts
- loadSettings
- account.ts
- fixtures.ts
- overrides
- env
- package.json
- jobs
- community-theme.ts
- postgres
- ci.yaml
- ok
- src/auth.ts
- media-draft-editor.tsx
- actions/blocks.ts
- rich-text-content.tsx
- PostEditor
- post.ts
- actions/settings.ts
- restrictions-tab.tsx
- editor-extensions.ts
- styleguide-client.tsx
- cn
- AuthShell
- profile-settings.tsx
- services/media.ts
- media-worker.ts
- community-page-client.tsx
- services/settings.ts
- validations/search.ts
- NotificationsClient
- PostPreview
- preferences-settings.tsx
- post-media.tsx
- validations/auth.ts
- next
- prisma/seed.ts
- Media uploads (#31, #100)
- posts-tab.tsx
- query.ts
- suggest/route.ts
- password-reset.ts
- search.test.ts
- password-strength.ts
- ioredis
- remark-gfm
- Button
- repository
- session-version.ts
- communities/page.tsx
- prisma
- nodemailer
- @tiptap/pm@3.34.0
- @zxcvbn-ts/core

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 141 edges
3. `react` - 112 edges
4. `ok()` - 82 edges
5. `auth` - 80 edges
6. `lucide-react` - 79 edges
7. `fail()` - 78 edges
8. `next` - 69 edges
9. `guard()` - 67 edges
10. `Chip()` - 63 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Flow` --references--> `mediaQuota()`  [INFERRED]
  docs/media/README.md → src/lib/media/config.ts
- `Flow` --references--> `archiveEvidence()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (104 total, 13 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.11
Nodes (28): getReportOptionsAction(), reportAction(), reviewPlatformReportAction(), decide(), submit(), communitySelect, createReport(), getPlatformReports() (+20 more)

### Community 1 - "panel.tsx"
Cohesion: 0.13
Nodes (23): removeCommentAction(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, ModLogTab(), NoPermission(), UserAvatar() (+15 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.06
Nodes (70): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+62 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.09
Nodes (39): Flow, CreatePostState, PostActionResult, RestrictedAccess, WEAKER, isMediaConfigured(), ensureLinkPreview(), LINK_PREVIEW_TTL (+31 more)

### Community 4 - "schema.ts"
Cohesion: 0.13
Nodes (28): children(), isObj(), isRichTextEmpty(), MARK_TYPES, MarkType, Obj, RichTextBlockquote, RichTextBulletList (+20 more)

### Community 5 - "InlineAlert"
Cohesion: 0.16
Nodes (25): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), metadata, ResetPasswordPage(), LEVELS, PasswordInput() (+17 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.12
Nodes (27): COMMUNITIES, SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading() (+19 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @auth/prisma-adapter@^2.11.1, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0 (+27 more)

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
Cohesion: 0.22
Nodes (15): createPostAction(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData(), EMPTY_DRAFT (+7 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "actions/moderation.ts"
Cohesion: 0.13
Nodes (34): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), ModerationResult, NOT_SIGNED_IN (+26 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-summary.tsx"
Cohesion: 0.20
Nodes (10): zod, CategoryDefinition, categoryDefinition(), COMMUNITY_RULE, describeDetail(), FollowUp, REPORT_CATEGORIES, REPORT_CATEGORY_KEYS (+2 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.10
Nodes (31): BASE_POST, Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a(), b (+23 more)

### Community 22 - "report-sheet.tsx"
Cohesion: 0.12
Nodes (21): createEventAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS, pad() (+13 more)

### Community 23 - "processor.ts"
Cohesion: 0.18
Nodes (22): Jobs, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), variantKeys() (+14 more)

### Community 27 - "react"
Cohesion: 0.18
Nodes (20): lucide-react, react, createCommunityAction(), OnboardingForm(), Availability, UsernameField(), useUsernameAvailability(), CommunityItem (+12 more)

### Community 28 - "user-profile-client.tsx"
Cohesion: 0.12
Nodes (38): class-variance-authority, dynamic, GlobalModerationPage(), BrandPanel(), AboutColumn(), CommunityAvatar(), CommunityCard(), CommunityCardData (+30 more)

### Community 29 - "post-card.ts"
Cohesion: 0.11
Nodes (24): dynamic, Params, UserProfilePage(), findPostCards(), postCardInclude(), PostCardRow, toPostCardData(), visiblePostWhere (+16 more)

### Community 30 - "[name]/moderation/page.tsx"
Cohesion: 0.18
Nodes (10): CommunityModerationPage(), dynamic, Params, getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel(), db (+2 more)

### Community 31 - "[id]/page.tsx"
Cohesion: 0.47
Nodes (5): votePostAction(), Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "media.test.ts"
Cohesion: 0.08
Nodes (56): vitest, adapter, globalForPrisma, pool, prisma, isBlockedBetween(), createComment(), getPostComments() (+48 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.12
Nodes (17): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS, LinkMetadata (+9 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.15
Nodes (24): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+16 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.11
Nodes (25): rsvpEventAction(), deletePostAction(), updatePostAction(), EventsPanel(), handleRsvp(), FeedPost, FeedSort, JoinedCommunity (+17 more)

### Community 37 - "react"
Cohesion: 0.08
Nodes (30): respondToInviteAction(), SHOWCASE, components, MarkdownContent(), previewComponents, ACTIONS, DAY, FALLBACK (+22 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.07
Nodes (36): sharp@^0.35.6, sharp, publicMediaUrl(), displayUrl(), displayVariant(), linkPreviewKey(), mediaIdOfKey(), MediaVariant (+28 more)

### Community 41 - "actions/auth.ts"
Cohesion: 0.17
Nodes (15): close(), DURATION, emit(), EMPTY, ICON, items, listeners, push() (+7 more)

### Community 42 - "app/layout.tsx"
Cohesion: 0.23
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 43 - "post-editor.tsx"
Cohesion: 0.10
Nodes (32): completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT, userId() (+24 more)

### Community 45 - "[slug]/page.tsx"
Cohesion: 0.31
Nodes (9): dynamic, findPost, generateMetadata(), Params, PostPage(), BlockedNotice(), getCommunitySummary(), getBlockedPostAuthor() (+1 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "reports-tab.tsx"
Cohesion: 0.13
Nodes (19): dismissReportAction(), resolveReportWithActionAction(), communityChip(), PlatformReports(), Status, STATUS_LABEL, Report, ReportsTab() (+11 more)

### Community 48 - "auth"
Cohesion: 0.18
Nodes (16): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), joinCommunityAction() (+8 more)

### Community 49 - "services/communities.ts"
Cohesion: 0.08
Nodes (42): CommunityActionResult, EventActionResult, CommunityPage(), dynamic, Params, SearchParams, dynamic, HomePage() (+34 more)

### Community 50 - "format.ts"
Cohesion: 0.14
Nodes (16): PhotoLightbox(), ViewerArrow(), VoteValue, UserRow(), BlockedRow(), PrivacySettings(), Avatar(), FULL (+8 more)

### Community 51 - "loadSettings"
Cohesion: 0.16
Nodes (14): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+6 more)

### Community 52 - "account.ts"
Cohesion: 0.13
Nodes (24): sendVerificationEmail(), checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce() (+16 more)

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
Nodes (26): author, bugs, url, bullmq@^6.7.13, pg@^8.20.0, @prisma/adapter-pg@^7.6.0, react-markdown@^10.1.0, tailwind-merge@^3.5.0 (+18 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.22
Nodes (14): CommunityTheme(), AvatarProps, SIZES, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle(), hashString() (+6 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "ok"
Cohesion: 0.16
Nodes (44): Access levels, removalAccess(), requestMediaRelocation(), restrictMedia(), toggleSaveComment(), leaveCommunity(), blockMediaHash(), applyProfileImages() (+36 more)

### Community 62 - "src/auth.ts"
Cohesion: 0.29
Nodes (6): authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.18
Nodes (18): draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid() (+10 more)

### Community 64 - "actions/blocks.ts"
Cohesion: 0.38
Nodes (6): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), useBlock(), run()

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 66 - "PostEditor"
Cohesion: 0.13
Nodes (22): applyProfileImagesAction(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps (+14 more)

### Community 67 - "post.ts"
Cohesion: 0.14
Nodes (18): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, RichTextDoc, RichTextInline (+10 more)

### Community 68 - "actions/settings.ts"
Cohesion: 0.18
Nodes (18): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), MainLayout() (+10 more)

### Community 69 - "restrictions-tab.tsx"
Cohesion: 0.17
Nodes (20): muteUserAction(), revokeRestrictionAction(), Person, PostRef, reportKind(), ReportSummary(), ReportSummaryData, Kind (+12 more)

### Community 70 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (16): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, @tiptap/core, @tiptap/extension-superscript, @tiptap/extension-table (+8 more)

### Community 71 - "styleguide-client.tsx"
Cohesion: 0.17
Nodes (20): EditorPreview(), useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago(), c(), ProfilePreview() (+12 more)

### Community 72 - "cn"
Cohesion: 0.09
Nodes (40): radix-ui, UserMenu(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT (+32 more)

### Community 73 - "AuthShell"
Cohesion: 0.14
Nodes (16): next-auth, registerAction(), ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage() (+8 more)

### Community 74 - "profile-settings.tsx"
Cohesion: 0.17
Nodes (15): SettingsLayout(), MOCK, SettingsPreview(), ACCEPT, DisplayNameCard(), ProfileSettings(), ProfileSettingsData, SaveStep (+7 more)

### Community 75 - "services/media.ts"
Cohesion: 0.10
Nodes (40): env(), envNumber(), evidenceRetentionDays(), formatBytes(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError (+32 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.13
Nodes (18): Health and alerts (#102), dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, enqueueLinkPreview() (+10 more)

### Community 77 - "community-page-client.tsx"
Cohesion: 0.10
Nodes (19): AuthPrompt(), Logo(), LogoMark(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps (+11 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.22
Nodes (15): bcryptjs, asTheme(), emailChangeIdentifier(), getAccountSettings(), getThemePreference(), parseEmailChangeIdentifier(), requestEmailChange(), ChangePasswordSchema (+7 more)

### Community 79 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 80 - "NotificationsClient"
Cohesion: 0.19
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago(), n() (+7 more)

### Community 81 - "PostPreview"
Cohesion: 0.11
Nodes (33): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+25 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "post-media.tsx"
Cohesion: 0.18
Nodes (13): PhotoViewerPost, CarouselArrow(), EXTERNAL, hostOf(), LinkEmbed(), PhotoCarousel(), PostMediaView(), PostVideoPlayer() (+5 more)

### Community 84 - "validations/auth.ts"
Cohesion: 0.16
Nodes (13): ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, ResetPasswordSchema(), SetPasswordSchema, usernameSchema (+5 more)

### Community 85 - "next"
Cohesion: 0.10
Nodes (25): next, checkUsernameAvailability(), completeOnboardingAction(), loginAction(), loginWithGithub(), logoutAction(), requestPasswordResetAction(), ForgotPasswordPage() (+17 more)

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.11
Nodes (16): Cleanup, Evidence and retention, Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally, Scaling notes (+8 more)

### Community 88 - "posts-tab.tsx"
Cohesion: 0.21
Nodes (13): getRemovedPostMediaAction(), pinPostAction(), removePostAction(), HiddenPhotos(), State, Filter, isRemoved(), Post (+5 more)

### Community 89 - "query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 90 - "suggest/route.ts"
Cohesion: 0.21
Nodes (12): GET(), PRIVATE, STATUS, ServiceErrorCode, communityHits(), inOrder(), postHighlights(), postHits() (+4 more)

### Community 91 - "password-reset.ts"
Cohesion: 0.24
Nodes (11): deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), BCRYPT_ROUNDS, findAccountByEmail(), hashToken(), PasswordResetLink, requestPasswordReset() (+3 more)

### Community 92 - "search.test.ts"
Cohesion: 0.20
Nodes (13): dynamic, generateMetadata(), SearchPage(), SearchParams, SearchResults, parseSearchParams(), communityNames(), ip() (+5 more)

### Community 93 - "password-strength.ts"
Cohesion: 0.39
Nodes (6): estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn

### Community 96 - "Button"
Cohesion: 0.11
Nodes (24): resendVerificationEmailAction(), addRuleAction(), refreshRules(), reorderRulesAction(), sendInviteAction(), metadata, VerifyEmailPage(), ResendVerification() (+16 more)

### Community 97 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 98 - "session-version.ts"
Cohesion: 0.47
Nodes (5): issueSessionProof(), JwtEvent, proofVersion(), RAISE_SESSION_VERSION, sign()

### Community 99 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 594 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `panel.tsx`, `services/evidence.ts`, `InlineAlert`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `actions/moderation.ts`, `editor-preview.tsx`, `report-sheet.tsx`, `user-profile-client.tsx`, `post-card.tsx`, `react`, `actions/auth.ts`, `app/layout.tsx`, `post-editor.tsx`, `[slug]/page.tsx`, `reports-tab.tsx`, `format.ts`, `package.json`, `community-theme.ts`, `media-draft-editor.tsx`, `actions/blocks.ts`, `rich-text-content.tsx`, `PostEditor`, `actions/settings.ts`, `restrictions-tab.tsx`, `styleguide-client.tsx`, `cn`, `AuthShell`, `profile-settings.tsx`, `community-page-client.tsx`, `PostPreview`, `post-media.tsx`, `next`, `posts-tab.tsx`, `Button`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10685483870967742 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `services/reports.ts`, `panel.tsx`, `services/evidence.ts`, `services/posts.ts`, `InlineAlert`, `dependencies`, `actions/moderation.ts`, `editor-preview.tsx`, `react`, `user-profile-client.tsx`, `post-card.ts`, `[name]/moderation/page.tsx`, `[id]/page.tsx`, `styleguide-client.tsx`, `post-card.tsx`, `react`, `app/layout.tsx`, `post-editor.tsx`, `[slug]/page.tsx`, `auth`, `services/communities.ts`, `format.ts`, `loadSettings`, `fixtures.ts`, `package.json`, `actions/blocks.ts`, `actions/settings.ts`, `restrictions-tab.tsx`, `cn`, `AuthShell`, `profile-settings.tsx`, `community-page-client.tsx`, `NotificationsClient`, `PostPreview`, `posts-tab.tsx`, `suggest/route.ts`, `search.test.ts`, `Button`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `panel.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12561576354679804 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `panel.tsx`, `services/evidence.ts`, `InlineAlert`, `pages-preview.tsx`, `actions/moderation.ts`, `editor-preview.tsx`, `report-sheet.tsx`, `react`, `user-profile-client.tsx`, `post-card.tsx`, `react`, `[slug]/page.tsx`, `reports-tab.tsx`, `format.ts`, `media-draft-editor.tsx`, `PostEditor`, `restrictions-tab.tsx`, `styleguide-client.tsx`, `cn`, `AuthShell`, `profile-settings.tsx`, `community-page-client.tsx`, `NotificationsClient`, `PostPreview`, `post-media.tsx`, `next`, `posts-tab.tsx`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05543071161048689 - nodes in this community are weakly interconnected._