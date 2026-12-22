import { useState } from "react";
import { Share, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Copy, Share2 } from "lucide-react-native";
import { recoveryCodesText } from "@aresocial/shared/two-factor";
import { Button, Checkbox, InlineAlert, Text, useToast } from "@/components/ui";

/** New recovery codes, shown once (#350): Copy, Share, and "I've saved them" before going on. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  return (
    <View className="gap-4">
      <InlineAlert tone="tint">These are shown only now. Each one works once if you lose your other ways to get a code.</InlineAlert>
      <View accessibilityLabel="Recovery codes" className="flex-row flex-wrap gap-y-2 rounded-control bg-surface-2 p-3">
        {codes.map((code) => (
          <Text key={code} selectable className="w-1/2 text-center font-mono text-sm">
            {code}
          </Text>
        ))}
      </View>
      <View className="flex-row gap-2">
        <Button
          size="sm"
          variant="outline"
          icon={Copy}
          onPress={() => void Clipboard.setStringAsync(codes.join("\n")).then(() => toast("Recovery codes copied", "success"))}
        >
          Copy
        </Button>
        <Button size="sm" variant="outline" icon={Share2} onPress={() => void Share.share({ message: recoveryCodesText(codes) }).catch(() => {})}>
          Share
        </Button>
      </View>
      <Checkbox checked={saved} onChange={setSaved} label="I've saved them" />
      <Button block disabled={!saved} onPress={onDone}>
        Done
      </Button>
    </View>
  );
}
