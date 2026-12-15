import { Compass } from "lucide-react";
import { NotFoundView } from "@/components/not-found-view";

export default function NotFound() {
  return (
    <NotFoundView
      icon={<Compass />}
      title="This page doesn't exist"
      description="The link may be broken, or the page was moved or removed."
    />
  );
}
