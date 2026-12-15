import { RoutedSettingsShell } from "@/components/settings/settings-shell";
import { buildLabel } from "@/lib/build-info";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <RoutedSettingsShell footer={`AreSocial ${buildLabel()}`}>{children}</RoutedSettingsShell>;
}
