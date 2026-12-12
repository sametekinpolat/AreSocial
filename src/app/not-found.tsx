import { Compass } from "lucide-react";
import { NotFoundView } from "@/components/not-found-view";

/**
 * Fallback for notFound() outside the app shell (the auth pages). Unknown
 * URLs are caught by (main)/[...missing] and get the shell (#143).
 */
export default function RootNotFound() {
  return (
    <main className="flex min-h-dvh items-center">
      <NotFoundView
        icon={<Compass />}
        title="This page doesn't exist"
        description="The link may be broken, or the page was moved or removed."
      />
    </main>
  );
}
