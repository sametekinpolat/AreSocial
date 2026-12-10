# Graph Report - arel_social  (2026-12-11)

## Corpus Check
- 276 files · ~135,876 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .toml 1, .prisma 1)

## Summary
- 1773 nodes · 6180 edges · 84 communities (75 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 40 edges (avg confidence: 0.88)
- Token cost: 238,014 input · 0 output

## Graph Freshness
- Built from commit: `9277132e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- styleguide-client.tsx
- auth
- post-editor.tsx
- sample-content.ts
- schema.ts
- SectionCard
- editor-preview.tsx
- dependencies
- services/settings.ts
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
- panel.tsx
- NPM Scripts
- Input
- actions/settings.ts
- services/communities.ts
- PostCSS Config
- Graphify Skill
- NextAuth Route Handler
- toast.tsx
- community-page-client.tsx
- src/auth.ts
- react
- actions/moderation.ts
- profile-settings.tsx
- moderation.test.ts
- notifications-client.tsx
- Button
- post-card.tsx
- rich-text-content.tsx
- AGENTS.md
- validations/media.ts
- toast.tsx
- services/moderation.ts
- upload-client.ts
- services/media.ts
- validations.test.ts
- e2e-tests
- services/posts.ts
- chip.tsx
- overrides
- [slug]/page.tsx
- loadSettings
- [name]/moderation/page.tsx
- fixtures.ts
- next
- env
- create-event-form.tsx
- jobs
- communities-page-client.tsx
- postgres
- ci.yaml
- RulesEditor
- post-card.ts
- actions/auth.ts
- lucide-react
- post.ts
- media-draft-editor.tsx
- package.json
- sanitizeRichText
- (main)/layout.tsx
- next-auth.d.ts
- communities/page.tsx
- postPath
- ioredis
- repository
- media-setup.ts
- respondToInviteAction
- Waiter
- react-dom@^19.3.1
- @tiptap/starter-kit
- Media uploads (#31, #100)
- eslint.config.mjs
- markdown-content.tsx
- user-profile-client.tsx

## God Nodes (most connected - your core abstractions)
1. `cn()` - 160 edges
2. `Button()` - 103 edges
3. `react` - 95 edges
4. `auth` - 65 edges
5. `lucide-react` - 62 edges
6. `ok()` - 56 edges
7. `fail()` - 55 edges
8. `next` - 54 edges
9. `guard()` - 53 edges
10. `Chip()` - 52 edges

## Surprising Connections (you probably didn't know these)
- `Security model` --references--> `userId()`  [INFERRED]
  docs/media/README.md → src/actions/media.ts
- `Cleanup` --references--> `cleanupMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts
- `Evidence and retention` --references--> `User`  [INFERRED]
  docs/media/README.md → src/types/next-auth.d.ts
- `Access levels` --references--> `restrictMedia()`  [INFERRED]
  docs/media/README.md → src/lib/media/access.ts
- `Access levels` --references--> `getRemovedPostMedia()`  [INFERRED]
  docs/media/README.md → src/lib/services/media.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Auth.js/NextAuth adapter tables** — docs_database_er_diagram_auth___user_profiles_users, docs_database_er_diagram_auth___user_profiles_accounts, docs_database_er_diagram_auth___user_profiles_sessions, docs_database_er_diagram_auth___user_profiles_verification_tokens [INFERRED 0.85]
- **Content edit history auditing** — docs_database_er_diagram_content___interactions_posts, docs_database_er_diagram_content___interactions_comments, docs_database_er_diagram_content___interactions_post_edit_history, docs_database_er_diagram_content___interactions_comment_edit_history [INFERRED 0.85]
- **User engagement tables (votes and saves)** — docs_database_er_diagram_content___interactions_post_votes, docs_database_er_diagram_content___interactions_comment_votes, docs_database_er_diagram_content___interactions_saved_posts, docs_database_er_diagram_content___interactions_saved_comments [INFERRED 0.85]
- **Community membership and governance** — docs_database_er_diagram_communities___moderation_communities, docs_database_er_diagram_communities___moderation_community_members, docs_database_er_diagram_communities___moderation_community_invites, docs_database_er_diagram_communities___moderation_community_rules [INFERRED 0.85]
- **Community moderation tables** — docs_database_er_diagram_communities___moderation_community_moderators, docs_database_er_diagram_communities___moderation_community_restrictions, docs_database_er_diagram_communities___moderation_mod_logs, docs_database_er_diagram_communities___moderation_reports [INFERRED 0.85]

## Communities (84 total, 9 thin omitted)

### Community 0 - "styleguide-client.tsx"
Cohesion: 0.12
Nodes (29): radix-ui, useDemoVideoUrl(), CommunitiesPreview(), FeedbackPreview(), ProfilePreview(), PALETTE, Posts, StyleguideClient() (+21 more)

### Community 1 - "auth"
Cohesion: 0.18
Nodes (17): reportCommentAction(), createCommunityAction(), joinCommunityAction(), leaveCommunityAction(), CreatePostState, deletePostAction(), PostActionResult, updatePostAction() (+9 more)

### Community 2 - "post-editor.tsx"
Cohesion: 0.12
Nodes (21): LinkPopover(), apply(), Field, PostEditor(), addPhotos(), changeMedia(), setVideo(), toLocal() (+13 more)

### Community 3 - "sample-content.ts"
Cohesion: 0.13
Nodes (21): buildMockPosts(), metadata, StyleguidePage(), a(), b, code, doc(), h() (+13 more)

### Community 4 - "schema.ts"
Cohesion: 0.10
Nodes (22): postBodyExtensions(), SpoilerMark, @tiptap/core, Commands, BODY_HEADING_LEVEL, isSafeHref(), MARK_TYPES, MarkType (+14 more)

### Community 5 - "SectionCard"
Cohesion: 0.21
Nodes (12): SettingsLayout(), MOCK, SettingsPreview(), PreferencesSettings(), PrivacySettings(), ProfileSettings(), ReadOnlyRow(), RoutedSettingsShell() (+4 more)

### Community 6 - "editor-preview.tsx"
Cohesion: 0.10
Nodes (27): getRemovedPostMediaAction(), BASE_POST, draftMedia(), EditorPreview(), Start, STARTS, MOCK_LINK_PREVIEW_IMAGE, MOCK_PHOTO_DRAFTS (+19 more)

### Community 7 - "dependencies"
Cohesion: 0.05
Nodes (38): dependencies, @aws-sdk/s3-request-presigner@^3.1188.0, bcryptjs@^3.0.3, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^1.7.0, next@^16.5.1, nodemailer@^10.6.5 (+30 more)

### Community 8 - "services/settings.ts"
Cohesion: 0.18
Nodes (21): Evidence and retention, bcryptjs, SIGNED_OUT, deliver(), sendEmailChangeEmail(), sendVerificationEmail(), checkRateLimit(), findMediaEvidence() (+13 more)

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
Cohesion: 0.22
Nodes (15): createPostAction(), handleEditSubmit(), Status, usePostComposer(), reset(), submit(), draftProblem(), draftToFormData() (+7 more)

### Community 16 - "ER: Communities & Moderation"
Cohesion: 0.30
Nodes (12): comments, communities, community_invites, community_members, community_moderators, community_restrictions, community_rules, mod_logs (+4 more)

### Community 17 - "seed.ts"
Cohesion: 0.14
Nodes (8): pg@^8.20.0, @prisma/adapter-pg@^7.6.0, prisma@^7.6.0, pool, prisma, pg, prisma, @prisma/adapter-pg

### Community 18 - "ER: Auth & User Profiles"
Cohesion: 0.33
Nodes (6): accounts, global_moderators, sessions, user_preferences, users, verification_tokens

### Community 19 - "panel.tsx"
Cohesion: 0.11
Nodes (21): ModPreview(), u(), BrandPanel(), RulesSettingsClient(), RulesSettingsClientProps, CommunityAvatar(), CommunityTheme(), ModLogTab() (+13 more)

### Community 20 - "NPM Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, lint, media:setup, start, test, test:coverage (+4 more)

### Community 21 - "Input"
Cohesion: 0.22
Nodes (19): checkUsernameAvailability(), completeOnboardingAction(), OnboardingForm(), handleSubmit(), RegisterForm(), Availability, UsernameField(), useUsernameAvailability() (+11 more)

### Community 22 - "actions/settings.ts"
Cohesion: 0.20
Nodes (17): cancelEmailChangeAction(), changePasswordAction(), requestEmailChangeAction(), updateProfileAction(), viewerId(), AccountSettings(), EmailCard(), cancel() (+9 more)

### Community 23 - "services/communities.ts"
Cohesion: 0.07
Nodes (38): zod, CommunityActionResult, EventActionResult, CommunityPage(), dynamic, Params, SearchParams, getModerationContext() (+30 more)

### Community 27 - "toast.tsx"
Cohesion: 0.12
Nodes (29): COMMUNITIES, PostPreview(), ago(), c(), SKELETONS, CommunitiesLoading(), CommunityLoading(), HomeLoading() (+21 more)

### Community 28 - "community-page-client.tsx"
Cohesion: 0.10
Nodes (22): rsvpEventAction(), CommunityComposer(), CommunityEvent, CommunityInfo, CommunityPageClient(), CommunityPageClientProps, CommunityPost, ComposerHandle (+14 more)

### Community 29 - "src/auth.ts"
Cohesion: 0.26
Nodes (8): next-auth@5.0.0-beta.32, next-auth, authConfig, githubIPv4Fetch(), handlers, installGithubFetchPatch(), originalFetch, config

### Community 30 - "react"
Cohesion: 0.16
Nodes (17): react, SHOWCASE, ACTIONS, DAY, FALLBACK, Group, ModLogEntry, TIME (+9 more)

### Community 31 - "actions/moderation.ts"
Cohesion: 0.05
Nodes (94): sendInviteAction(), assignModeratorAction(), banUserAction(), closeCommunityAction(), currentUserId(), deleteCommunityAction(), deleteRuleAction(), dismissReportAction() (+86 more)

### Community 32 - "profile-settings.tsx"
Cohesion: 0.24
Nodes (12): applyProfileImagesAction(), ACCEPT, ImagesCard(), pick(), save(), ProfileSettingsData, SaveStep, STEP_LABEL (+4 more)

### Community 33 - "moderation.test.ts"
Cohesion: 0.11
Nodes (40): vitest, adapter, globalForPrisma, pool, prisma, createComment(), reportComment(), getPost() (+32 more)

### Community 34 - "notifications-client.tsx"
Cohesion: 0.11
Nodes (27): getNotificationsAction(), markAllReadAction(), markReadAction(), dynamic, NotificationsPage(), NotificationsPreview(), ago(), n() (+19 more)

### Community 35 - "Button"
Cohesion: 0.13
Nodes (20): resendVerificationEmailAction(), ConfirmEmailPage(), metadata, metadata, OnboardingPage(), metadata, RegisterPage(), metadata (+12 more)

### Community 36 - "post-card.tsx"
Cohesion: 0.07
Nodes (42): AppShellProps, CreatePostLink(), NavItem, UserMenu(), CommentBody(), CommentItem(), Ctx, MAX_INDENT (+34 more)

### Community 37 - "rich-text-content.tsx"
Cohesion: 0.36
Nodes (9): applyMark(), Block(), Blocks(), Inline(), InlineLink(), MARK_ORDER, PreviewBlock(), RichTextContent() (+1 more)

### Community 39 - "validations/media.ts"
Cohesion: 0.09
Nodes (20): detectMime(), ProcessedImage, ProcessedRendition, ApplyProfileImagesSchema, CreateUploadSchema, describeTypes(), MEDIA_KINDS, MEDIA_PURPOSES (+12 more)

### Community 41 - "toast.tsx"
Cohesion: 0.10
Nodes (22): body, code, display, metadata, RootLayout(), viewport, SessionProvider(), ThemeProvider() (+14 more)

### Community 42 - "services/moderation.ts"
Cohesion: 0.17
Nodes (38): Access levels, removalAccess(), requestMediaRelocation(), restrictMedia(), leaveCommunity(), respondToInvite(), createEvent(), toggleRsvp() (+30 more)

### Community 43 - "upload-client.ts"
Cohesion: 0.19
Nodes (19): completeUploadAction(), createUploadAction(), getUploadStatusesAction(), Result, SIGNED_OUT, userId(), useMediaUploads(), putFile() (+11 more)

### Community 44 - "services/media.ts"
Cohesion: 0.05
Nodes (78): Cleanup, Jobs, Removed media and evidence (#103), RestrictedAccess, WEAKER, isScannerEnabled(), scanBuffer(), ScanResult (+70 more)

### Community 45 - "validations.test.ts"
Cohesion: 0.18
Nodes (12): LoginSchema, passwordSchema(), AddRuleSchema, COMMUNITY_LIMITS, CreateCommunitySchema, InviteUserSchema, ChangePasswordSchema, EmailChangeSchema (+4 more)

### Community 46 - "e2e-tests"
Cohesion: 0.50
Nodes (4): runs-on, services, timeout-minutes, e2e-tests

### Community 47 - "services/posts.ts"
Cohesion: 0.10
Nodes (35): CommentActionResult, createCommentAction(), deleteCommentAction(), editCommentAction(), refreshPost(), saveCommentAction(), voteCommentAction(), submit() (+27 more)

### Community 48 - "chip.tsx"
Cohesion: 0.21
Nodes (15): Avatar(), AvatarProps, SIZES, initialsFrom(), channelToLinear(), colorFromString(), COMMUNITY_SWATCHES, communityThemeStyle() (+7 more)

### Community 49 - "overrides"
Cohesion: 0.67
Nodes (3): overrides, effect, nodemailer

### Community 50 - "[slug]/page.tsx"
Cohesion: 0.36
Nodes (8): dynamic, findPost, generateMetadata(), Params, PostPage(), getPostComments(), getCommunitySummary(), getViewerHandle()

### Community 51 - "loadSettings"
Cohesion: 0.16
Nodes (14): AccountSettingsPage(), dynamic, metadata, loadSettings(), dynamic, metadata, PreferencesSettingsPage(), dynamic (+6 more)

### Community 52 - "[name]/moderation/page.tsx"
Cohesion: 0.47
Nodes (5): CommunityModerationPage(), dynamic, Params, getModeratedCommunity(), getModerationPanel()

### Community 53 - "fixtures.ts"
Cohesion: 0.09
Nodes (30): nextConfig, projectRoot, @playwright/test@^1.59.1, vite@^8.4.2, { databaseUrl, redisUrl }, @playwright/test, vite, COMMUNITY (+22 more)

### Community 54 - "next"
Cohesion: 0.16
Nodes (14): next, loginAction(), loginWithGithub(), LoginPage(), metadata, signIn, LoginForm(), handleSubmit() (+6 more)

### Community 55 - "env"
Cohesion: 0.29
Nodes (7): runs-on, services, integration-tests, image, options, ports, redis

### Community 56 - "create-event-form.tsx"
Cohesion: 0.24
Nodes (11): createEventAction(), addHours(), combine(), CreateEventForm(), handleSubmit(), CreateEventFormProps, DURATIONS, pad() (+3 more)

### Community 57 - "jobs"
Cohesion: 0.33
Nodes (6): jobs, test-and-lint, unit-tests, env, runs-on, runs-on

### Community 58 - "communities-page-client.tsx"
Cohesion: 0.13
Nodes (22): AppShell(), buildNavItems(), SearchField(), useHideOnScroll(), AuthPrompt(), Logo(), LogoMark(), CommunitiesPageClient() (+14 more)

### Community 59 - "postgres"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 60 - "ci.yaml"
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, pull_request, push, permissions (+3 more)

### Community 61 - "RulesEditor"
Cohesion: 0.43
Nodes (7): addRuleAction(), refreshRules(), reorderRulesAction(), RulesEditor(), handleAdd(), handleDelete(), move()

### Community 62 - "post-card.ts"
Cohesion: 0.11
Nodes (25): dynamic, Params, UserProfilePage(), publicMediaUrl(), displayUrl(), displayVariant(), mediaIdOfKey(), MediaVariant (+17 more)

### Community 63 - "actions/auth.ts"
Cohesion: 0.12
Nodes (24): getIp(), logoutAction(), registerAction(), signOut, handleSubmit(), emailRateLimit, ensureRedisReady(), getErrorMessage() (+16 more)

### Community 64 - "lucide-react"
Cohesion: 0.16
Nodes (19): lucide-react, setPasswordAction(), SetPasswordPage(), handleSubmit(), LEVELS, PasswordInput(), PasswordStrengthMeter(), TEXT_TONE (+11 more)

### Community 65 - "post.ts"
Cohesion: 0.16
Nodes (16): blocksText(), blockText(), fromPlainText(), inlineText(), toPlainText(), RichTextBlock, RichTextDoc, RichTextInline (+8 more)

### Community 66 - "media-draft-editor.tsx"
Cohesion: 0.42
Nodes (8): LinkEmbedField(), MediaDraftEditor(), MediaHeader(), PhotoDraftGrid(), UploadOverlay(), VideoDraft(), LocalMediaFile, MediaDraft

### Community 67 - "package.json"
Cohesion: 0.07
Nodes (28): author, bugs, url, @auth/prisma-adapter@^2.11.1, bullmq@^6.7.13, file-type@^22.3.0, next-themes@^0.4.6, rate-limiter-flexible@^10.0.1 (+20 more)

### Community 68 - "sanitizeRichText"
Cohesion: 0.38
Nodes (13): children(), isObj(), isRichTextEmpty(), RichTextError, sanitizeRichText(), block(), blocks(), count() (+5 more)

### Community 69 - "(main)/layout.tsx"
Cohesion: 0.20
Nodes (13): updateThemeAction(), MainLayout(), dynamic, HomePage(), HomePageClient(), UpcomingEvents(), ThemePreferenceSync(), getUserCommunities() (+5 more)

### Community 70 - "next-auth.d.ts"
Cohesion: 0.33
Nodes (5): next-auth, next-auth/jwt, JWT, Session, User

### Community 71 - "communities/page.tsx"
Cohesion: 0.50
Nodes (4): CommunitiesPage(), dynamic, metadata, listCommunities()

### Community 72 - "postPath"
Cohesion: 0.60
Nodes (4): Params, PostRedirectPage(), getPostLocation(), postPath()

### Community 74 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 75 - "media-setup.ts"
Cohesion: 0.29
Nodes (4): @aws-sdk/client-s3@^3.1188.0, @aws-sdk/client-s3, { config, s3 }, origins

### Community 76 - "respondToInviteAction"
Cohesion: 1.00
Nodes (3): respondToInviteAction(), InviteActions(), respond()

### Community 80 - "Media uploads (#31, #100)"
Cohesion: 0.25
Nodes (7): Flow, Media uploads (#31, #100), Not done yet (sub-issues of #31), Running it locally, Scaling notes, Security model, Storage layout

### Community 82 - "eslint.config.mjs"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@^16.5.1, eslint, eslint-config-next

### Community 84 - "markdown-content.tsx"
Cohesion: 0.22
Nodes (6): react-markdown@^10.1.0, remark-gfm@^4.0.1, react-markdown, remark-gfm, components, previewComponents

### Community 86 - "user-profile-client.tsx"
Cohesion: 0.11
Nodes (35): class-variance-authority, dynamic, GlobalModerationPage(), CommentThread(), AboutColumn(), CommunityCard(), CommunityCardData, CommunityRule (+27 more)

## Knowledge Gaps
- **11 isolated node(s):** `{ GET, POST }`, `user_blocks`, `community_invites`, `comment_edit_history`, `post_edit_history` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 482 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `styleguide-client.tsx`, `post-editor.tsx`, `SectionCard`, `editor-preview.tsx`, `dependencies`, `post-draft.ts`, `panel.tsx`, `Input`, `actions/settings.ts`, `toast.tsx`, `community-page-client.tsx`, `actions/moderation.ts`, `profile-settings.tsx`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `rich-text-content.tsx`, `toast.tsx`, `upload-client.ts`, `chip.tsx`, `[slug]/page.tsx`, `next`, `create-event-form.tsx`, `communities-page-client.tsx`, `lucide-react`, `media-draft-editor.tsx`, `package.json`, `(main)/layout.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **What connects `{ GET, POST }`, `user_blocks`, `community_invites` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `styleguide-client.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11895161290322581 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `auth`, `sample-content.ts`, `SectionCard`, `dependencies`, `services/settings.ts`, `panel.tsx`, `Input`, `actions/settings.ts`, `services/communities.ts`, `community-page-client.tsx`, `react`, `actions/moderation.ts`, `profile-settings.tsx`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `toast.tsx`, `upload-client.ts`, `services/posts.ts`, `[slug]/page.tsx`, `loadSettings`, `[name]/moderation/page.tsx`, `fixtures.ts`, `communities-page-client.tsx`, `post-card.ts`, `actions/auth.ts`, `lucide-react`, `package.json`, `postPath`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `post-editor.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12258064516129032 - nodes in this community are weakly interconnected._
- **Why does `cn()` connect `styleguide-client.tsx` to `post-editor.tsx`, `SectionCard`, `editor-preview.tsx`, `panel.tsx`, `Input`, `toast.tsx`, `community-page-client.tsx`, `react`, `actions/moderation.ts`, `notifications-client.tsx`, `Button`, `post-card.tsx`, `rich-text-content.tsx`, `toast.tsx`, `chip.tsx`, `create-event-form.tsx`, `communities-page-client.tsx`, `RulesEditor`, `lucide-react`, `media-draft-editor.tsx`, `markdown-content.tsx`, `user-profile-client.tsx`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `sample-content.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13105413105413105 - nodes in this community are weakly interconnected._