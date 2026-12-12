# Graph Report - arel_social  (2026-12-12)

## Corpus Check
- 358 files · ~185,803 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 2301 nodes · 8407 edges · 106 communities (97 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 56 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `3562bfea`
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
- services/moderation.ts
- processor.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- react
- create-event-form.tsx
- users.ts
- link-preview-store.ts
- panel.tsx
- safe-fetch.ts
- media.test.ts
- link-preview-fetcher.ts
- styleguide-client.tsx
- post-card.tsx
- toast.tsx
- AGENTS.md
- media-processing.test.ts
- RulesEditor
- sanitizeRichText
- post-editor.tsx
- [name]/settings/page.tsx
- [slug]/page.tsx
- e2e-tests
- profile-settings.tsx
- actions/comments.ts
- services/communities.ts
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
- posts-tab.tsx
- profile-settings.tsx
- link-preview-fetcher.ts
- editor-extensions.ts
- styleguide-client.tsx
- Button
- actions/auth.ts
- Chip
- services/media.ts
- media-worker.ts
- (main)/page.tsx
- services/settings.ts
- cn
- auth
- app-shell.tsx
- preferences-settings.tsx
- health.ts
- @prisma/client@^7.6.0
- actions/auth.ts
- services/media.ts
- Media uploads (#31, #100)
- communities-page-client.tsx
- media.test.ts
- reports-tab.tsx
- quick-search.tsx
- rate-limit.ts
- account.ts
- ioredis
- markdown-content.tsx
- utils.ts
- community-card.tsx
- [slug]/page.tsx
- [name]/page.tsx
- prisma
- services/notifications.ts
- ForgotPasswordForm
- ResendVerification
- @tiptap/react
- tw-animate-css@^1.4.0

## God Nodes (most connected - your core abstractions)
1. `cn()` - 170 edges
2. `Button()` - 143 edges
3. `react` - 113 edges
4. `ok()` - 82 edges
5. `auth` - 81 edges
6. `lucide-react` - 80 edges
7. `fail()` - 78 edges
8. `next` - 69 edges
9. `guard()` - 67 edges
10. `Chip()` - 63 edges

## Surprising Connections (you probably didn't know these)
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Jobs` --references--> `fetchLinkPreview()`  [INFERRED]
  docs/media/README.md → src/lib/media/link-preview-fetcher.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (106 total, 9 thin omitted)

### Community 0 - "report-sheet.tsx"
Cohesion: 0.19
Nodes (16): getReportOptionsAction(), reportAction(), Choice, ChoiceStep(), DetailsStep(), submit(), OptionRow(), ReportForm() (+8 more)

### Community 1 - "restrictions-tab.tsx"
Cohesion: 0.17
Nodes (23): revokeRestrictionAction(), Person, PostRef, reportKind(), ReportSummary(), ReportSummaryData, Kind, MUTE_DURATIONS (+15 more)

### Community 2 - "services/evidence.ts"
Cohesion: 0.06
Nodes (60): blockFileAction(), getEvidenceLogAction(), listBlockedFilesAction(), openEvidenceFileAction(), Result, run(), searchEvidenceAction(), setLegalHoldAction() (+52 more)

### Community 3 - "services/posts.ts"
Cohesion: 0.11
Nodes (36): Flow, createPostAction(), CreatePostState, PostActionResult, requestMediaRelocation(), restrictMedia(), attachPostImages(), checkPostImages() (+28 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (24): blocksText(), blockText(), inlineText(), toPlainText(), isRichTextEmpty(), MARK_TYPES, MarkType, Obj (+16 more)

### Community 5 - "InlineAlert"
Cohesion: 0.15
Nodes (27): resetPasswordAction(), setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+19 more)

### Community 6 - "pages-preview.tsx"
Cohesion: 0.15
Nodes (25): COMMUNITIES, NotificationsPreview(), ago(), n(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+17 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (37): dependencies, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, clsx@^2.1.1, lucide-react@^1.7.0, next@^16.5.1, next-auth@5.0.0-beta.32 (+29 more)

### Community 8 - "services/search.ts"
Cohesion: 0.05
Nodes (70): GET(), PRIVATE, STATUS, dynamic, generateMetadata(), SearchPage(), SearchParams, escapeLike() (+62 more)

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
Cohesion: 0.17
Nodes (20): Status, draftToFormData(), editToFormData(), EMPTY_DRAFT, isDraftEmpty(), mediaPayload(), PostDraft, readyPhotos() (+12 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "GovernanceTab"
Cohesion: 0.19
Nodes (23): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), muteUserAction(), refresh() (+15 more)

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
Cohesion: 0.07
Nodes (44): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+36 more)

### Community 22 - "services/moderation.ts"
Cohesion: 0.19
Nodes (28): ModerationResult, NOT_SIGNED_IN, removalAccess(), AssignedModerator, assignModerator(), deleteRule(), findPendingReport(), findUserByUsername() (+20 more)

### Community 23 - "processor.ts"
Cohesion: 0.29
Nodes (11): isBlockedHash(), sha256Of(), isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), failMedia(), processMedia() (+3 more)

### Community 27 - "react"
Cohesion: 0.18
Nodes (17): lucide-react, react, metadata, ACCESS_LABEL, EvidenceSearchResult, Form, PURPOSE_LABEL, Refresh (+9 more)

### Community 28 - "create-event-form.tsx"
Cohesion: 0.24
Nodes (11): createEventAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS, pad() (+3 more)

### Community 29 - "users.ts"
Cohesion: 0.16
Nodes (16): dynamic, HomePage(), dynamic, Params, UserProfilePage(), findPostCards(), postCardInclude(), hasBlocked() (+8 more)

### Community 30 - "link-preview-store.ts"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 31 - "panel.tsx"
Cohesion: 0.10
Nodes (24): removeCommentAction(), CommentsTab(), handleRemove(), ACTIONS, DAY, FALLBACK, Group, ModLogEntry (+16 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.09
Nodes (20): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+12 more)

### Community 33 - "media.test.ts"
Cohesion: 0.14
Nodes (37): vitest, isBlockedBetween(), createComment(), getCommunityPosts(), getPost(), reportComment(), reportPost(), block() (+29 more)

### Community 34 - "link-preview-fetcher.ts"
Cohesion: 0.23
Nodes (10): absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_TEXT_LIMITS, LinkMetadata, NAMED (+2 more)

### Community 35 - "styleguide-client.tsx"
Cohesion: 0.15
Nodes (23): LoadingRows(), QuickSearch(), choose(), go(), move(), onKeyDown(), onSubmit(), optionDomId() (+15 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.10
Nodes (39): deletePostAction(), updatePostAction(), votePostAction(), UserMenu(), MembershipActions(), CommunityPicker(), FeedPost, FeedSort (+31 more)

### Community 37 - "toast.tsx"
Cohesion: 0.10
Nodes (26): sendInviteAction(), InviteUserForm(), handleSubmit(), InviteUserFormProps, GovernanceTabProps, Moderator, Perms, PERMS (+18 more)

### Community 39 - "media-processing.test.ts"
Cohesion: 0.16
Nodes (10): sharp@^0.35.6, sharp, mediaIdOfKey(), detectMime(), MediaRejectedError, ProcessedImage, ProcessedRendition, processImage() (+2 more)

### Community 41 - "RulesEditor"
Cohesion: 0.21
Nodes (12): addRuleAction(), refreshRules(), reorderRulesAction(), RulesEditor(), handleAdd(), move(), EvidenceItem(), act() (+4 more)

### Community 42 - "sanitizeRichText"
Cohesion: 0.20
Nodes (10): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+2 more)

### Community 43 - "post-editor.tsx"
Cohesion: 0.12
Nodes (25): applyProfileImagesAction(), completeUploadAction(), createUploadAction(), getLinkPreviewAction(), getUploadStatusesAction(), requestLinkPreviewAction(), Result, SIGNED_OUT (+17 more)

### Community 44 - "[name]/settings/page.tsx"
Cohesion: 0.10
Nodes (26): ensureLinkPreview(), findLinkPreview(), LINK_PREVIEW_TTL, linkPreviewSelect, LinkPreviewState, queueFetch(), Row, toLinkPreviewState() (+18 more)

### Community 45 - "[slug]/page.tsx"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "profile-settings.tsx"
Cohesion: 0.09
Nodes (27): MOCK, AuthPrompt(), AboutColumn(), CommunityRule, CommunityRulesCard(), PostPageClient(), PostPageCommunity, SORT_OPTIONS (+19 more)

### Community 48 - "actions/comments.ts"
Cohesion: 0.24
Nodes (11): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), CommentComposer() (+3 more)

### Community 49 - "services/communities.ts"
Cohesion: 0.08
Nodes (58): CommunityActionResult, EventActionResult, NO_USER, checkRateLimit(), blockUser(), unblockUser(), toggleSaveComment(), addRule() (+50 more)

### Community 50 - "comment-thread.tsx"
Cohesion: 0.13
Nodes (19): CommentItem(), CommentThread(), Ctx, MAX_INDENT, ThreadContext, useThread(), PhotoLightbox(), ViewerArrow() (+11 more)

### Community 51 - "loadSettings"
Cohesion: 0.20
Nodes (11): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PrivacySettingsPage(), dynamic (+3 more)

### Community 52 - "prisma.ts"
Cohesion: 0.10
Nodes (31): metadata, ResetPasswordPage(), sendPasswordResetEmail(), adapter, globalForPrisma, pool, prisma, emailRateLimit (+23 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.07
Nodes (40): nextConfig, projectRoot, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, contentSecurityPolicy(), Env (+32 more)

### Community 54 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "package.json"
Cohesion: 0.07
Nodes (27): author, bugs, url, @auth/prisma-adapter@^2.11.1, @aws-sdk/s3-request-presigner@^3.1188.0, class-variance-authority@^0.7.1, file-type@^22.3.0, nodemailer@^10.6.5 (+19 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "community-theme.ts"
Cohesion: 0.19
Nodes (17): CommunityAvatar(), OptionBody(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString() (+9 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "notifications-client.tsx"
Cohesion: 0.15
Nodes (19): respondToInviteAction(), markAllReadAction(), MarkdownContent(), EMPTY, Filter, FILTERS, InviteActions(), respond() (+11 more)

### Community 62 - "src/auth.ts"
Cohesion: 0.33
Nodes (6): authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 63 - "media-draft-editor.tsx"
Cohesion: 0.18
Nodes (17): LinkPopover(), apply(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay() (+9 more)

### Community 64 - "actions/blocks.ts"
Cohesion: 0.36
Nodes (5): blockUserAction(), SIGNED_OUT, unblockUserAction(), viewerId(), run()

### Community 65 - "rich-text-content.tsx"
Cohesion: 0.27
Nodes (10): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+2 more)

### Community 66 - "post-editor.tsx"
Cohesion: 0.10
Nodes (27): BodyRead, Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal(), PostEditorHandle (+19 more)

### Community 67 - "posts-tab.tsx"
Cohesion: 0.21
Nodes (17): pinPostAction(), removePostAction(), Comment, CommentsTabProps, HiddenPhotos(), NoPermission(), UserAvatar(), Filter (+9 more)

### Community 68 - "profile-settings.tsx"
Cohesion: 0.25
Nodes (15): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), SIGNED_OUT, updateProfileAction(), updateThemeAction(), viewerId(), unstable_update (+7 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.15
Nodes (17): linkPreviewKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR, PUBLIC_DIRS, variantKeys(), LINK_HTML_MAX_BYTES (+9 more)

### Community 70 - "editor-extensions.ts"
Cohesion: 0.12
Nodes (15): @tiptap/core@3.34.0, @tiptap/extension-superscript@3.34.0, @tiptap/extension-table@3.34.0, @tiptap/extensions@3.34.0, @tiptap/starter-kit@3.34.0, @tiptap/core, @tiptap/extension-superscript, @tiptap/extension-table (+7 more)

### Community 71 - "styleguide-client.tsx"
Cohesion: 0.15
Nodes (22): useDemoVideoUrl(), ModPreview(), u(), CommunitiesPreview(), FeedbackPreview(), PostPreview(), ago(), c() (+14 more)

### Community 72 - "Button"
Cohesion: 0.12
Nodes (23): next-auth, metadata, StatusCard(), VerifyPage(), BlockButton(), BlockedNotice(), EditableRule, RulesSettingsClient() (+15 more)

### Community 73 - "actions/auth.ts"
Cohesion: 0.15
Nodes (24): checkUsernameAvailability(), chooseUsernameAction(), completeOnboardingAction(), loginWithGithub(), logoutAction(), registerAction(), ChooseUsernamePage(), handleSubmit() (+16 more)

### Community 74 - "Chip"
Cohesion: 0.21
Nodes (14): reviewPlatformReportAction(), dynamic, GlobalModerationPage(), communityChip(), PlatformReports(), decide(), Status, STATUS_LABEL (+6 more)

### Community 75 - "services/media.ts"
Cohesion: 0.19
Nodes (17): { config, s3 }, origins, getMediaConfig(), bucketName(), Clients, clients(), deleteObjects(), globalForMedia (+9 more)

### Community 76 - "media-worker.ts"
Cohesion: 0.15
Nodes (21): Jobs, bullmq, failLinkPreview(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue, LinkPreviewJob (+13 more)

### Community 77 - "(main)/page.tsx"
Cohesion: 0.09
Nodes (24): rsvpEventAction(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle (+16 more)

### Community 78 - "services/settings.ts"
Cohesion: 0.13
Nodes (24): bcryptjs, ConfirmEmailPage(), metadata, MainLayout(), SessionRefresh(), ThemePreferenceSync(), sendEmailChangeEmail(), BCRYPT_ROUNDS (+16 more)

### Community 79 - "cn"
Cohesion: 0.18
Nodes (13): CardAction(), DropdownMenuCheckboxItem(), DropdownMenuLabel(), DropdownMenuRadioItem(), DropdownMenuShortcut(), DropdownMenuSubContent(), DropdownMenuSubTrigger(), ScrollArea() (+5 more)

### Community 80 - "auth"
Cohesion: 0.20
Nodes (12): getNotificationsAction(), markReadAction(), metadata, OnboardingPage(), CommunitySettingsPage(), dynamic, Params, dynamic (+4 more)

### Community 81 - "app-shell.tsx"
Cohesion: 0.14
Nodes (21): dynamic, metadata, PreferencesSettingsPage(), AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink() (+13 more)

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "health.ts"
Cohesion: 0.14
Nodes (9): Health and alerts (#102), pool, prisma, dynamic, GET(), sameToken(), getMediaHealth(), HEALTH_LIMITS (+1 more)

### Community 84 - "@prisma/client@^7.6.0"
Cohesion: 0.17
Nodes (11): LoginSchema, OnboardingSchema, RegisterSchema, SetPasswordSchema, AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema (+3 more)

### Community 85 - "actions/auth.ts"
Cohesion: 0.21
Nodes (10): next, radix-ui, loginAction(), LoginPage(), metadata, LoginForm(), handleSubmit(), useFinishSignIn() (+2 more)

### Community 86 - "services/media.ts"
Cohesion: 0.08
Nodes (42): Access levels, getRemovedPostMediaAction(), State, RestrictedAccess, WEAKER, env(), envNumber(), evidenceRetentionDays() (+34 more)

### Community 87 - "Media uploads (#31, #100)"
Cohesion: 0.12
Nodes (15): Cleanup, Evidence and retention, Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally, Scaling notes (+7 more)

### Community 88 - "communities-page-client.tsx"
Cohesion: 0.16
Nodes (15): createCommunityAction(), CommunitiesPage(), dynamic, metadata, CommunitiesPageClient(), CommunityItem, SORTERS, View (+7 more)

### Community 89 - "media.test.ts"
Cohesion: 0.16
Nodes (14): archiveEvidence(), makeImageUpload(), deletedAvatar(), enqueue, enqueueRelocate, fakeQueue, goneAvatar(), Kind (+6 more)

### Community 90 - "reports-tab.tsx"
Cohesion: 0.17
Nodes (12): dismissReportAction(), resolveReportWithActionAction(), Report, ReportsTab(), confirmResolve(), dismiss(), ReportsTabProps, Status (+4 more)

### Community 91 - "quick-search.tsx"
Cohesion: 0.23
Nodes (12): Fetched, GROUPS, MobileQuickSearch(), QuickSearchProps, Suggestions, Sheet(), SheetClose(), SheetContent() (+4 more)

### Community 92 - "rate-limit.ts"
Cohesion: 0.18
Nodes (11): ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, logRedisUnavailableOnce(), passwordResetRateLimit, redisClient, registerRateLimit, reportRateLimit (+3 more)

### Community 93 - "account.ts"
Cohesion: 0.14
Nodes (22): deliver(), sendVerificationEmail(), estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords(), zxcvbn (+14 more)

### Community 95 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 96 - "utils.ts"
Cohesion: 0.13
Nodes (21): Params, PostRedirectPage(), SettingsLayout(), AuthShell(), BrandPanel(), SHOWCASE, Logo(), LogoMark() (+13 more)

### Community 97 - "community-card.tsx"
Cohesion: 0.35
Nodes (8): joinCommunityAction(), leaveCommunityAction(), CommunityCard(), CommunityCardData, JoinButton(), Cover(), useMembership(), toggle()

### Community 98 - "[slug]/page.tsx"
Cohesion: 0.33
Nodes (9): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getBlockedPostAuthor() (+1 more)

### Community 99 - "[name]/page.tsx"
Cohesion: 0.38
Nodes (6): CommunityPage(), dynamic, Params, SearchParams, getUpcomingEvents(), parseCommunityPostSort()

### Community 101 - "services/notifications.ts"
Cohesion: 0.57
Nodes (5): noBlockWith(), countUnreadNotifications(), listNotifications(), markAllNotificationsRead(), visibleNotificationWhere()

### Community 102 - "ForgotPasswordForm"
Cohesion: 0.47
Nodes (5): requestPasswordResetAction(), ForgotPasswordPage(), metadata, ForgotPasswordForm(), handleSubmit()

### Community 103 - "ResendVerification"
Cohesion: 0.67
Nodes (4): resendVerificationEmailAction(), VerifyEmailPage(), ResendVerification(), resend()

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 597 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `actions/auth.ts` to `report-sheet.tsx`, `restrictions-tab.tsx`, `services/evidence.ts`, `services/posts.ts`, `InlineAlert`, `dependencies`, `services/search.ts`, `editor-preview.tsx`, `services/moderation.ts`, `react`, `users.ts`, `link-preview-store.ts`, `styleguide-client.tsx`, `post-card.tsx`, `toast.tsx`, `sanitizeRichText`, `post-editor.tsx`, `profile-settings.tsx`, `actions/comments.ts`, `services/communities.ts`, `comment-thread.tsx`, `loadSettings`, `prisma.ts`, `fixtures.ts`, `package.json`, `notifications-client.tsx`, `actions/blocks.ts`, `posts-tab.tsx`, `profile-settings.tsx`, `Button`, `actions/auth.ts`, `Chip`, `(main)/page.tsx`, `services/settings.ts`, `auth`, `app-shell.tsx`, `quick-search.tsx`, `utils.ts`, `community-card.tsx`, `[slug]/page.tsx`, `[name]/page.tsx`, `ForgotPasswordForm`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `services/evidence.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0627027027027027 - nodes in this community are weakly interconnected._
- **Why does `Button()` connect `Button` to `report-sheet.tsx`, `restrictions-tab.tsx`, `services/evidence.ts`, `InlineAlert`, `pages-preview.tsx`, `GovernanceTab`, `editor-preview.tsx`, `react`, `create-event-form.tsx`, `panel.tsx`, `post-card.tsx`, `toast.tsx`, `RulesEditor`, `profile-settings.tsx`, `actions/comments.ts`, `comment-thread.tsx`, `prisma.ts`, `notifications-client.tsx`, `media-draft-editor.tsx`, `post-editor.tsx`, `posts-tab.tsx`, `profile-settings.tsx`, `styleguide-client.tsx`, `actions/auth.ts`, `Chip`, `(main)/page.tsx`, `services/settings.ts`, `cn`, `app-shell.tsx`, `actions/auth.ts`, `communities-page-client.tsx`, `reports-tab.tsx`, `quick-search.tsx`, `community-card.tsx`, `ForgotPasswordForm`, `ResendVerification`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `services/posts.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10631229235880399 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `report-sheet.tsx`, `restrictions-tab.tsx`, `services/evidence.ts`, `InlineAlert`, `pages-preview.tsx`, `dependencies`, `post-draft.ts`, `editor-preview.tsx`, `create-event-form.tsx`, `panel.tsx`, `post-card.tsx`, `toast.tsx`, `sanitizeRichText`, `post-editor.tsx`, `profile-settings.tsx`, `comment-thread.tsx`, `package.json`, `community-theme.ts`, `notifications-client.tsx`, `media-draft-editor.tsx`, `rich-text-content.tsx`, `post-editor.tsx`, `posts-tab.tsx`, `styleguide-client.tsx`, `Button`, `actions/auth.ts`, `Chip`, `(main)/page.tsx`, `services/settings.ts`, `cn`, `app-shell.tsx`, `actions/auth.ts`, `services/media.ts`, `communities-page-client.tsx`, `reports-tab.tsx`, `quick-search.tsx`, `utils.ts`, `community-card.tsx`, `[slug]/page.tsx`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08602150537634409 - nodes in this community are weakly interconnected._