# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 371 files · ~187,626 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2336 nodes · 8508 edges · 104 communities (90 shown, 14 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 57 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `d8cf9e07`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lucide-react
- search-page-client.tsx
- services/evidence.ts
- services/posts.ts
- schema.ts
- Button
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
- SectionCard
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- button.tsx
- CreateEventFormProps
- [username]/page.tsx
- services/communities.ts
- react
- safe-fetch.ts
- media.test.ts
- link-preview-fetcher.ts
- styleguide-client.tsx
- comment-thread.tsx
- react
- AGENTS.md
- processor.ts
- toActionState
- sanitizeRichText
- post-editor.tsx
- [name]/settings/page.tsx
- post.ts
- e2e-tests
- user-profile-client.tsx
- services/comments.ts
- ok
- comment-thread.tsx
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
- notifications-client.tsx
- src/auth.ts
- media-draft-editor.tsx
- actions/blocks.ts
- rich-text-content.tsx
- post-editor.tsx
- password-strength.ts
- profile-settings.tsx
- publicMediaUrl
- @tiptap/starter-kit
- styleguide-client.tsx
- actions/auth.ts
- onboarding-form.tsx
- services/reports.ts
- services/media.ts
- media-worker.ts
- community-page-client.tsx
- services/settings.ts
- cn
- auth
- app-shell.tsx
- preferences-settings.tsx
- Media uploads (#31, #100)
- services/settings.ts
- next
- services/media.ts
- next-auth
- (main)/layout.tsx
- error-view.tsx
- [name]/settings/page.tsx
- repository
- rate-limit.ts
- account.ts
- ioredis
- remark-gfm
- auth-prompt.tsx
- [...missing]/page.tsx
- post-card.ts
- PostPreview
- prisma/seed.ts
- next-themes
- nodemailer
- tw-animate-css@^1.4.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 147 edges
3. `react` - 116 edges
4. `lucide-react` - 88 edges
5. `ok()` - 82 edges
6. `auth` - 82 edges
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
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Health and alerts (#102)` --references--> `getMediaHealth()`  [INFERRED]
  docs/media/README.md → src/lib/media/health.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (104 total, 14 thin omitted)

### Community 0 - "lucide-react"
Cohesion: 0.28
Nodes (8): lucide-react, PostNotFound(), CommunityNotFound(), NotFound(), PostNotFound(), UserNotFound(), RootNotFound(), NotFoundView()

### Community 1 - "search-page-client.tsx"
Cohesion: 0.08
Nodes (67): class-variance-authority, reviewPlatformReportAction(), dynamic, GlobalModerationPage(), metadata, Comment, CommentsTab(), CommentsTabProps (+59 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.06
Nodes (55): zod, blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction() (+47 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.22
Nodes (17): Flow, attachPostImages(), checkPostImages(), MediaAttachError, removePostImages(), replacePostImages(), COMMUNITY_POST_ORDER, COMMUNITY_POST_SORTS (+9 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (23): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isSafeHref(), MARK_TYPES, MarkType (+15 more)

### Community 5 - "Button"
Cohesion: 0.12
Nodes (41): requestPasswordResetAction(), resetPasswordAction(), SetPasswordPage(), metadata, ResetPasswordPage(), ForgotPasswordForm(), handleSubmit(), LoginForm() (+33 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.16
Nodes (24): getRemovedPostMediaAction(), CommunitiesLoading(), CommunityLoading(), HomeLoading(), ModerationLoading(), NotificationsLoading(), PostLoading(), ProfileLoading() (+16 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (36): dependencies, @aws-sdk/client-s3@^3.1188.0, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, clsx@^2.1.1, file-type@^22.3.0 (+28 more)

### Community 8 - "services/search.ts"
Cohesion: 0.05
Nodes (71): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, getRequestIp() (+63 more)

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
Cohesion: 0.18
Nodes (19): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+11 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "GovernanceTab"
Cohesion: 0.11
Nodes (35): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), muteUserAction() (+27 more)

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "report-summary.tsx"
Cohesion: 0.12
Nodes (22): getReportOptionsAction(), reportAction(), Choice, ChoiceStep(), submit(), OptionRow(), ReportForm(), TITLE (+14 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, lint, media:health, media:setup, start, test (+5 more)

### Community 21 - "editor-preview.tsx"
Cohesion: 0.07
Nodes (47): BASE_POST, EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage(), a() (+39 more)

### Community 22 - "notifications-client.tsx"
Cohesion: 0.16
Nodes (33): Access levels, ModerationResult, NOT_SIGNED_IN, removalAccess(), requestMediaRelocation(), restrictMedia(), AssignedModerator, assignModerator() (+25 more)

### Community 23 - "SectionCard"
Cohesion: 0.23
Nodes (12): MOCK, SettingsPreview(), PreferencesSettings(), BlockedRow(), PrivacySettings(), SettingsSection, ModeToggle(), noopSubscribe() (+4 more)

### Community 27 - "button.tsx"
Cohesion: 0.12
Nodes (18): BlockButton(), BlockedNotice(), EditableRule, RulesEditor(), RulesSettingsClient(), RulesSettingsClientProps, ACCESS_LABEL, Form (+10 more)

### Community 29 - "[username]/page.tsx"
Cohesion: 0.43
Nodes (6): dynamic, findUser, generateMetadata(), Params, UserProfilePage(), isBlockedBy()

### Community 30 - "services/communities.ts"
Cohesion: 0.08
Nodes (34): CommunityModerationPage(), dynamic, generateMetadata(), Params, CommunityPage(), dynamic, generateMetadata(), Params (+26 more)

### Community 31 - "react"
Cohesion: 0.08
Nodes (34): react, SettingsLayout(), SHOWCASE, CommunitiesPageClient(), CommunityItem, SORTERS, View, toCommunityName() (+26 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "media.test.ts"
Cohesion: 0.10
Nodes (48): vitest, adapter, globalForPrisma, pool, prisma, getHomeFeed(), getPost(), reportComment() (+40 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.13
Nodes (20): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+12 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.13
Nodes (28): Fetched, GROUPS, LoadingRows(), OptionBody(), QuickSearch(), choose(), go(), move() (+20 more)

### Community 36 - "comment-thread.tsx"
Cohesion: 0.12
Nodes (27): CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction(), UserMenu(), MembershipActions(), CommunityPicker() (+19 more)

### Community 37 - "react"
Cohesion: 0.11
Nodes (21): InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS, HandleInput() (+13 more)

### Community 39 - "processor.ts"
Cohesion: 0.10
Nodes (26): sharp@^0.35.6, sharp, isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, mediaIdOfKey() (+18 more)

### Community 41 - "toActionState"
Cohesion: 0.20
Nodes (16): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+8 more)

### Community 42 - "sanitizeRichText"
Cohesion: 0.17
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.10
Nodes (36): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+28 more)

### Community 44 - "[name]/settings/page.tsx"
Cohesion: 0.11
Nodes (20): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, queueFetch(), Row, toLinkPreviewState() (+12 more)

### Community 45 - "post.ts"
Cohesion: 0.14
Nodes (27): readBody(), blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), children(), isObj() (+19 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "user-profile-client.tsx"
Cohesion: 0.10
Nodes (26): BrandPanel(), CommunityPageClient(), CommunityAvatar(), CommunityCard(), CommunityCardData, CommunityRule, CommunityRulesCard(), CommunityTheme() (+18 more)

### Community 48 - "services/comments.ts"
Cohesion: 0.17
Nodes (21): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), voteCommentAction(), submit(), isBlockedBetween() (+13 more)

### Community 49 - "ok"
Cohesion: 0.14
Nodes (44): displayUrl(), displayVariant(), blockUser(), unblockUser(), toggleSaveComment(), addRule(), leaveCommunity(), respondToInvite() (+36 more)

### Community 50 - "comment-thread.tsx"
Cohesion: 0.08
Nodes (28): saveCommentAction(), CommentComposer(), CommentBody(), CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext (+20 more)

### Community 51 - "loadSettings"
Cohesion: 0.13
Nodes (18): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+10 more)

### Community 52 - "prisma.ts"
Cohesion: 0.14
Nodes (22): bcryptjs, checkPasswordResetToken(), findAccountByEmail(), findResetTarget(), hashToken(), PasswordResetLink, requestPasswordReset(), resetIdentifier() (+14 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.08
Nodes (40): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+32 more)

### Community 54 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (26): author, bugs, url, @auth/prisma-adapter@^2.11.1, pg@^8.20.0, @prisma/adapter-pg@^7.6.0, @prisma/client@^7.6.0, react-markdown@^10.1.0 (+18 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.20
Nodes (15): CommunityComposer(), Avatar(), AvatarProps, SIZES, channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle() (+7 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "notifications-client.tsx"
Cohesion: 0.13
Nodes (14): components, MarkdownContent(), previewComponents, EMPTY, Filter, FILTERS, Kind, KINDS (+6 more)

### Community 62 - "src/auth.ts"
Cohesion: 0.27
Nodes (8): CommunitiesPage(), dynamic, metadata, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, listCommunities()

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.17
Nodes (18): @tiptap/react, draftMedia(), LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader() (+10 more)

### Community 64 - "actions/blocks.ts"
Cohesion: 0.36
Nodes (5): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run()

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.22
Nodes (12): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+4 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.13
Nodes (19): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+11 more)

### Community 67 - "password-strength.ts"
Cohesion: 0.18
Nodes (11): @zxcvbn-ts/core@^4.3.0, @zxcvbn-ts/language-common@^4.2.0, @zxcvbn-ts/language-en@^4.1.2, @zxcvbn-ts/core, @zxcvbn-ts/language-common, @zxcvbn-ts/language-en, estimatePasswordStrength(), PasswordStrength (+3 more)

### Community 68 - "profile-settings.tsx"
Cohesion: 0.23
Nodes (12): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), viewerId(), unstable_update, cancel() (+4 more)

### Community 69 - "publicMediaUrl"
Cohesion: 0.47
Nodes (6): publicMediaUrl(), parseVariants(), srcSet(), toLinkPreview(), toPostCardData(), toPostMedia()

### Community 71 - "styleguide-client.tsx"
Cohesion: 0.09
Nodes (38): createEventAction(), useDemoVideoUrl(), ModPreview(), u(), COMMUNITIES, CommunitiesPreview(), FeedbackPreview(), NotificationsPreview() (+30 more)

### Community 72 - "actions/auth.ts"
Cohesion: 0.23
Nodes (11): loginAction(), loginWithGithub(), logoutAction(), registerAction(), setPasswordAction(), handleSubmit(), signIn, signOut (+3 more)

### Community 73 - "onboarding-form.tsx"
Cohesion: 0.25
Nodes (14): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), metadata, OnboardingPage(), ChooseUsernamePage(), handleSubmit(), OnboardingForm() (+6 more)

### Community 74 - "services/reports.ts"
Cohesion: 0.09
Nodes (22): RestrictedAccess, WEAKER, BlockedUser, communitySelect, itemWhere(), moderatedCommunity(), NOUN, OPEN (+14 more)

### Community 75 - "services/media.ts"
Cohesion: 0.14
Nodes (22): { config, s3 }, origins, MediaStorageConfig, PRIVATE_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS, bucketName(), Clients, clients() (+14 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.11
Nodes (25): Cleanup, Jobs, Removed media and evidence (#103), HEALTH_LIMITS, MediaHealth, variantKeys(), enqueueLinkPreview(), enqueueProcessMedia() (+17 more)

### Community 77 - "community-page-client.tsx"
Cohesion: 0.09
Nodes (29): EventActionResult, rsvpEventAction(), metadata, Params, PostRedirectPage(), AboutColumn(), CommunityEvent, CommunityInfo (+21 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.19
Nodes (14): ConfirmEmailPage(), metadata, SessionRefresh(), BCRYPT_ROUNDS, confirmEmailChange(), emailChangeIdentifier(), parseEmailChangeIdentifier(), ChangePasswordSchema (+6 more)

### Community 79 - "cn"
Cohesion: 0.13
Nodes (18): radix-ui, CardAction(), DropdownMenuCheckboxItem(), DropdownMenuLabel(), DropdownMenuRadioItem(), DropdownMenuSeparator(), DropdownMenuShortcut(), DropdownMenuSubContent() (+10 more)

### Community 80 - "auth"
Cohesion: 0.25
Nodes (15): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, generateMetadata(), NotificationsPage(), auth, markAllRead() (+7 more)

### Community 81 - "app-shell.tsx"
Cohesion: 0.16
Nodes (25): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+17 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "Media uploads (#31, #100)"
Cohesion: 0.10
Nodes (15): Health and alerts (#102), Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout (+7 more)

### Community 84 - "services/settings.ts"
Cohesion: 0.11
Nodes (19): ChooseUsernameSchema, ForgotPasswordSchema, LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, RESERVED_USERNAMES, ResetPasswordSchema() (+11 more)

### Community 85 - "next"
Cohesion: 0.13
Nodes (16): next, resendVerificationEmailAction(), ForgotPasswordPage(), metadata, LoginPage(), metadata, metadata, RegisterPage() (+8 more)

### Community 86 - "services/media.ts"
Cohesion: 0.13
Nodes (20): env(), envNumber(), evidenceRetentionDays(), formatBytes(), getMediaConfig(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError (+12 more)

### Community 87 - "next-auth"
Cohesion: 0.20
Nodes (9): Evidence and retention, next-auth, authConfig, config, next-auth, next-auth/jwt, JWT, Session (+1 more)

### Community 88 - "(main)/layout.tsx"
Cohesion: 0.29
Nodes (8): updateThemeAction(), MainLayout(), dynamic, HomePage(), metadata, ThemePreferenceSync(), getUserCommunities(), getThemePreference()

### Community 89 - "error-view.tsx"
Cohesion: 0.60
Nodes (3): Error(), Error(), ErrorView()

### Community 90 - "[name]/settings/page.tsx"
Cohesion: 0.40
Nodes (4): CommunitySettingsPage(), dynamic, generateMetadata(), Params

### Community 91 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 92 - "rate-limit.ts"
Cohesion: 0.15
Nodes (13): emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, redisClient (+5 more)

### Community 93 - "account.ts"
Cohesion: 0.18
Nodes (20): deliver(), sendEmailChangeEmail(), sendPasswordResetEmail(), sendVerificationEmail(), passwordStrengthError(), checkRateLimit(), chooseUsername(), completeOnboarding() (+12 more)

### Community 96 - "auth-prompt.tsx"
Cohesion: 0.44
Nodes (5): AuthPrompt(), Logo(), LogoMark(), loginHref(), safeCallbackUrl()

### Community 98 - "post-card.ts"
Cohesion: 0.12
Nodes (20): dynamic, findPost, generateMetadata(), Params, PostPage(), findPostCards(), NO_USER, postCardInclude() (+12 more)

### Community 99 - "PostPreview"
Cohesion: 1.00
Nodes (3): PostPreview(), ago(), c()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 601 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Button()` connect `Button` to `lucide-react`, `search-page-client.tsx`, `services/evidence.ts`, `GovernanceTab`, `report-summary.tsx`, `editor-preview.tsx`, `SectionCard`, `button.tsx`, `react`, `styleguide-client.tsx`, `comment-thread.tsx`, `react`, `toActionState`, `post-editor.tsx`, `user-profile-client.tsx`, `comment-thread.tsx`, `community-theme.ts`, `notifications-client.tsx`, `media-draft-editor.tsx`, `post-editor.tsx`, `styleguide-client.tsx`, `onboarding-form.tsx`, `community-page-client.tsx`, `services/settings.ts`, `cn`, `app-shell.tsx`, `next`, `error-view.tsx`, `auth-prompt.tsx`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `search-page-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.076592082616179 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `lucide-react`, `search-page-client.tsx`, `services/evidence.ts`, `Button`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `report-summary.tsx`, `editor-preview.tsx`, `SectionCard`, `button.tsx`, `[username]/page.tsx`, `styleguide-client.tsx`, `comment-thread.tsx`, `react`, `sanitizeRichText`, `post-editor.tsx`, `user-profile-client.tsx`, `comment-thread.tsx`, `package.json`, `community-theme.ts`, `notifications-client.tsx`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `styleguide-client.tsx`, `onboarding-form.tsx`, `community-page-client.tsx`, `services/settings.ts`, `cn`, `app-shell.tsx`, `next`, `(main)/layout.tsx`, `error-view.tsx`, `auth-prompt.tsx`, `post-card.ts`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05541346973572037 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `lucide-react`, `search-page-client.tsx`, `services/evidence.ts`, `Button`, `dependencies`, `services/search.ts`, `report-summary.tsx`, `editor-preview.tsx`, `notifications-client.tsx`, `SectionCard`, `button.tsx`, `[username]/page.tsx`, `services/communities.ts`, `react`, `styleguide-client.tsx`, `comment-thread.tsx`, `react`, `toActionState`, `sanitizeRichText`, `post-editor.tsx`, `user-profile-client.tsx`, `services/comments.ts`, `comment-thread.tsx`, `loadSettings`, `fixtures.ts`, `package.json`, `notifications-client.tsx`, `actions/blocks.ts`, `profile-settings.tsx`, `onboarding-form.tsx`, `community-page-client.tsx`, `services/settings.ts`, `auth`, `app-shell.tsx`, `(main)/layout.tsx`, `error-view.tsx`, `[name]/settings/page.tsx`, `auth-prompt.tsx`, `[...missing]/page.tsx`, `post-card.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09333333333333334 - nodes in this community are weakly interconnected._