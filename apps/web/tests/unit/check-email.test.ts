import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/actions/auth", () => ({ resendVerificationEmailAction: vi.fn() }));
vi.mock("@/hooks/use-finish-sign-in", () => ({ useFinishSignIn: () => vi.fn() }));
vi.mock("@/hooks/use-verification-status", () => ({ useVerificationStatus: () => ({ status: "pending" }) }));

const { default: VerifyEmailPage } = await import("@/app/(auth)/verify-email/page");

/** The page after signing up, as markup. `sent=0` is what the form adds when the email failed (#404). */
const page = async (params: { sent?: string }) =>
  renderToStaticMarkup(await VerifyEmailPage({ searchParams: Promise.resolve({ email: "ada@arel.edu.tr", signup: "1", ...params }) }));

describe("check your email", () => {
  it("says the link was sent", async () => {
    const html = await page({});
    expect(html).toContain("Check your email");
    expect(html).toContain("We sent a confirmation link to ");
    expect(html).toContain("Check spam");
  });

  it("says when it couldn't be sent, without blaming the spam folder", async () => {
    const html = await page({ sent: "0" });
    expect(html).toContain("Your account is ready");
    expect(html).toContain("We couldn&#x27;t send the confirmation link to ");
    expect(html).not.toMatch(/spam/i);
    expect(html).toContain("Resend email");
  });
});
