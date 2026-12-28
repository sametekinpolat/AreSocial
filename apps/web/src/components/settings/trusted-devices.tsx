"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Monitor, Smartphone } from "lucide-react";
import type { TrustedDeviceItem } from "@aresocial/shared/api";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { IconBadge } from "@/components/ui/icon-badge";
import { RelativeTime } from "@/components/ui/relative-time";
import { toast } from "@/components/ui/toast";
import { useConfirm } from "@/hooks/use-confirm";
import { useSend } from "@/hooks/use-send";
import { forgetAllTrustedDevicesAction, forgetTrustedDeviceAction, type TwoFactorResult } from "@/actions/two-factor";
import { callAction } from "@/lib/call-action";

/** Remembered devices (#349), in the Devices card under the sessions. Nothing when there are none. */
export function TrustedDevices({ devices }: { devices: TrustedDeviceItem[] }) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const [busy, setBusy] = useState<string | null>(null);
  const { isArmed, confirm } = useConfirm();
  if (devices.length === 0) return null;

  function run(key: string, action: () => Promise<TwoFactorResult>) {
    if (!confirm(key)) return;
    setBusy(key);
    send(async () => {
      const result = await callAction(action);
      toast.fromResult(result);
      setBusy(null);
      if (!("requestFailed" in result)) router.refresh();
    });
  }

  return (
    <section aria-labelledby="remembered-devices" className="mt-4 border-t border-line pt-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 id="remembered-devices" className="text-sm font-semibold">
            Remembered devices
          </h3>
          <p className="text-xs text-fg-muted">They sign in with the password alone, without a two-factor code.</p>
        </div>
        {devices.length > 1 && (
          <Button
            variant={isArmed("all") ? "danger" : "ghost"}
            size="sm"
            onClick={() => run("all", forgetAllTrustedDevicesAction)}
            disabled={isPending}
          >
            {busy === "all" && <Loader2 className="animate-spin" />}
            {isArmed("all") ? "Tap again to forget all" : "Forget all"}
          </Button>
        )}
      </div>
      <ul className="divide-y divide-line">
        {devices.map((device) => {
          const armed = isArmed(device.id);
          return (
            <li key={device.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <IconBadge tone="neutral" size="sm" className="[&_svg]:size-4">
                {device.kind === "web" ? <Monitor /> : <Smartphone />}
              </IconBadge>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{device.label}</span>
                  {device.current && <Chip>This device</Chip>}
                </p>
                <p className="text-xs text-fg-muted">
                  remembered <RelativeTime date={device.createdAt} suffix /> · last used{" "}
                  <RelativeTime date={device.lastUsedAt} suffix />
                </p>
              </div>
              <Button
                variant={armed ? "danger" : "ghost"}
                size="sm"
                onClick={() => run(device.id, () => forgetTrustedDeviceAction(device.id))}
                disabled={isPending}
                aria-label={armed ? `Tap again to forget ${device.label}` : `Forget ${device.label}`}
              >
                {busy === device.id && <Loader2 className="animate-spin" />}
                {armed ? "Tap again" : "Forget"}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
