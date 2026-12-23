"use server";

import type { Session } from "next-auth";
import QRCode from "qrcode";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { auth, unstable_update as updateSession } from "@/auth";
import { limitAction } from "@/lib/action-limits";
import type { ServiceResult } from "@/lib/services/result";
import type { CurrentSession } from "@/lib/services/sessions";
import {
  cancelOwnTwoFactorReset,
  cancelTwoFactorResetByLink,
  confirmMethod,
  disableTwoFactor,
  forgetAllTrustedDevices,
  forgetTrustedDevice,
  removeMethod,
  renewRecoveryCodes,
  sendSettingsEmailCode,
  startEmailSetup,
  startTotpSetup,
  type TwoFactorChanged,
} from "@/lib/services/two-factor";

/**
 * Settings → Account → Two-factor authentication (#349). The rules (the
 * password, the codes, the limits) are in lib/services/two-factor.ts. These
 * don't revalidate the page: a change can move this browser to a new session
 * version, so the client refreshes once it has the new cookie.
 */

type Failed = { error: string };
export type TwoFactorProof = { password: string; code: string };
export type TwoFactorResult = Failed | { success: string; recoveryCodes?: string[] };
export type TwoFactorSetupResult = Failed | { success: string; totp?: { secret: string; uri: string; qr: string } };

const SIGNED_OUT: Failed = { error: "Please log in to change your settings." };

async function viewer(): Promise<{ userId: string; current: CurrentSession } | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const sid = session.user.sessionId;
  return { userId: session.user.id, current: sid ? { kind: "web", id: sid } : null };
}

/** Keeps this browser signed in after a change that ended the others, as after a password change. */
async function changed(result: ServiceResult<TwoFactorChanged>): Promise<TwoFactorResult> {
  if (!result.ok) return { error: result.error };
  const { message, recoveryCodes, sessionProof } = result.data;
  if (sessionProof) {
    // If this fails the change is still made; this session signs out too.
    await updateSession({ sessionProof } as unknown as Partial<Session>).catch((error) =>
      console.error("two-factor: session refresh failed", error)
    );
  }
  return { success: message, ...(recoveryCodes ? { recoveryCodes } : {}) };
}

const simple = (result: ServiceResult): TwoFactorResult => (result.ok ? { success: result.message } : { error: result.error });

/** Starts adding a method. The QR code is drawn here, so the secret goes to no other service. */
export async function startTwoFactorMethodAction(method: TwoFactorMethodName, password: string): Promise<TwoFactorSetupResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  if (method === "email") return simple(await startEmailSetup(me.userId, { password }));

  const result = await startTotpSetup(me.userId, { password });
  if (!result.ok) return { error: result.error };
  const svg = await QRCode.toString(result.data.uri, { type: "svg", errorCorrectionLevel: "M", margin: 4 });
  return { success: result.message, totp: { ...result.data, qr: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` } };
}

/** The first code of a new method. The first method turns 2FA on and gives the recovery codes. */
export async function confirmTwoFactorMethodAction(method: TwoFactorMethodName, code: string): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  return changed(await confirmMethod(me.userId, method, { code }, me.current));
}

/** Emails a code: for confirming a change, or again while setting up email codes. */
export async function emailTwoFactorCodeAction(): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  return simple(await sendSettingsEmailCode(me.userId));
}

export async function removeTwoFactorMethodAction(method: TwoFactorMethodName, proof: TwoFactorProof): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  return simple(await removeMethod(me.userId, method, proof, me.current));
}

export async function renewRecoveryCodesAction(proof: TwoFactorProof): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  return changed(await renewRecoveryCodes(me.userId, proof, me.current));
}

export async function disableTwoFactorAction(proof: TwoFactorProof): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  return changed(await disableTwoFactor(me.userId, proof, me.current));
}

/** A moderator's waiting reset (#349), cancelled from Settings. */
export async function cancelOwnTwoFactorResetAction(): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  return simple(await cancelOwnTwoFactorReset(me.userId));
}

/** The same from the emailed link. Works signed out: the token is the proof. */
export async function cancelTwoFactorResetByLinkAction(token: string): Promise<TwoFactorResult> {
  return simple(await cancelTwoFactorResetByLink(token));
}

/** Settings → Devices: forgets one remembered device, or all of them. */
export async function forgetTrustedDeviceAction(id: string): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  const limited = await limitAction("session", me.userId);
  return simple(limited ?? (await forgetTrustedDevice(me.userId, id)));
}

export async function forgetAllTrustedDevicesAction(): Promise<TwoFactorResult> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  const limited = await limitAction("session", me.userId);
  return simple(limited ?? (await forgetAllTrustedDevices(me.userId)));
}
