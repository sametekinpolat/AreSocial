import { useState } from "react";
import { ScrollView, View } from "react-native";
import { ArrowRight, Ban, FileText, Flag, Heart, MessageSquare, Palette, ScrollText } from "lucide-react-native";
import { COMMUNITY_SWATCHES } from "@aresocial/shared/design";
import {
  Avatar,
  Button,
  Card,
  Checkbox,
  Chip,
  Field,
  InlineAlert,
  Input,
  SectionCard,
  SegmentedControl,
  Sheet,
  Skeleton,
  Text,
  ToastViewport,
  ToggleChip,
  useSheetFollowUp,
  useToast,
  type ButtonVariant,
  type Tone,
} from "@/components/ui";
import { CommunityTheme, ThemeProvider } from "@/theme/theme-provider";

/** Every kit component in light, dark and a community tint, like the web's /styleguide (dev builds only). */
export default function Styleguide() {
  const [scheme, setScheme] = useState<"light" | "dark">("light");
  return (
    <ThemeProvider scheme={scheme}>
      <ScrollView className="flex-1 bg-canvas" contentContainerClassName="gap-6 p-5 pb-16">
        <SegmentedControl
          label="Colour scheme"
          value={scheme}
          onChange={setScheme}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
        <Kit />
        <Text variant="heading">Community tints</Text>
        {COMMUNITY_SWATCHES.slice(1, 4).map((color) => (
          <CommunityTheme key={color} name="preview" color={color}>
            <Card className="flex-row flex-wrap gap-2">
              <Button size="sm">Join</Button>
              <Button size="sm" variant="soft">
                Joined
              </Button>
              <Chip label="Flair" tone="tint" />
              <Chip label="Selected" tone="tint" selected />
            </Card>
          </CommunityTheme>
        ))}
      </ScrollView>
      {/* This screen is a modal too. */}
      <ToastViewport top={0} />
    </ThemeProvider>
  );
}

const VARIANTS: ButtonVariant[] = ["primary", "accent", "event", "soft", "outline", "ghost", "danger", "link"];
const TONES: Tone[] = ["neutral", "tint", "event", "success", "warning", "danger"];

function Kit() {
  const toast = useToast();
  const [sheet, setSheet] = useState(false);
  const [formSheet, setFormSheet] = useState(false);
  const followUp = useSheetFollowUp(sheet, () => setSheet(false));
  const [segment, setSegment] = useState<"new" | "top">("new");
  const [checked, setChecked] = useState(false);
  const [section, setSection] = useState("reports");
  const [duration, setDuration] = useState<string | null>("1h");
  return (
    <View className="gap-6">
      <View className="gap-1">
        <Text variant="display">Display</Text>
        <Text variant="title">Title</Text>
        <Text variant="heading">Heading</Text>
        <Text>Body text in Figtree.</Text>
        <Text variant="muted">Muted text.</Text>
        <Text variant="link">A link</Text>
        <Text className="text-3xl">Body at another size</Text>
        <Text className="text-xs text-danger">Body in another size and colour</Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {VARIANTS.map((v) => (
          <Button key={v} variant={v} size="sm">
            {v}
          </Button>
        ))}
        <Button size="sm" icon={Heart}>
          With icon
        </Button>
        <Button size="sm" loading>
          Loading
        </Button>
        <Button size="sm" disabled>
          Disabled
        </Button>
      </View>
      <View className="gap-2">
        <Button size="lg" block>
          Large
        </Button>
        <Button size="lg" block icon={ArrowRight}>
          Large with icon
        </Button>
        <Button size="lg" block loading>
          Large loading
        </Button>
      </View>
      <Field label="Field" hint="A hint under the input.">
        <Input placeholder="Placeholder" />
      </Field>
      <Field label="Invalid field" error="Something is wrong.">
        <Input invalid defaultValue="bad value" />
      </Field>
      <Checkbox checked={checked} onChange={setChecked} label="Checkbox" hint="A hint under the label." />
      <Checkbox checked={checked} onChange={setChecked} label="Invalid checkbox" error="Something is wrong." />
      {TONES.map((tone) => (
        <InlineAlert key={tone} tone={tone}>{`${tone} alert`}</InlineAlert>
      ))}
      <View className="flex-row flex-wrap gap-2">
        {TONES.map((tone) => (
          <Chip key={tone} label={tone} tone={tone} />
        ))}
        {TONES.map((tone) => (
          <Chip key={`${tone}-on`} label={tone} tone={tone} selected />
        ))}
      </View>
      <View className="flex-row gap-3">
        <Avatar name="u/lab" size="xs" />
        <Avatar name="u/maya" size="sm" />
        <Avatar name="u/explorer_one" />
        <Avatar name="u/cs_students" size="lg" />
        <Avatar name="u/library" size="xl" />
      </View>
      <SegmentedControl
        label="Sort"
        value={segment}
        onChange={setSegment}
        options={[
          { value: "new", label: "New" },
          { value: "top", label: "Top" },
        ]}
      />
      {/* Too many to fit a phone, so it scrolls. */}
      <SegmentedControl
        label="Sections"
        value={section}
        onChange={setSection}
        options={[
          { value: "reports", label: "Reports · 3", icon: Flag, alert: true },
          { value: "posts", label: "Posts", icon: FileText },
          { value: "comments", label: "Comments", icon: MessageSquare },
          { value: "bans", label: "Bans & mutes", icon: Ban },
          { value: "log", label: "Mod log", icon: ScrollText },
        ]}
      />
      <View className="flex-row flex-wrap gap-2">
        {["1h", "2h", "3h"].map((label) => (
          <ToggleChip key={label} label={label} pressed={duration === label} onPress={() => setDuration(label)} />
        ))}
        <ToggleChip label="Own colour" color="#47A0FF" pressed={duration === "own"} onPress={() => setDuration("own")} />
        <ToggleChip label="Disabled" pressed={false} disabled />
      </View>
      <SectionCard icon={Palette} title="Section card" description="With an icon and a description.">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </SectionCard>
      <Card className="gap-2 p-3">
        <Text>A card with less padding, and placeholders with other corners.</Text>
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="size-10 rounded-chip" />
      </Card>
      <View className="flex-row flex-wrap gap-2">
        <Button variant="outline" onPress={() => setSheet(true)}>
          Open sheet
        </Button>
        <Button variant="outline" onPress={() => setFormSheet(true)}>
          Long form
        </Button>
        <Button variant="soft" onPress={() => toast("Saved.", "success")}>
          Show toast
        </Button>
      </View>
      <Sheet open={sheet} onClose={() => setSheet(false)} onClosed={followUp.onClosed} title="A sheet">
        <Text variant="muted">Sheets slide up from the bottom.</Text>
        <Button block variant="soft" onPress={() => toast("Shown above the sheet.", "success")}>
          Toast over the sheet
        </Button>
        {/* The next one opens once this one is gone (#491). */}
        <Button block variant="outline" onPress={followUp.choose(() => setFormSheet(true))}>
          Open the next sheet
        </Button>
        <Button block onPress={() => setSheet(false)}>
          Done
        </Button>
      </Sheet>
      {/* Taller than the space above the keyboard: every field and the button stay in reach (#365). */}
      <Sheet open={formSheet} onClose={() => setFormSheet(false)} title="A long form">
        {["First", "Second", "Third", "Fourth", "Fifth", "Sixth"].map((name) => (
          <Field key={name} label={`${name} field`}>
            <Input accessibilityLabel={`${name} field`} />
          </Field>
        ))}
        <Button block onPress={() => setFormSheet(false)}>
          Save
        </Button>
      </Sheet>
    </View>
  );
}
