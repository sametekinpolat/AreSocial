import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Geist_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/theme-provider";
import { SessionProvider } from "@/components/session-provider";
import { UnsentDraftsOwner } from "@/components/unsent-drafts-owner";
import { Toaster } from "@/components/ui/toast";

// Display face: characterful grotesque for headings, logo and numbers.
const display = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display-face",
  display: "swap",
});

// Body face: friendly, highly legible at small mobile sizes. latin-ext
// covers Turkish (ğ ş ı İ).
const body = Figtree({
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
  display: "swap",
});

const code = Geist_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-code",
  display: "swap",
});

export const metadata: Metadata = {
  // Makes relative image URLs in link previews absolute.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3000"),
  title: {
    default: "AreSocial",
    template: "%s · AreSocial",
  },
  description: "AreSocial — communities, conversations and events in one place.",
  applicationName: "AreSocial",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7fc" },
    { media: "(prefers-color-scheme: dark)", color: "#121418" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full antialiased",
        display.variable,
        body.variable,
        code.variable
      )}
      suppressHydrationWarning
    >
      <body className="min-h-full" suppressHydrationWarning>
        <SessionProvider>
          <UnsentDraftsOwner />
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            {children}
            <Toaster />
          </ThemeProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
