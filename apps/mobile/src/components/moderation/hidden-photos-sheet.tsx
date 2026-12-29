import { ScrollView } from "react-native";
import { Image } from "expo-image";
import { Button, InlineAlert, Sheet, Skeleton, Text } from "@/components/ui";
import { useHiddenPhotos } from "@/hooks/use-moderation";
import { errorMessage } from "@/lib/errors";
import { mediaUrl } from "@/lib/media";

/** The photos of a post that isn't public any more, for moderators. */
export function HiddenPhotosSheet({ name, postId, onClose }: { name: string; postId: string | null; onClose: () => void }) {
  const photos = useHiddenPhotos(name, postId ?? "", postId !== null);
  return (
    <Sheet open={postId !== null} onClose={onClose} title="Removed photos">
      <Text variant="small">{"Only moderators can see these. They aren't shown to anyone else."}</Text>
      {photos.data ? (
        <ScrollView horizontal contentContainerClassName="gap-2">
          {photos.data.items.map((p) => (
            <Image
              key={p.id}
              source={{ uri: mediaUrl(p.url) }}
              accessibilityLabel={p.alt ?? "Removed photo"}
              cachePolicy="none"
              contentFit="cover"
              style={{ width: 220, height: 220 * Math.min(1.5, p.height / Math.max(1, p.width)), borderRadius: 14 }}
            />
          ))}
          {photos.data.items.length === 0 && <Text variant="muted">No photos you can view.</Text>}
        </ScrollView>
      ) : photos.isError ? (
        <InlineAlert tone="danger">{errorMessage(photos.error)}</InlineAlert>
      ) : (
        <Skeleton className="h-52 w-full rounded-card" />
      )}
      {photos.data && photos.data.withheld > 0 && (
        <Text variant="small">{photos.data.withheld} more kept as evidence; only the AreSocial team can view them.</Text>
      )}
      <Button block variant="ghost" onPress={onClose}>
        Close
      </Button>
    </Sheet>
  );
}
