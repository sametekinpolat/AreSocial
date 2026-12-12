import { FileX } from "lucide-react";
import { NotFoundView } from "@/components/not-found-view";

export default function PostNotFound() {
  return (
    <NotFoundView
      icon={<FileX />}
      title="This post doesn't exist or was removed"
      description="It may have been deleted by its author or removed by a moderator."
      searchLabel="Search posts"
    />
  );
}
