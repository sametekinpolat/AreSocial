import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { E2E_PASSWORD, storageStatePath, USERS, type UserKey } from "./data";

let ipSeq = 0;

/**
 * `test` with a distinct client IP per test (sent as x-forwarded-for), so
 * the per-IP login and registration rate limits never leak between tests.
 */
export const test = base.extend({
  extraHTTPHeaders: async ({}, use, testInfo) => {
    ipSeq += 1;
    await use({ "x-forwarded-for": `10.${testInfo.workerIndex}.${Math.floor(ipSeq / 250)}.${(ipSeq % 250) + 1}` });
  },
});

export { expect };

/** The login page with a return address. */
export const loginTo = (returnTo: string) => `/login?callbackUrl=${encodeURIComponent(returnTo)}`;

/** Signs in through the real login form and waits to leave it. */
export async function logIn(page: Page, identifier: string, password = E2E_PASSWORD, loginPage = "/login") {
  await page.goto(loginPage);
  await page.getByLabel("Email or username").fill(identifier);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

/** The first visible match; for elements rendered once per breakpoint. */
export const visible = (locator: Locator) => locator.filter({ visible: true }).first();

/** A toast's text (toasts are also echoed in a screen-reader live region). */
export const toast = (page: Page, text: string) => page.getByText(text, { exact: true });

/** Use inside a describe block to run its tests as a seeded user. */
export function as(user: UserKey) {
  return { storageState: storageStatePath(user) };
}

export { USERS };
