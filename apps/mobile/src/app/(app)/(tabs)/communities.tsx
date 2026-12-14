import { Compass } from "lucide-react-native";
import { TabScreen } from "@/components/layout/tab-screen";
import { EmptyState } from "@/components/ui";

/** The communities list: a placeholder until the app's communities screens land. */
export default function Communities() {
  return (
    <TabScreen>
      <EmptyState
        icon={Compass}
        title="Communities are on their way"
        description="Browsing and joining communities is coming to the app soon."
      />
    </TabScreen>
  );
}
