import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/actions/auth", () => ({ resendVerificationEmailAction: vi.fn() }));
vi.mock("@/hooks/use-finish-sign-in", () => ({ useFinishSignIn: () => vi.fn() }));
vi.mock("@/hooks/use-verification-status", () => ({ useVerificationStatus: () => ({ status: "pending" }) }));
let email: string | null | undefined;
vi.mock("@/hooks/use-pending-email", () => ({ usePendingEmail: () => email }));

const { default: VerifyEmailPage } = await import("@/app/(auth)/verify-email/page");

/** The page after signing up, as markup. `sent=0` is what the form adds when the email failed (#404). */
const page = async (params: { sent?: string }) =>
  renderToStaticMarkup(await VerifyEmailPage({ searchParams: Promise.resolve({ signup: "1", ...params }) }));

describe("check your email", () => {
  beforeEach(() => {
    email = "ada@arel.edu.tr";
  });

  it("says the link was sent", async () => {
    const html = await page({});
    expect(html).toContain("Check your email");
    expect(html).toContain("We sent a confirmation link to ");
    expect(html).toContain("ada@arel.edu.tr");
    expect(html).toContain("Check spam");
  });

  it("says when it couldn't be sent, without blaming the spam folder", async () => {
    const html = await page({ sent: "0" });
    expect(html).toContain("Your account is ready");
    expect(html).toContain("We couldn&#x27;t send the confirmation link to ");
    expect(html).not.toMatch(/spam/i);
    expect(html).toContain("Resend email");
  });

  it.each([{}, { sent: "0" }])("says to log in for a new link when the address isn't known (#487): %o", async (params) => {
    email = null;
    const html = await page(params);
    expect(html).toContain("Log in to get a new link.");
    expect(html).toContain("Back to log in");
    expect(html).not.toContain("Resend email");
  });

  it("doesn't say so before the browser has looked", async () => {
    email = undefined;
    const html = await page({});
    expect(html).toContain("your email address");
    expect(html).not.toContain("Log in to get a new link");
  });
});
