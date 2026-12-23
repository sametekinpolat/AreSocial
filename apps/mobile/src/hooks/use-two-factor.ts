import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TwoFactorProofInput } from "@aresocial/shared/client";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { api } from "@/lib/api";
import { trustedDeviceStore } from "@/lib/trusted-device";
import { useSession } from "@/providers/session";

/** Two-factor authentication in Settings, and the prompts to turn it on (#350). */

export const twoFactorKeys = {
  status: ["me", "two-factor"] as const,
  trustedDevices: ["me", "trusted-devices"] as const,
};

export function useTwoFactorStatus() {
  const { status } = useSession();
  return useQuery({
    queryKey: twoFactorKeys.status,
    queryFn: () => api.me.twoFactor.get(),
    enabled: status === "signed-in",
    // The home screen asks too, and it rarely changes; every change here refetches it.
    staleTime: 10 * 60_000,
  });
}

/** Starting a method: the app's key and link, or a first emailed code. */
export type MethodSetup = { totp?: { secret: string; uri: string }; notice: string };

export function useTwoFactorActions() {
  const queryClient = useQueryClient();
  // Global moderators gain or lose their tools with it, so everything is read again.
  const refetchAll = () => queryClient.invalidateQueries();
  /** Turning 2FA on or off forgets every remembered device, this phone included. */
  const forgetThisPhone = () => trustedDeviceStore.clear();

  return {
    start: useMutation({
      mutationFn: async ({ method, password }: { method: TwoFactorMethodName; password: string }): Promise<MethodSetup> => {
        if (method === "email") return { notice: (await api.me.twoFactor.startEmail(password)).message };
        return { totp: await api.me.twoFactor.startTotp(password), notice: "Add this account to your authenticator app, then enter the 6-digit code it shows." };
      },
    }),
    emailCode: useMutation({ mutationFn: () => api.me.twoFactor.emailCode() }),
    confirm: useMutation({
      mutationFn: async ({ method, code }: { method: TwoFactorMethodName; code: string }) => {
        const result = await api.me.twoFactor.confirm(method, code);
        if (result.recoveryCodes) await forgetThisPhone();
        return result;
      },
      onSuccess: refetchAll,
    }),
    remove: useMutation({
      mutationFn: ({ method, proof }: { method: TwoFactorMethodName; proof: TwoFactorProofInput }) => api.me.twoFactor.remove(method, proof),
      onSuccess: refetchAll,
    }),
    renewCodes: useMutation({ mutationFn: (proof: TwoFactorProofInput) => api.me.twoFactor.renewCodes(proof), onSuccess: refetchAll }),
    turnOff: useMutation({
      mutationFn: async (proof: TwoFactorProofInput) => {
        const result = await api.me.twoFactor.turnOff(proof);
        await forgetThisPhone();
        return result;
      },
      onSuccess: refetchAll,
    }),
    cancelReset: useMutation({
      mutationFn: () => api.me.twoFactor.cancelReset(),
      onSettled: () => queryClient.invalidateQueries({ queryKey: twoFactorKeys.status }),
    }),
  };
}

export function useTrustedDevices() {
  return useQuery({
    queryKey: twoFactorKeys.trustedDevices,
    queryFn: async () => api.me.trustedDevices.list(await trustedDeviceStore.get()),
  });
}

export function useForgetTrustedDevices() {
  const queryClient = useQueryClient();
  const onSettled = () => queryClient.invalidateQueries({ queryKey: twoFactorKeys.trustedDevices });
  return {
    one: useMutation({
      mutationFn: async ({ id, current }: { id: string; current: boolean }) => {
        await api.me.trustedDevices.forget(id);
        if (current) await trustedDeviceStore.clear();
      },
      onSettled,
    }),
    all: useMutation({
      mutationFn: async () => {
        const result = await api.me.trustedDevices.forgetAll();
        await trustedDeviceStore.clear();
        return result;
      },
      onSettled,
    }),
  };
}
