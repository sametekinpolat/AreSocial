import { UsersRound } from "lucide-react";
import { NotFoundView } from "@/components/not-found-view";

export default function CommunityNotFound() {
  return (
    <NotFoundView
      icon={<UsersRound />}
      title="This community doesn't exist or was removed"
      description="Check the name, or search for a community to join."
      searchType="communities"
      searchLabel="Search communities"
    />
  );
}
