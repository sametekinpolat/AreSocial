import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { SideSheet } from "@/components/ui";
import { useComposerAfterSignIn } from "./nav-items";
import { SidebarContent } from "./sidebar";

const ShellContext = createContext<{ openSidebar: () => void } | null>(null);

/** Opens the sidebar from anywhere in the app (the top bar's ☰). */
export function useAppShell() {
  const shell = useContext(ShellContext);
  if (!shell) throw new Error("useAppShell must be used inside <AppShell>");
  return shell;
}

/**
 * The app's frame, like the web's AppShell: holds the sidebar, which slides
 * in from the left as on the web's mobile layout. The bottom bar is the
 * `(tabs)` navigator's tab bar.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useComposerAfterSignIn();
  const value = useMemo(() => ({ openSidebar: () => setOpen(true) }), []);
  return (
    <ShellContext.Provider value={value}>
      {children}
      <SideSheet open={open} onClose={() => setOpen(false)} label="Menu">
        <SidebarContent onNavigate={() => setOpen(false)} />
      </SideSheet>
    </ShellContext.Provider>
  );
}
