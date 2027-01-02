import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert, Pressable, TextInput, View } from "react-native";
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera, Clapperboard, FileX, Globe, ImagePlus, Users, X } from "lucide-react-native";
import type { JoinedCommunity } from "@aresocial/shared/api";
import { ALREADY_POSTED_MESSAGE, alreadyPostedIn, newClientKey } from "@aresocial/shared/client-key";
import {
  DISCARD_LABEL,
  DISCARD_QUESTIONS,
  KEEP_EDITING_LABEL,
  draftPayload,
  draftProblem,
  draftSnapshot,
  editPayload,
  isDraftEmpty,
  postMediaToDraft,
  type MediaDraft,
  type PostDraft,
  type UploadState,
} from "@aresocial/shared/composer";
import type { FeedPostData } from "@aresocial/shared/posts";
import { SIMPLIFIED_NOTICE } from "@aresocial/shared/rich-text/editor";
import { fromPlainText } from "@aresocial/shared/rich-text/plain-text";
import { hasUnknownRichText } from "@aresocial/shared/rich-text/unknown";
import { POST_LIMITS } from "@aresocial/shared/validations/post";
import { flairProblem } from "@aresocial/shared/validations/flair";
import {
  MEDIA_LIMITS,
  checkMediaFile,
  formatMb,
  type MediaKind,
} from "@aresocial/shared/validations/media";
import { CommunityPicker } from "@/components/composer/community-picker";
import { FlairPicker } from "@/components/flairs/flair-picker";
import { MediaDraftView } from "@/components/composer/media-draft";
import { EditorLayout } from "@/components/editor/editor-layout";
import { EditorToolbar, ToolButton } from "@/components/editor/editor-toolbar";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { useRichTextEditor } from "@/components/editor/use-rich-text-editor";
import { Button, EmptyState, InlineAlert, Sheet, Skeleton, Text, ToastViewport, useSheetFollowUp, useToast } from "@/components/ui";
import { UPLOAD_KINDS, uploadBadge, uploadNotice, uploadsAllowed } from "@aresocial/shared/upload-switches";
import { useUploadSwitches } from "@/hooks/use-app-config";
import { useIsChangingMembership } from "@/hooks/use-communities";
import { useEditPost, useJoinedCommunities, usePhotoUploads, useSubmitPost } from "@/hooks/use-composer";
import { useCommunityFlairs } from "@/hooks/use-flairs";
import { usePost } from "@/hooks/use-posts";
import { useHoldUpdate } from "@/lib/app-update";
import { cx } from "@/lib/cx";
import { errorMessage } from "@/lib/errors";
import { pickPhotos, type PickedFile } from "@/lib/uploads";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

type Media = MediaDraft<PickedFile>;

const CLOSE_BAR_HEIGHT = 56;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * The full-screen composer (#180), laid out like the web's mobile "sheet"
 * composer: Close · New post · Post on top, then the community, the title,
 * the post's flair (#320), the body and its media, with the toolbar riding
 * on the keyboard.
 * `?community=name` preselects a community (from its page), as soon as it is
 * in your list (#490); `?edit=id` edits your own post instead. Drafts aren't
 * kept; leaving with something unsaved asks first.
 */
export default function ComposeScreen() {
  const params = useLocalSearchParams<{ community?: string; edit?: string }>();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1">
      {params.edit ? <EditPost id={params.edit} /> : <NewPost community={params.community} />}
      {/* An iPhone shows the composer above the app's own toasts (#491). */}
      <ToastViewport top={insets.top + CLOSE_BAR_HEIGHT} />
    </View>
  );
}

function NewPost({ community }: { community?: string }) {
  const { status } = useSession();
  const communities = useJoinedCommunities();
  // Joining shows at once on the community's page, before the server has saved it.
  const joining = useIsChangingMembership(community ?? "");
  // An open composer holds the draft, so no later refresh of the list may close it (#374).
  const [opened, setOpened] = useState(false);
  const joined = communities.data ?? [];
  if (joined.length > 0 && !opened) setOpened(true);

  // Guests can't post: the sign-in screen instead.
  useEffect(() => {
    if (status !== "signed-in") router.replace("/login");
  }, [status]);
  if (status !== "signed-in") return null;

  // An empty list may be from before you joined or created your first one (#490).
  if (!opened && (communities.isPending || communities.isFetching || joining)) return <ComposerSkeleton />;
  if (!opened) {
    return (
      <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-canvas">
        <CloseBar onClose={() => router.back()} />
        <View className="flex-1 justify-center p-6">
          {communities.isError ? (
            <EmptyState
              tone="danger"
              icon={Users}
              title="Couldn't load your communities"
              description={errorMessage(communities.error)}
              action={<Button onPress={() => void communities.refetch()}>Try again</Button>}
            />
          ) : (
            <EmptyState icon={Users} title="Join a community first" description="Posts go to a community. Join one, then share something there." />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const preselected = joined.find((c) => c.name === community) ?? null;
  return <Composer communities={joined} preselected={preselected} />;
}

/** Editing your own post, like the web's inline editor: its title, flair, body and media. */
function EditPost({ id }: { id: string }) {
  const { status, user } = useSession();
  const post = usePost(id);

  useEffect(() => {
    if (status !== "signed-in") router.replace("/login");
  }, [status]);
  if (status !== "signed-in") return null;

  // A list's cached card has only the excerpt (#206): wait for the full post before editing it.
  if (post.isPending || post.isPlaceholderData) return <ComposerSkeleton />;
  if (!post.data || post.data.authorId !== user?.id) {
    return (
      <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-canvas">
        <CloseBar title="Edit post" onClose={() => router.back()} />
        <View className="flex-1 justify-center p-6">
          {post.isError && !post.data ? (
            <EmptyState
              tone="danger"
              icon={FileX}
              title="Couldn't load this post"
              description={errorMessage(post.error)}
              action={<Button onPress={() => void post.refetch()}>Try again</Button>}
            />
          ) : (
            <EmptyState icon={FileX} title="You can only edit your own posts" />
          )}
        </View>
      </SafeAreaView>
    );
  }
  // Saving from here would drop what this app doesn't know (#444).
  if (hasUnknownRichText(post.data.content)) {
    return (
      <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-canvas">
        <CloseBar title="Edit post" onClose={() => router.back()} />
        <View className="flex-1 justify-center p-6">
          <EmptyState icon={Globe} title="Edit this post on the website" description="It has something this version of the app can't edit yet." />
        </View>
      </SafeAreaView>
    );
  }
  const community = { id: "", name: post.data.communityName };
  return <Composer communities={[community]} preselected={community} editing={post.data} />;
}

function ComposerSkeleton() {
  return (
    <SafeAreaView edges={["top"]} className="flex-1 gap-3 bg-canvas p-4" accessibilityLabel="Loading the composer">
      <Skeleton className="h-12 w-full rounded-chip" />
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-40 w-full" />
    </SafeAreaView>
  );
}

function CloseBar({ title = "New post", onClose, children }: { title?: string; onClose: () => void; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center justify-between border-b border-line px-2" style={{ height: CLOSE_BAR_HEIGHT }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={6} className="size-11 items-center justify-center">
        <X size={24} color={colors.fg} />
      </Pressable>
      <Text accessibilityRole="header" className="font-display text-lg text-fg">
        {title}
      </Text>
      <View className="min-w-11 items-end pr-1">{children}</View>
    </View>
  );
}

function Composer({
  communities,
  preselected,
  editing: opened,
}: {
  communities: JoinedCommunity[];
  preselected: JoinedCommunity | null;
  /** The post being edited; posts a new one when left out. */
  editing?: FeedPostData;
}) {
  const toast = useToast();
  const navigation = useNavigation();
  // One per draft, so trying again after a lost answer never posts twice (#369).
  const [clientKey] = useState(newClientKey);
  /** The post an earlier try had already saved, without the latest changes: the draft goes on as an edit of it. */
  const [saved, setSaved] = useState<{ post: FeedPostData; notice: string } | null>(null);
  const editing = opened ?? saved?.post;
  // What the post has: its media, and when editing began its body (older posts are plain text).
  const initialMedia = useMemo(() => (editing ? postMediaToDraft<PickedFile>(editing.media) : null), [editing]);
  const editor = useRichTextEditor(opened ? (opened.content ?? fromPlainText(opened.body ?? "")) : null);
  const create = useSubmitPost();
  const edit = useEditPost(editing?.id ?? "");
  const [community, setCommunity] = useState<JoinedCommunity | null>(preselected);
  // Flair (#320): the picked community's choices. A flair belongs to its community, so switching clears it.
  const flairChoice = useCommunityFlairs(community?.name ?? null).data ?? null;
  const initialFlairId = editing?.flair?.id ?? null;
  const [flairId, setFlairId] = useState<string | null>(initialFlairId);
  const flairChanged = flairId !== initialFlairId;
  // An edit is checked only when the flair changed: a post can keep what it had.
  const flairWhy = editing && !flairChanged ? null : flairProblem(flairChoice, flairId);
  const [title, setTitle] = useState(editing?.title ?? "");
  const [titleFocused, setTitleFocused] = useState(!editing);
  const [media, setMedia] = useState<Media | null>(initialMedia);
  const [error, setError] = useState<string | null>(null);
  // The list can arrive after the composer opened (#490). Never replaces a pick,
  // and one that later leaves the list stays, with the draft and its flair (#374).
  if (!community && preselected) {
    setCommunity(preselected);
    setError(null);
  }
  const [photoSourceOpen, setPhotoSourceOpen] = useState(false);
  const photoSource = useSheetFollowUp(photoSourceOpen, () => setPhotoSourceOpen(false));
  /** Set when leaving for good (posted, or discard confirmed): then nothing asks. */
  const [exit, setExit] = useState<{ action?: Parameters<typeof navigation.dispatch>[0] } | null>(null);

  // Runtime upload switches (#331), checked again each time the composer opens.
  const { switches, refresh: refreshSwitches } = useUploadSwitches({ refreshOnMount: true });
  const pending = create.isPending || edit.isPending;
  const draft: PostDraft<PickedFile> = { title, content: editor.read.content, bodyLength: editor.read.length, media };
  const problem = editor.read.error ?? draftProblem(draft, { switches }) ?? flairWhy;
  // A new post asks before closing once anything is written; an edit, once anything changed.
  const [unchanged] = useState(() => draftSnapshot(draft));
  const unsaved = editing ? draftSnapshot(draft) !== unchanged || flairChanged : !isDraftEmpty(draft);

  /* ── Leaving ─────────────────────────────────────────────────────── */

  useHoldUpdate(unsaved && !exit);

  // Back button, swipe and Close all ask before throwing a draft away.
  usePreventRemove(unsaved && !exit, ({ data }) => {
    const { title: heading, message } = DISCARD_QUESTIONS[editing ? "edit" : "post"];
    Alert.alert(heading, message, [
      { text: KEEP_EDITING_LABEL, style: "cancel" },
      {
        text: DISCARD_LABEL,
        style: "destructive",
        onPress: () => setExit({ action: data.action }),
      },
    ]);
  });
  // Leaves once the guard above is off.
  useEffect(() => {
    if (!exit) return;
    if (exit.action) navigation.dispatch(exit.action);
    else router.back();
  }, [exit, navigation]);

  /* ── Media ───────────────────────────────────────────────────────── */

  const uploads = usePhotoUploads((localId: string, upload: UploadState) => {
    // A refusal may mean uploads were just paused (#331): show the new state.
    if (upload.status === "failed") refreshSwitches();
    setMedia((prev) => (prev?.kind === "photos" ? { kind: "photos", photos: prev.photos.map((p) => (p.id === localId ? { ...p, upload } : p)) } : prev));
  });
  // Paused kinds (and photos turned off) get a notice; video that is off just shows "Soon".
  const uploadNotices = UPLOAD_KINDS.flatMap((kind) => {
    const { state } = switches[kind];
    const show = state === "maintenance" || (state === "off" && kind === "photos");
    const text = show ? uploadNotice(switches, kind) : null;
    return text ? [{ kind, text }] : [];
  });

  function mediaDisabled(kind: MediaKind) {
    if (pending) return true;
    if (media && media.kind !== kind) return true; // one media kind per post
    if (kind === "photos" || kind === "video") return !uploadsAllowed(switches, kind);
    return false;
  }

  /** Replaces the media, stopping uploads of photos that are gone. */
  function changeMedia(next: Media | null) {
    const kept = new Set(next?.kind === "photos" ? next.photos.map((p) => p.id) : []);
    if (media?.kind === "photos") for (const p of media.photos) if (!kept.has(p.id)) uploads.cancel(p.id);
    setMedia(next);
  }

  async function addPhotos(source: "library" | "camera") {
    const current = media?.kind === "photos" ? media.photos : [];
    const room = MEDIA_LIMITS.photosMax - current.length;
    if (room <= 0) return toast(`A post can have up to ${MEDIA_LIMITS.photosMax} photos.`);
    const picked = await pickPhotos(source, room);
    if ("unavailable" in picked) return toast("Adding photos needs the latest version of the app.", "warning");
    if ("denied" in picked) return toast("Allow camera access in Settings to take a photo.", "warning");
    if (!picked.files.length) return;
    const valid = picked.files.filter((f) => checkMediaFile("POST_IMAGE", f) === null);
    if (valid.length < picked.files.length) toast(`Some files were skipped (photos only, up to ${formatMb(MEDIA_LIMITS.photoMaxBytes)} each).`);
    if (valid.length > room) toast(`A post can have up to ${MEDIA_LIMITS.photosMax} photos.`);
    const added = valid.slice(0, room).map((file) => ({
      id: newId(),
      name: file.name,
      file,
      previewUrl: file.uri,
      upload: { status: "uploading", progress: 0 } as UploadState,
    }));
    if (!added.length) return;
    setMedia((prev) => ({ kind: "photos", photos: [...(prev?.kind === "photos" ? prev.photos : []), ...added] }));
    for (const item of added) uploads.start(item.id, item.file);
  }

  /** Uploads a failed photo again, keeping its place and caption. */
  function retryPhoto(id: string) {
    const photo = media?.kind === "photos" ? media.photos.find((p) => p.id === id) : undefined;
    if (!photo?.file || photo.upload?.status !== "failed") return;
    setMedia((prev) =>
      prev?.kind === "photos"
        ? { kind: "photos", photos: prev.photos.map((p) => (p.id === id ? { ...p, upload: { status: "uploading", progress: 0 } } : p)) }
        : prev
    );
    uploads.start(id, photo.file);
  }

  /* ── Posting ─────────────────────────────────────────────────────── */

  async function submit() {
    if (!community) return setError("Pick a community to post in.");
    // Reads the body as it is now, even mid-typing.
    const read = await editor.flush();
    if (read.error) return setError(read.error);
    const latest: PostDraft<PickedFile> = { title, content: read.content, bodyLength: read.length, media };
    const why = draftProblem(latest, { switches }) ?? flairWhy;
    if (why) return setError(why);
    setError(null);
    if (editing) {
      // The flair is sent only when it changed (null removes it).
      edit.mutate({ ...editPayload(latest, initialMedia), ...(flairChanged ? { flairId } : {}) }, {
        onSuccess: () => {
          toast("Post updated", "success");
          setExit({});
        },
        onError: (e) => setError(errorMessage(e)),
      });
      return;
    }
    create.mutate(
      { ...draftPayload(latest), communityId: community.id, ...(flairId ? { flairId } : {}), clientKey },
      {
        onSuccess: (post) => {
          if (post.draftChanged) {
            const moved = post.communityName !== community.name;
            setSaved({ post, notice: moved ? alreadyPostedIn(post.communityName) : ALREADY_POSTED_MESSAGE });
            if (moved) {
              setCommunity({ id: "", name: post.communityName });
              setFlairId(post.flair?.id ?? null);
            }
            return;
          }
          toast("Your post is now live in the feed.", "success");
          setExit({});
        },
        onError: (e) => setError(errorMessage(e)),
      }
    );
  }

  const overLimit = editor.read.length > POST_LIMITS.bodyMax;
  const mediaTools = (
    <>
      <ToolButton
        label="Link embed"
        icon={Globe}
        active={media?.kind === "link"}
        disabled={mediaDisabled("link")}
        onPress={() => media?.kind !== "link" && changeMedia({ kind: "link", url: "" })}
      />
      <ToolButton
        label="Photo"
        icon={ImagePlus}
        active={media?.kind === "photos"}
        disabled={mediaDisabled("photos")}
        badge={uploadBadge(switches, "photos")}
        onPress={() => setPhotoSourceOpen(true)}
      />
      <ToolButton
        label="Video"
        icon={Clapperboard}
        active={media?.kind === "video"}
        disabled={mediaDisabled("video")}
        badge={uploadBadge(switches, "video")}
        onPress={() => {}}
      />
    </>
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <CloseBar title={editing ? "Edit post" : "New post"} onClose={() => router.back()}>
        <Button size="sm" loading={pending} disabled={pending || !!problem} onPress={() => void submit()}>
          {editing ? (pending ? "Saving…" : "Save") : pending ? "Posting…" : "Post"}
        </Button>
      </CloseBar>
      <EditorLayout
        toolbar={
          <View className="flex-row items-center">
            <View className="flex-1">
              {/* Formatting is for the body: off while the title has focus. */}
              <EditorToolbar editor={editor} disabled={titleFocused || pending} leading={mediaTools} />
            </View>
            <Text
              accessibilityLabel={`${editor.read.length} of ${POST_LIMITS.bodyMax} characters`}
              className={cx("shrink-0 px-3 font-body text-xs", overLimit ? "text-danger" : "text-fg-subtle")}
            >
              {editor.read.length.toLocaleString()} / {POST_LIMITS.bodyMax.toLocaleString()}
            </Text>
          </View>
        }
      >
        {/* A post stays in its community: shown, not changeable, while editing. */}
        <CommunityPicker
          communities={communities}
          selected={community}
          onSelect={(next) => {
            if (next.id !== community?.id) setFlairId(null);
            if (!community) setError(null); // "Pick a community…"
            setCommunity(next);
          }}
          disabled={pending || !!editing}
        />
        {flairChoice && (
          <FlairPicker
            flairs={flairChoice.flairs}
            // Like the web: an edit can drop the flair unless one is required and the post had one.
            required={flairChoice.required && (!editing || !!editing.flair)}
            current={editing?.flair}
            value={flairId}
            onChange={setFlairId}
            disabled={pending}
          />
        )}
        {saved && <InlineAlert announce>{saved.notice}</InlineAlert>}
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <TitleInput
          value={title}
          onChange={setTitle}
          editable={!pending}
          onFocus={() => setTitleFocused(true)}
          onBlur={() => setTitleFocused(false)}
          onSubmit={() => editor.focusBody()}
          autoFocus={!editing}
        />
        <View pointerEvents={pending ? "none" : "auto"} className={cx(pending && "opacity-60")}>
          <RichTextEditor editor={editor} />
        </View>
        {editor.read.error && <InlineAlert tone="danger">{editor.read.error}</InlineAlert>}
        {editor.read.simplified && <InlineAlert announce>{SIMPLIFIED_NOTICE}</InlineAlert>}
        {uploadNotices.map(({ kind, text }) => (
          <InlineAlert key={kind}>{text}</InlineAlert>
        ))}
        {media && (
          <MediaDraftView
            media={media}
            onChange={changeMedia}
            onUpdatePhotos={(update) => setMedia((prev) => (prev?.kind === "photos" ? { kind: "photos", photos: update(prev.photos) } : prev))}
            onAddPhotos={(source) => void addPhotos(source)}
            onRetryPhoto={retryPhoto}
            disabled={pending}
          />
        )}
      </EditorLayout>
      <Sheet open={photoSourceOpen} onClose={() => setPhotoSourceOpen(false)} onClosed={photoSource.onClosed} title="Add photos">
        <Button block variant="soft" icon={ImagePlus} onPress={photoSource.choose(() => void addPhotos("library"))}>
          Choose from library
        </Button>
        <Button block variant="outline" icon={Camera} onPress={photoSource.choose(() => void addPhotos("camera"))}>
          Take a photo
        </Button>
      </Sheet>
    </SafeAreaView>
  );
}

/**
 * The title, like the web's: wraps like the published title but stays one
 * line (Return moves to the body, pasted line breaks become spaces).
 */
function TitleInput({
  value,
  onChange,
  editable,
  onFocus,
  onBlur,
  onSubmit,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onSubmit: () => void;
  autoFocus: boolean;
}) {
  const { colors } = useTheme();
  return (
    <TextInput
      accessibilityLabel="Post title"
      placeholder="Give it a title"
      placeholderTextColor={colors["fg-subtle"]}
      selectionColor={colors.tint}
      value={value}
      onChangeText={(v) => onChange(v.replace(/\s*[\r\n]+\s*/g, " "))}
      maxLength={POST_LIMITS.titleMax}
      multiline
      submitBehavior="submit"
      returnKeyType="next"
      onSubmitEditing={onSubmit}
      autoFocus={autoFocus}
      editable={editable}
      onFocus={onFocus}
      onBlur={onBlur}
      className={cx("p-0 font-display text-2xl leading-8 text-fg", !editable && "opacity-60")}
    />
  );
}
