import { UserX } from "lucide-react";
import { NotFoundView } from "@/components/not-found-view";

export default function UserNotFound() {
  return (
    <NotFoundView
      icon={<UserX />}
      title="This user doesn't exist"
      description="The account may have been deleted, or the username is spelled differently."
      searchType="users"
      searchLabel="Search people"
    />
  );
}
