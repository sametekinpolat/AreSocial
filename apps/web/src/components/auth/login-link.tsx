"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { loginHref } from "@/lib/auth-redirect";

/** Link to the login page that comes back to the page it's on, with its query, such as a linked comment (#419). */
export function LoginLink(props: Omit<ComponentProps<typeof Link>, "href" | "onNavigate">) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <Link
      {...props}
      href={loginHref(pathname)}
      // The query is read on the way out: reading it while rendering would keep pages from being prerendered.
      onNavigate={(e) => {
        if (!window.location.search) return;
        e.preventDefault();
        router.push(loginHref(pathname + window.location.search));
      }}
    />
  );
}
