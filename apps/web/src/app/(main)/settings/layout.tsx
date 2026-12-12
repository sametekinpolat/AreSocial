import { RoutedSettingsShell } from "@/components/settings/settings-shell";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <RoutedSettingsShell>{children}</RoutedSettingsShell>;
}
