import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, Stack } from "expo-router";
import { Ban, Ellipsis, Flag, User } from "lucide-react-native";
import type { MessagePerson } from "@aresocial/shared/api";
import { openReport } from "@/components/safety/safety-menu-items";
import { MenuItem, Sheet } from "@/components/ui";
import { useBlockActions } from "@/hooks/use-blocks";
import { useTheme } from "@/theme/theme-provider";
import { PersonLine, personName } from "./message-parts";

/**
 * The stack header of a conversation (#341): the other person, opening
 * their profile, and ⋯ with View profile, Block and Report user. A deleted
 * account has neither the link nor the menu.
 */
export function ConversationHeader({ other }: { other: MessagePerson }) {
  const { colors } = useTheme();
  const { confirmBlock, isPending } = useBlockActions();
  const [open, setOpen] = useState(false);
  const name = personName(other);
  const profile = other.username && !other.deleted ? (`/u/${other.username}` as const) : null;
  const fromMenu = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: name,
          headerTitle: () =>
            profile ? (
              <Pressable accessibilityRole="link" accessibilityLabel={`${name}, view profile`} onPress={() => router.push(profile)} hitSlop={6}>
                <PersonLine person={other} size="sm" />
              </Pressable>
            ) : (
              <PersonLine person={other} size="sm" />
            ),
          headerRight: other.deleted
            ? undefined
            : () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Conversation options"
                  disabled={isPending}
                  onPress={() => setOpen(true)}
                  hitSlop={6}
                  className="size-9 items-center justify-center rounded-full active:bg-surface-2"
                >
                  <Ellipsis size={20} color={colors.fg} />
                </Pressable>
              ),
        }}
      />
      {!other.deleted && (
        <Sheet open={open} onClose={() => setOpen(false)} title={name}>
          <View className="gap-1">
            {profile && <MenuItem icon={User} label="View profile" onPress={fromMenu(() => router.push(profile))} />}
            <MenuItem icon={Ban} label={`Block ${name}`} danger onPress={fromMenu(() => confirmBlock(other.id, name))} />
            <MenuItem icon={Flag} label="Report user" danger onPress={fromMenu(() => openReport("user", other.id, name))} />
          </View>
        </Sheet>
      )}
    </>
  );
}
