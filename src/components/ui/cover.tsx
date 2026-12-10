import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Decorative banner in the current tint (community or user colour).
 * Shows `src` as a photo when given.
 */
function Cover({ src, className }: { src?: string | null; className?: string }) {
  return (
    <div className={cn("relative h-32 overflow-hidden bg-tint sm:h-44", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <div className="absolute inset-0 bg-[linear-gradient(135deg,color-mix(in_oklab,white_32%,transparent),transparent_50%,color-mix(in_oklab,black_28%,transparent))]" />
          <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle,white_1.5px,transparent_1.7px)] [background-size:18px_18px]" />
          <span aria-hidden className="absolute -right-10 -top-14 size-48 rounded-full bg-white/15" />
          <span aria-hidden className="absolute -bottom-16 left-1/3 size-40 rounded-full bg-black/10" />
          <span aria-hidden className="absolute bottom-6 right-[18%] size-9 rounded-full bg-brand-zest shadow-float ring-4 ring-black/10" />
          <span aria-hidden className="absolute right-[30%] top-6 size-4 rounded-full bg-white/70" />
        </>
      )}
    </div>
  )
}

export { Cover }
