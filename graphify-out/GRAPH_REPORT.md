# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 288 files · ~145,819 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1869 nodes · 6507 edges · 92 communities (80 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 43 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `ab42ca35`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- media-worker.ts
- cn
- validations/media.ts
- processor.ts
- schema.ts
- Button
- editor-preview.tsx
- dependencies
- link-preview-store.ts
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
- post-page-client.tsx
- NPM Scripts
- account-settings.tsx
- toActionState
- auth
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- page-skeletons.tsx
- community-page-client.tsx
- notifications-client.tsx
- react
- actions/moderation.ts
- safe-fetch.ts
- moderation.test.ts
- media-worker.ts
- comment-thread.tsx
- post-card.tsx
- NotificationsClient
- AGENTS.md
- keys.ts
- cn
- services/moderation.ts
- PostEditor
- storage.ts
- @aws-sdk/s3-request-presigner
- e2e-tests
- services/posts.ts
- chip.tsx
- create-event-form.tsx
- [slug]/page.tsx
- loadSettings
- [name]/moderation/page.tsx
- fixtures.ts
- next
- env
- lucide-react
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- actions/moderation.ts
- services/media.ts
- services/settings.ts
- profile-settings.tsx
- post.ts
- media-draft-editor.tsx
- package.json
- account.ts
- link-preview-fetcher.ts
- app-shell.tsx
- rate-limiter-flexible
- post-media.tsx
- rate-limit.ts
- format.ts
- actions/auth.ts
- user-profile-client.tsx
- password-strength.ts
- app/layout.tsx
- sanitizeRichText
- link-previews.test.ts
- markdown-content.tsx
- preferences-settings.tsx
- link-previews.ts
- [name]/page.tsx
- hidden-photos.tsx
- Chip
- normalizeUsername
- react-dom@^19.3.1
- @tiptap/core
- @tiptap/pm@3.34.0
- @tiptap/starter-kit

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
- `Link previews (#104)` --references--> `LinkPreview`  [INFERRED]
  docs/media/README.md → src/lib/services/types.ts
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Jobs` --references--> `fetchLinkPreview()`  [INFERRED]
  docs/media/README.md → src/lib/media/link-preview-fetcher.ts
- `Evidence and retention` --references--> `findMediaEvidence()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Evidence and retention` --references--> `setEvidenceLegalHold()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (92 total, 12 thin omitted)

### Community 0 - "media-worker.ts"
Cohesion: 0.18
Nodes (16): sharp@^0.35.6, bullmq, sharp, failLinkPreview(), enqueueLinkPreview(), enqueueProcessMedia(), enqueueRelocateMedia(), globalForQueue (+8 more)

### Community 1 - "cn"
Cohesion: 0.13
Nodes (27): radix-ui, useDemoVideoUrl(), FeedbackPreview(), ProfilePreview(), Section(), PALETTE, Posts, StyleguideClient() (+19 more)

### Community 2 - "validations/media.ts"
Cohesion: 0.15
Nodes (12): ApplyProfileImagesSchema, CreateUploadSchema, isPurposeEnabled(), LINK_URL_MAX, MEDIA_KINDS, MEDIA_PURPOSES, MediaKind, PostMediaInput (+4 more)

### Community 3 - "processor.ts"
Cohesion: 0.21
Nodes (14): isScannerEnabled(), scanBuffer(), ScanResult, renditionKey(), detectMime(), MediaRejectedError, ProcessedImage, ProcessedRendition (+6 more)

### Community 4 - "schema.ts"
Cohesion: 0.09
Nodes (21): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, MARK_TYPES, MarkType, Obj (+13 more)

### Community 5 - "Button"
Cohesion: 0.11
Nodes (21): class-variance-authority, lucide-react, metadata, VerifyEmailPage(), SettingsLayout(), ResendVerification(), InviteUserFormProps, EditableRule (+13 more)

### Community 6 - "editor-preview.tsx"
Cohesion: 0.10
Nodes (31): BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, buildMockPosts(), metadata, StyleguidePage() (+23 more)

### Community 7 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, @aws-sdk/client-s3@^3.1188.0, bcryptjs@^3.0.3, bullmq@^6.7.13, class-variance-authority@^0.7.1, file-type@^22.3.0, ioredis@^5.10.1, lucide-react@^1.7.0 (+27 more)

### Community 8 - "link-preview-store.ts"
Cohesion: 0.09
Nodes (21): RestrictedAccess, WEAKER, env(), evidenceRetentionDays(), getMediaConfig(), isMediaConfigured(), MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION (+13 more)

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
Cohesion: 0.13
Nodes (23): Field, PostEditorProps, handleEditSubmit(), Status, usePostComposer(), reset(), submit(), UploadState (+15 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "post-page-client.tsx"
Cohesion: 0.12
Nodes (19): CommentThread(), AboutColumn(), EventsPanel(), handleRsvp(), CommunityRule, CommunityRulesCard(), PostPageClient(), PostPageCommunity (+11 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "account-settings.tsx"
Cohesion: 0.14
Nodes (35): checkUsernameAvailability(), setPasswordAction(), metadata, OnboardingPage(), SetPasswordPage(), handleSubmit(), metadata, RegisterPage() (+27 more)

### Community 22 - "toActionState"
Cohesion: 0.09
Nodes (34): EventActionResult, rsvpEventAction(), createPostAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction(), votePostAction() (+26 more)

### Community 23 - "auth"
Cohesion: 0.08
Nodes (47): addRuleAction(), CommunityActionResult, createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), refreshRules(), reorderRulesAction(), respondToInviteAction() (+39 more)

### Community 27 - "page-skeletons.tsx"
Cohesion: 0.17
Nodes (24): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+16 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.11
Nodes (15): next-auth, CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle (+7 more)

### Community 29 - "notifications-client.tsx"
Cohesion: 0.18
Nodes (11): ConfirmEmailPage(), metadata, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, SessionRefresh() (+3 more)

### Community 30 - "react"
Cohesion: 0.24
Nodes (9): react, LEVELS, TEXT_TONE, Segment, StatTileProps, lineTone, softTone, solidTone (+1 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.09
Nodes (52): Comment, CommentsTab(), CommentsTabProps, ACTIONS, DAY, FALLBACK, Group, ModLogEntry (+44 more)

### Community 32 - "safe-fetch.ts"
Cohesion: 0.13
Nodes (15): blocked, checkFetchUrl(), decode(), guardedLookup(), isPublicAddress(), mappedIpv4(), RawResponse, readCapped() (+7 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.12
Nodes (37): vitest, adapter, globalForPrisma, pool, prisma, reportComment(), setup(), setup() (+29 more)

### Community 34 - "media-worker.ts"
Cohesion: 0.12
Nodes (25): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago(), n() (+17 more)

### Community 35 - "comment-thread.tsx"
Cohesion: 0.08
Nodes (35): CommentActionResult, deleteCommentAction(), editCommentAction(), refreshPost(), reportCommentAction(), saveCommentAction(), voteCommentAction(), UserMenu() (+27 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.11
Nodes (22): MarkdownContent(), NotificationItem(), announceRsvp(), PhotoLightbox(), ViewerArrow(), PostBody(), PostCard(), handleRsvp() (+14 more)

### Community 37 - "NotificationsClient"
Cohesion: 0.23
Nodes (12): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+4 more)

### Community 39 - "keys.ts"
Cohesion: 0.14
Nodes (17): publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant, MediaVariants, parseVariants(), PUBLIC_DIR (+9 more)

### Community 41 - "cn"
Cohesion: 0.13
Nodes (18): MONTH, TIME, WEEKDAY, close(), DURATION, emit(), EMPTY, ICON (+10 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.13
Nodes (50): Access levels, removalAccess(), requestMediaRelocation(), restrictMedia(), createComment(), toggleSaveComment(), leaveCommunity(), respondToInvite() (+42 more)

### Community 43 - "PostEditor"
Cohesion: 0.05
Nodes (54): Evidence and retention, Flow, Link previews (#104), Media uploads (#31, #100), Not done yet (sub-issues of #31), Removed media and evidence (#103), Running it locally, Scaling notes (+46 more)

### Community 44 - "storage.ts"
Cohesion: 0.20
Nodes (16): { config, s3 }, origins, bucketName(), clients(), deleteObjects(), globalForMedia, headUpload(), isNotFoundStatus() (+8 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.10
Nodes (27): attachPostImages(), checkPostImages(), MediaAttachError, NO_USER, PostCardRow, visiblePostWhere, CommentLocation, deleteComment() (+19 more)

### Community 48 - "chip.tsx"
Cohesion: 0.21
Nodes (15): CommunityTheme(), Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES (+7 more)

### Community 49 - "create-event-form.tsx"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 50 - "[slug]/page.tsx"
Cohesion: 0.13
Nodes (20): dynamic, findPost, generateMetadata(), Params, PostPage(), dynamic, Params, UserProfilePage() (+12 more)

### Community 51 - "loadSettings"
Cohesion: 0.15
Nodes (15): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+7 more)

### Community 52 - "[name]/moderation/page.tsx"
Cohesion: 0.19
Nodes (11): CommunityModerationPage(), dynamic, Params, getModerationContext(), getModeratorScope(), ModerationContext, getModeratedCommunity(), getModerationPanel() (+3 more)

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (31): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+23 more)

### Community 54 - "next"
Cohesion: 0.19
Nodes (11): next, LoginPage(), metadata, AuthPrompt(), BrandPanel(), SHOWCASE, Logo(), LogoMark() (+3 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "lucide-react"
Cohesion: 0.14
Nodes (18): createCommentAction(), createEventAction(), ModPreview(), u(), CommentComposer(), submit(), addHours(), combine() (+10 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.16
Nodes (17): CommunitiesPreview(), CommunitiesPageClient(), CommunityItem, SORTERS, View, CreateCommunityForm(), nameProblem(), toCommunityName() (+9 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "actions/moderation.ts"
Cohesion: 0.10
Nodes (45): assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction(), ModerationResult (+37 more)

### Community 62 - "services/media.ts"
Cohesion: 0.13
Nodes (22): Cleanup, Jobs, variantKeys(), BucketKind, uploadRateLimit, archiveEvidence(), canSee(), cleanupMedia() (+14 more)

### Community 63 - "services/settings.ts"
Cohesion: 0.14
Nodes (20): zod, emailChangeIdentifier(), LoginSchema, OnboardingSchema, passwordSchema(), RegisterSchema, SetPasswordSchema, usernameSchema (+12 more)

### Community 64 - "profile-settings.tsx"
Cohesion: 0.14
Nodes (17): MOCK, SettingsPreview(), PreferencesSettings(), PrivacySettings(), ACCEPT, ProfileSettings(), ProfileSettingsData, SaveStep (+9 more)

### Community 65 - "post.ts"
Cohesion: 0.16
Nodes (14): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), isRichTextEmpty(), BodyFields, COMMENT_LIMITS (+6 more)

### Community 66 - "media-draft-editor.tsx"
Cohesion: 0.21
Nodes (14): LinkPopover(), CaptionButton(), LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft() (+6 more)

### Community 67 - "package.json"
Cohesion: 0.08
Nodes (24): author, bugs, url, @auth/prisma-adapter@^2.11.1, clsx@^2.1.1, nodemailer@^10.6.5, @prisma/client@^7.6.0, @zxcvbn-ts/language-common@^4.2.0 (+16 more)

### Community 68 - "account.ts"
Cohesion: 0.18
Nodes (17): bcryptjs, metadata, StatusCard(), VerifyPage(), deliver(), sendEmailChangeEmail(), sendVerificationEmail(), BCRYPT_ROUNDS (+9 more)

### Community 69 - "link-preview-fetcher.ts"
Cohesion: 0.16
Nodes (18): linkPreviewKey(), absoluteHttpUrl(), attributes(), cleanText(), decodeEntities(), decodeHtml(), LINK_HTML_MAX_BYTES, LINK_TEXT_LIMITS (+10 more)

### Community 70 - "app-shell.tsx"
Cohesion: 0.22
Nodes (15): AppShell(), AppShellProps, Badge(), buildNavItems(), CreatePostLink(), MobileTabBar(), renderItem(), NavItem (+7 more)

### Community 72 - "post-media.tsx"
Cohesion: 0.17
Nodes (14): PhotoViewerPost, CarouselArrow(), EXTERNAL, hostOf(), LinkEmbed(), PhotoCarousel(), PostMediaView(), PostVideoPlayer() (+6 more)

### Community 73 - "rate-limit.ts"
Cohesion: 0.15
Nodes (10): ioredis, checkRateLimit(), emailRateLimit, ensureRedisReady(), getErrorMessage(), linkPreviewRateLimit, loginRateLimit, logRedisUnavailableOnce() (+2 more)

### Community 74 - "format.ts"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 75 - "actions/auth.ts"
Cohesion: 0.19
Nodes (15): completeOnboardingAction(), getIp(), loginAction(), loginWithGithub(), logoutAction(), registerAction(), resendVerificationEmailAction(), signIn (+7 more)

### Community 76 - "user-profile-client.tsx"
Cohesion: 0.20
Nodes (12): CommunityCardData, SplitBar(), KarmaPanel(), ModeratesPanel(), ProfileComment, ProfileUser, Tab, UserProfileClient() (+4 more)

### Community 77 - "password-strength.ts"
Cohesion: 0.26
Nodes (10): loadStrength(), PasswordStrengthState, StrengthModule, estimatePasswordStrength(), PasswordStrength, passwordStrengthError(), SITE_WORDS, userInputWords() (+2 more)

### Community 78 - "app/layout.tsx"
Cohesion: 0.23
Nodes (8): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider()

### Community 79 - "sanitizeRichText"
Cohesion: 0.50
Nodes (12): children(), isObj(), RichTextError, sanitizeRichText(), block(), blocks(), count(), inline() (+4 more)

### Community 80 - "link-previews.test.ts"
Cohesion: 0.17
Nodes (6): enqueueLinkPreview, fakeDns, Handler, local(), renditions, routes

### Community 81 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 82 - "preferences-settings.tsx"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 83 - "link-previews.ts"
Cohesion: 0.42
Nodes (8): apply(), findLinkPreview(), toLinkPreviewState(), isSafeHref(), normalizeHref(), getLinkPreviewState(), normalizeLinkUrl(), requestLinkPreview()

### Community 84 - "[name]/page.tsx"
Cohesion: 0.36
Nodes (7): CommunityPage(), dynamic, Params, SearchParams, getUpcomingEvents(), getCommunityPosts(), parseCommunityPostSort()

### Community 85 - "hidden-photos.tsx"
Cohesion: 0.50
Nodes (4): getRemovedPostMediaAction(), HiddenPhotos(), State, HiddenMediaItem

### Community 86 - "Chip"
Cohesion: 0.24
Nodes (12): dynamic, GlobalModerationPage(), CommunityAvatar(), CommunityCard(), JoinButton(), Chip(), ChipProps, chipVariants (+4 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 514 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `cn`, `Button`, `editor-preview.tsx`, `dependencies`, `post-draft.ts`, `post-page-client.tsx`, `account-settings.tsx`, `toActionState`, `page-skeletons.tsx`, `community-page-client.tsx`, `notifications-client.tsx`, `actions/moderation.ts`, `media-worker.ts`, `comment-thread.tsx`, `post-card.tsx`, `NotificationsClient`, `cn`, `PostEditor`, `chip.tsx`, `[slug]/page.tsx`, `next`, `lucide-react`, `communities-page-client.tsx`, `actions/moderation.ts`, `profile-settings.tsx`, `media-draft-editor.tsx`, `package.json`, `app-shell.tsx`, `post-media.tsx`, `user-profile-client.tsx`, `password-strength.ts`, `app/layout.tsx`, `hidden-photos.tsx`, `Chip`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `cn` be split into smaller, more focused modules?**
  _Cohesion score 0.1319073083778966 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `Button`, `editor-preview.tsx`, `dependencies`, `post-page-client.tsx`, `account-settings.tsx`, `toActionState`, `auth`, `community-page-client.tsx`, `notifications-client.tsx`, `actions/moderation.ts`, `media-worker.ts`, `comment-thread.tsx`, `post-card.tsx`, `PostEditor`, `[slug]/page.tsx`, `loadSettings`, `[name]/moderation/page.tsx`, `fixtures.ts`, `communities-page-client.tsx`, `actions/moderation.ts`, `profile-settings.tsx`, `package.json`, `account.ts`, `app-shell.tsx`, `actions/auth.ts`, `user-profile-client.tsx`, `app/layout.tsx`, `[name]/page.tsx`, `Chip`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09486166007905138 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `cn` to `Button`, `post-draft.ts`, `post-page-client.tsx`, `account-settings.tsx`, `page-skeletons.tsx`, `community-page-client.tsx`, `react`, `actions/moderation.ts`, `media-worker.ts`, `comment-thread.tsx`, `post-card.tsx`, `NotificationsClient`, `cn`, `PostEditor`, `chip.tsx`, `next`, `lucide-react`, `communities-page-client.tsx`, `actions/moderation.ts`, `profile-settings.tsx`, `media-draft-editor.tsx`, `app-shell.tsx`, `post-media.tsx`, `user-profile-client.tsx`, `app/layout.tsx`, `markdown-content.tsx`, `Chip`, `normalizeUsername`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `Button` be split into smaller, more focused modules?**
  _Cohesion score 0.11411411411411411 - nodes in this community are weakly interconnected._