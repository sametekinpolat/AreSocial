import { useEffect, useState, type ReactNode } from "react";
import { Alert, Pressable, TextInput, View } from "react-native";
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, Clapperboard, Globe, ImagePlus, Users, X } from "lucide-react-native";
import type { JoinedCommunity } from "@aresocial/shared/api";
import { draftPayload, draftProblem, isDraftEmpty, type MediaDraft, type PostDraft, type UploadState } from "@aresocial/shared/composer";
import { POST_LIMITS } from "@aresocial/shared/validations/post";
import {
  MEDIA_LIMITS,
  PHOTO_UPLOADS_ENABLED,
  VIDEO_UPLOADS_ENABLED,
  checkMediaFile,
  formatMb,
  type MediaKind,
} from "@aresocial/shared/validations/media";
import { CommunityPicker } from "@/components/composer/community-picker";
import { MediaDraftView } from "@/components/composer/media-draft";
import { EditorLayout } from "@/components/editor/editor-layout";
import { EditorToolbar, ToolButton } from "@/components/editor/editor-toolbar";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { useRichTextEditor } from "@/components/editor/use-rich-text-editor";
import { Button, EmptyState, InlineAlert, Sheet, Skeleton, Text, useToast } from "@/components/ui";
import { useSubmitPost, useJoinedCommunities, usePhotoUploads } from "@/hooks/use-composer";
import { cx } from "@/lib/cx";
import { errorMessage } from "@/lib/errors";
import { pickPhotos, type PickedFile } from "@/lib/uploads";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

type Media = MediaDraft<PickedFile>;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * The full-screen composer (#180), laid out like the web's mobile "sheet"
 * composer: Close · New post · Post on top, then the community, the title,
 * the body and the post's media, with the toolbar riding on the keyboard.
 * `?community=name` preselects a community (from its page). Drafts aren't
 * kept, like the web; leaving with something written asks first.
 */
export default function ComposeScreen() {
  const { status } = useSession();
  const params = useLocalSearchParams<{ community?: string }>();
  const communities = useJoinedCommunities();

  // Guests can't post: the sign-in screen instead.
  useEffect(() => {
    if (status !== "signed-in") router.replace("/login");
  }, [status]);
  if (status !== "signed-in") return null;

  if (communities.isPending) {
    return (
      <SafeAreaView edges={["top"]} className="flex-1 gap-3 bg-canvas p-4" accessibilityLabel="Loading the composer">
        <Skeleton className="h-12 w-full rounded-chip" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </SafeAreaView>
    );
  }
  if (communities.isError || !communities.data?.length) {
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

  const preselected = communities.data.find((c) => c.name === params.community) ?? null;
  return <Composer communities={communities.data} preselected={preselected} />;
}

function CloseBar({ onClose, children }: { onClose: () => void; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View className="h-14 flex-row items-center justify-between border-b border-line px-2">
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={6} className="size-11 items-center justify-center">
        <X size={24} color={colors.fg} />
      </Pressable>
      <Text accessibilityRole="header" className="font-display text-lg text-fg">
        New post
      </Text>
      <View className="min-w-11 items-end pr-1">{children}</View>
    </View>
  );
}

function Composer({ communities, preselected }: { communities: JoinedCommunity[]; preselected: JoinedCommunity | null }) {
  const toast = useToast();
  const navigation = useNavigation();
  const editor = useRichTextEditor(null);
  const create = useSubmitPost();
  const [community, setCommunity] = useState<JoinedCommunity | null>(preselected);
  const [title, setTitle] = useState("");
  const [titleFocused, setTitleFocused] = useState(true);
  const [media, setMedia] = useState<Media | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoSourceOpen, setPhotoSourceOpen] = useState(false);
  /** Set when leaving for good (posted, or discard confirmed): then nothing asks. */
  const [exit, setExit] = useState<{ action?: Parameters<typeof navigation.dispatch>[0] } | null>(null);

  const pending = create.isPending;
  const draft: PostDraft<PickedFile> = { title, content: editor.read.content, bodyLength: editor.read.length, media };
  const problem = editor.read.error ?? draftProblem(draft);
  const empty = isDraftEmpty(draft);

  /* ── Leaving ─────────────────────────────────────────────────────── */

  // Back button, swipe and Close all ask before throwing a draft away.
  usePreventRemove(!empty && !exit, ({ data }) => {
    Alert.alert("Discard this post?", "What you wrote won't be saved.", [
      { text: "Keep editing", style: "cancel" },
      {
        text: "Discard",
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

  const uploads = usePhotoUploads((localId: string, upload: UploadState) =>
    setMedia((prev) => (prev?.kind === "photos" ? { kind: "photos", photos: prev.photos.map((p) => (p.id === localId ? { ...p, upload } : p)) } : prev))
  );

  function mediaDisabled(kind: MediaKind) {
    if (pending) return true;
    if (media && media.kind !== kind) return true; // one media kind per post
    if (kind === "photos") return !PHOTO_UPLOADS_ENABLED;
    if (kind === "video") return !VIDEO_UPLOADS_ENABLED;
    return false;
  }

  /** Replaces the media, stopping uploads of photos that are gone. */
  function changeMedia(next: Media | null) {
    const kept = new Set(next?.kind === "photos" ? next.photos.map((p) => p.id) : []);
    if (media?.kind === "photos") for (const p of media.photos) if (!kept.has(p.id)) uploads.cancel(p.id);
    setMedia(next);
  }

  async function addPhotos(source: "library" | "camera") {
    setPhotoSourceOpen(false);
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
    const why = draftProblem(latest);
    if (why) return setError(why);
    setError(null);
    create.mutate(
      { ...draftPayload(latest), communityId: community.id },
      {
        onSuccess: () => {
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
        badge={PHOTO_UPLOADS_ENABLED ? undefined : "Soon"}
        onPress={() => setPhotoSourceOpen(true)}
      />
      <ToolButton
        label="Video"
        icon={Clapperboard}
        active={media?.kind === "video"}
        disabled={mediaDisabled("video")}
        badge={VIDEO_UPLOADS_ENABLED ? undefined : "Soon"}
        onPress={() => {}}
      />
    </>
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <CloseBar onClose={() => router.back()}>
        <Button size="sm" loading={pending} disabled={pending || !!problem} onPress={() => void submit()}>
          {pending ? "Posting…" : "Post"}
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
        <CommunityPicker communities={communities} selected={community} onSelect={setCommunity} disabled={pending} />
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <TitleInput
          value={title}
          onChange={setTitle}
          editable={!pending}
          onFocus={() => setTitleFocused(true)}
          onBlur={() => setTitleFocused(false)}
          onSubmit={() => editor.focusBody()}
        />
        <View pointerEvents={pending ? "none" : "auto"} className={cx(pending && "opacity-60")}>
          <RichTextEditor editor={editor} />
        </View>
        {editor.read.error && <InlineAlert tone="danger">{editor.read.error}</InlineAlert>}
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
      <Sheet open={photoSourceOpen} onClose={() => setPhotoSourceOpen(false)} title="Add photos">
        <Button block variant="soft" icon={ImagePlus} onPress={() => void addPhotos("library")}>
          Choose from library
        </Button>
        <Button block variant="outline" icon={Camera} onPress={() => void addPhotos("camera")}>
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
}: {
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onSubmit: () => void;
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
      autoFocus
      editable={editable}
      onFocus={onFocus}
      onBlur={onBlur}
      className={cx("p-0 font-display text-2xl leading-8 text-fg", !editable && "opacity-60")}
    />
  );
}
