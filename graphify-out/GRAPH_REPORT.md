# Graph Report - charming-moser-bd2424  (2026-12-12)

## Corpus Check
- 334 files · ~173,949 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .toml 1, .prisma 1)

## Summary
- 2178 nodes · 7778 edges · 104 communities (88 shown, 16 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9351e000`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services/reports.ts
- Chip
- styleguide-client.tsx
- services/posts.ts
- schema.ts
- account-settings.tsx
- pages-preview.tsx
- dependencies
- services/search.ts
- devDependencies
- components.json
- env
- compilerOptions
- users
- with
- post-card.tsx
- communities
- account.ts
- users
- report-sheet.tsx
- scripts
- editor-preview.tsx
- next-themes
- auth
- postcss.config.mjs
- graphify skill (/graphify trigger)
- { GET, POST }
- InlineAlert
- community-page-client.tsx
- blocks.test.ts
- ok
- services/notifications.ts
- link-previews.test.ts
- factories.ts
- src/auth.ts
- suggest.ts
- cn
- react
- AGENTS.md
- media-processing.test.ts
- toast.tsx
- [name]/moderation/page.tsx
- upload-client.ts
- storage.ts
- AuthShell
- e2e-tests
- post-card.ts
- Input
- suggest/route.ts
- processor.ts
- loadSettings
- password-reset.ts
- fixtures.ts
- next
- integration-tests
- package.json
- jobs
- chip.tsx
- postgres
- ci.yaml
- services/moderation.ts
- prisma.ts
- validations.test.ts
- post.ts
- rich-text-content.tsx
- post-editor.tsx
- overrides
- actions/settings.ts
- link-preview-fetcher.ts
- media-draft-editor.tsx
- media.test.ts
- lucide-react
- CreateEventFormProps
- button.tsx
- services/media.ts
- media-worker.ts
- nodemailer
- services/settings.ts
- sanitizeRichText
- Button
- quick-search.tsx
- eslint.config.mjs
- (main)/layout.tsx
- password-strength.ts
- inline-alert.tsx
- next-auth.d.ts
- Media uploads (#31, #100)
- actions/media.ts
- query.ts
- prisma
- repository
- search.test.ts
- validations/search.ts
- ioredis
- markdown-content.tsx
- confirm-email/page.tsx
- communities/page.tsx
- @aws-sdk/s3-request-presigner
- pg
- shadcn@^4.1.1
- @tiptap/core
- tw-animate-css@^1.4.0
- @zxcvbn-ts/language-common

## God Nodes (most connected - your core abstractions)
1. `cn()` - 168 edges
2. `Button()` - 126 edges
3. `react` - 104 edges
4. `ok()` - 78 edges
5. `fail()` - 75 edges
6. `auth` - 74 edges
7. `lucide-react` - 73 edges
8. `next` - 66 edges
9. `guard()` - 63 edges
10. `Chip()` - 59 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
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

## Communities (104 total, 16 thin omitted)

### Community 0 - "services/reports.ts"
Cohesion: 0.11
Nodes (21): getReportOptionsAction(), reportAction(), requestMediaRelocation(), RestrictedAccess, restrictMedia(), WEAKER, isMediaConfigured(), communitySelect (+13 more)

### Community 1 - "Chip"
Cohesion: 0.08
Nodes (63): reviewPlatformReportAction(), dynamic, GlobalModerationPage(), Comment, CommentsTab(), handleRemove(), CommentsTabProps, ModLogTab() (+55 more)

### Community 2 - "styleguide-client.tsx"
Cohesion: 0.11
Nodes (29): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), Section(), PALETTE (+21 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.10
Nodes (38): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), attachPostImages() (+30 more)

### Community 4 - "schema.ts"
Cohesion: 0.08
Nodes (30): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, blocksText(), blockText(), inlineText(), toPlainText() (+22 more)

### Community 5 - "account-settings.tsx"
Cohesion: 0.22
Nodes (17): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+9 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.10
Nodes (32): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+24 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0, lucide-react@^1.7.0, next@^16.5.1 (+27 more)

### Community 8 - "services/search.ts"
Cohesion: 0.11
Nodes (36): communitiesFrom(), communityHits(), communityOrder(), CommunitySearchHit, Context, countAll(), countCommunities(), countPosts() (+28 more)

### Community 9 - "devDependencies"
Cohesion: 0.08
Nodes (25): devDependencies, @playwright/test@^1.59.1, tailwindcss@^4, @tailwindcss/postcss@^4, tsx@^4.19.4, @types/bcryptjs@^2.4.6, @types/node@^20, @types/nodemailer@^8.0.2 (+17 more)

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

### Community 15 - "post-card.tsx"
Cohesion: 0.11
Nodes (31): createPostAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), handleRsvp(), announceRsvp() (+23 more)

### Community 16 - "communities"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "account.ts"
Cohesion: 0.24
Nodes (12): metadata, StatusCard(), VerifyPage(), BCRYPT_ROUNDS, completeOnboarding(), registerUser(), resendVerificationEmail(), sendFreshVerificationEmail() (+4 more)

### Community 18 - "users"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-sheet.tsx"
Cohesion: 0.14
Nodes (18): Person, PostRef, reportKind(), ReportSummaryData, Choice, ChoiceStep(), OptionRow(), TITLE (+10 more)

### Community 20 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (44): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+36 more)

### Community 23 - "auth"
Cohesion: 0.07
Nodes (46): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction() (+38 more)

### Community 27 - "InlineAlert"
Cohesion: 0.14
Nodes (19): CommentComposer(), submit(), CreateCommunityForm(), handleSubmit(), nameProblem(), EditableRule, RulesEditor(), handleAdd() (+11 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.08
Nodes (45): AuthPrompt(), BrandPanel(), BlockedNotice(), Logo(), LogoMark(), CommentThread(), AboutColumn(), CommunityEvent (+37 more)

### Community 29 - "blocks.test.ts"
Cohesion: 0.15
Nodes (20): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+12 more)

### Community 30 - "ok"
Cohesion: 0.16
Nodes (39): Evidence and retention, Flow, checkRateLimit(), blockUser(), addRule(), leaveCommunity(), respondToInvite(), sendInvite() (+31 more)

### Community 31 - "services/notifications.ts"
Cohesion: 0.13
Nodes (24): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), Params, PostRedirectPage(), NotificationsPreview() (+16 more)

### Community 32 - "link-previews.test.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "factories.ts"
Cohesion: 0.15
Nodes (34): vitest, reportComment(), reportPost(), setup(), setup(), setup(), invite(), setup() (+26 more)

### Community 34 - "src/auth.ts"
Cohesion: 0.29
Nodes (8): next-auth@5.0.0-beta.32, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 35 - "suggest.ts"
Cohesion: 0.16
Nodes (23): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+15 more)

### Community 36 - "cn"
Cohesion: 0.10
Nodes (29): radix-ui, UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort, HomePageClient(), JoinedCommunity (+21 more)

### Community 37 - "react"
Cohesion: 0.17
Nodes (17): react, SHOWCASE, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+9 more)

### Community 39 - "media-processing.test.ts"
Cohesion: 0.21
Nodes (8): sharp, detectMime(), MediaRejectedError, ProcessedImage, ProcessedRendition, processImage(), MEDIA_RULES, pngBomb()

### Community 41 - "toast.tsx"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 42 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.19
Nodes (16): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), userId(), save(), useMediaUploads(), putFile(), schedule() (+8 more)

### Community 44 - "storage.ts"
Cohesion: 0.12
Nodes (26): { config, s3 }, origins, getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, REQUIRED (+18 more)

### Community 45 - "AuthShell"
Cohesion: 0.22
Nodes (10): requestPasswordResetAction(), ForgotPasswordPage(), metadata, metadata, OnboardingPage(), metadata, ResetPasswordPage(), AuthShell() (+2 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "post-card.ts"
Cohesion: 0.13
Nodes (22): publicMediaUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS (+14 more)

### Community 48 - "Input"
Cohesion: 0.21
Nodes (15): completeOnboardingAction(), getIp(), registerAction(), metadata, RegisterPage(), OnboardingForm(), handleSubmit(), RegisterForm() (+7 more)

### Community 49 - "suggest/route.ts"
Cohesion: 0.28
Nodes (7): GET(), PRIVATE, STATUS, clientIp(), LOCAL_IP, ServiceErrorCode, SuggestParamsSchema

### Community 50 - "processor.ts"
Cohesion: 0.26
Nodes (13): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia(), processMedia() (+5 more)

### Community 51 - "loadSettings"
Cohesion: 0.20
Nodes (11): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+3 more)

### Community 52 - "password-reset.ts"
Cohesion: 0.09
Nodes (32): deliver(), sendPasswordResetEmail(), sendVerificationEmail(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit (+24 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (37): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+29 more)

### Community 54 - "next"
Cohesion: 0.14
Nodes (19): next, checkUsernameAvailability(), loginAction(), loginWithGithub(), logoutAction(), LoginPage(), metadata, signIn (+11 more)

### Community 55 - "integration-tests"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.08
Nodes (24): author, bugs, url, @auth/prisma-adapter@^2.11.1, clsx@^2.1.1, @prisma/adapter-pg@^7.6.0, tailwind-merge@^3.5.0, @tiptap/pm@3.34.0 (+16 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "chip.tsx"
Cohesion: 0.19
Nodes (15): AvatarProps, SIZES, ChipProps, chipVariants, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle() (+7 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "services/moderation.ts"
Cohesion: 0.09
Nodes (62): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), getRemovedPostMediaAction() (+54 more)

### Community 62 - "prisma.ts"
Cohesion: 0.11
Nodes (20): pool, prisma, bcryptjs, sendEmailChangeEmail(), SHA256_PATTERN, adapter, globalForPrisma, pool (+12 more)

### Community 63 - "validations.test.ts"
Cohesion: 0.22
Nodes (9): zod, OnboardingSchema, RegisterSchema, SetPasswordSchema, AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema (+1 more)

### Community 64 - "post.ts"
Cohesion: 0.17
Nodes (14): MEDIA_LIMITS, PostMediaInput, PostMediaInputSchema, BodyFields, COMMENT_LIMITS, CommentBodySchema, CreatePostSchema, parseJsonField() (+6 more)

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.09
Nodes (31): Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorProps, TableTools() (+23 more)

### Community 67 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 68 - "actions/settings.ts"
Cohesion: 0.23
Nodes (14): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), viewerId(), unstable_update, EmailCard() (+6 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.14
Nodes (18): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+10 more)

### Community 70 - "media-draft-editor.tsx"
Cohesion: 0.15
Nodes (21): getLinkPreviewAction(), requestLinkPreviewAction(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+13 more)

### Community 71 - "media.test.ts"
Cohesion: 0.17
Nodes (10): deletePost(), enqueue, enqueueRelocate, fakeQueue, Kind, renditionKeys(), Row, store (+2 more)

### Community 72 - "lucide-react"
Cohesion: 0.09
Nodes (31): lucide-react, SettingsLayout(), dynamic, metadata, PrivacySettingsPage(), MOCK, SettingsPreview(), RulesSettingsClient() (+23 more)

### Community 74 - "button.tsx"
Cohesion: 0.11
Nodes (17): class-variance-authority, BlockButton(), InviteUserForm(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS (+9 more)

### Community 75 - "services/media.ts"
Cohesion: 0.08
Nodes (35): Access levels, Cleanup, Jobs, Removed media and evidence (#103), env(), envNumber(), evidenceRetentionDays(), formatBytes() (+27 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.14
Nodes (18): dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS, MediaHealth, enqueueLinkPreview(), enqueueProcessMedia() (+10 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.27
Nodes (11): asTheme(), emailChangeIdentifier(), getAccountSettings(), parseEmailChangeIdentifier(), ChangePasswordSchema, EmailChangeSchema, PreferencesSchema, ProfileSettingsSchema (+3 more)

### Community 79 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 80 - "Button"
Cohesion: 0.08
Nodes (37): CommentBody(), CommentItem(), Ctx, MAX_INDENT, ThreadContext, useThread(), CommunityComposer(), MarkdownContent() (+29 more)

### Community 81 - "quick-search.tsx"
Cohesion: 0.09
Nodes (38): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+30 more)

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "(main)/layout.tsx"
Cohesion: 0.31
Nodes (8): updateThemeAction(), MainLayout(), dynamic, HomePage(), ThemePreferenceSync(), getUserCommunities(), getHomeFeed(), getThemePreference()

### Community 84 - "password-strength.ts"
Cohesion: 0.25
Nodes (9): loadStrength(), StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn (+1 more)

### Community 85 - "inline-alert.tsx"
Cohesion: 0.31
Nodes (7): resendVerificationEmailAction(), metadata, VerifyEmailPage(), ResendVerification(), resend(), AlertTone, ICON

### Community 86 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.22
Nodes (8): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 88 - "actions/media.ts"
Cohesion: 0.19
Nodes (13): applyProfileImagesAction(), Result, SIGNED_OUT, ensureLinkPreview(), findLinkPreview(), LinkPreviewState, queueFetch(), toLinkPreviewState() (+5 more)

### Community 89 - "query.ts"
Cohesion: 0.40
Nodes (8): escapeLike(), HIGHLIGHT_END, HIGHLIGHT_START, parseHighlight(), searchTerms(), toPrefixTsQuery(), buildContext(), SEARCH_LIMITS

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 92 - "search.test.ts"
Cohesion: 0.31
Nodes (9): SearchResults, parseSearchParams(), communityNames(), ip(), post(), postTitles(), run(), usernames() (+1 more)

### Community 93 - "validations/search.ts"
Cohesion: 0.20
Nodes (8): queryField, SEARCH_SORTS, SEARCH_TYPES, SearchParams, SearchParamsSchema, SearchSort, SearchType, SuggestParams

### Community 95 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "confirm-email/page.tsx"
Cohesion: 0.60
Nodes (3): ConfirmEmailPage(), metadata, SessionRefresh()

### Community 97 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 576 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `cn` to `Chip`, `styleguide-client.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `report-sheet.tsx`, `editor-preview.tsx`, `InlineAlert`, `community-page-client.tsx`, `suggest.ts`, `react`, `toast.tsx`, `AuthShell`, `Input`, `chip.tsx`, `services/moderation.ts`, `rich-text-content.tsx`, `post-editor.tsx`, `media-draft-editor.tsx`, `lucide-react`, `button.tsx`, `Button`, `quick-search.tsx`, `inline-alert.tsx`, `markdown-content.tsx`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/reports.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `services/reports.ts`, `Chip`, `services/posts.ts`, `account-settings.tsx`, `dependencies`, `post-card.tsx`, `account.ts`, `report-sheet.tsx`, `editor-preview.tsx`, `auth`, `InlineAlert`, `community-page-client.tsx`, `blocks.test.ts`, `services/notifications.ts`, `suggest.ts`, `cn`, `react`, `toast.tsx`, `[name]/moderation/page.tsx`, `AuthShell`, `Input`, `suggest/route.ts`, `loadSettings`, `fixtures.ts`, `package.json`, `services/moderation.ts`, `actions/settings.ts`, `lucide-react`, `button.tsx`, `Button`, `quick-search.tsx`, `inline-alert.tsx`, `actions/media.ts`, `confirm-email/page.tsx`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
- **Should `Chip` be split into smaller, more focused modules?**
  _Cohesion score 0.07854592664719247 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Chip`, `styleguide-client.tsx`, `account-settings.tsx`, `pages-preview.tsx`, `dependencies`, `post-card.tsx`, `report-sheet.tsx`, `editor-preview.tsx`, `auth`, `InlineAlert`, `community-page-client.tsx`, `blocks.test.ts`, `cn`, `toast.tsx`, `upload-client.ts`, `AuthShell`, `Input`, `next`, `package.json`, `chip.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `media-draft-editor.tsx`, `lucide-react`, `button.tsx`, `Button`, `quick-search.tsx`, `(main)/layout.tsx`, `password-strength.ts`, `inline-alert.tsx`, `confirm-email/page.tsx`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `styleguide-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11261261261261261 - nodes in this community are weakly interconnected._