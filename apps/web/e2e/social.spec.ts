import { expect, test, type Page } from "@playwright/test";

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? "http://localhost:4000";
const LOGIN_TIMEOUT_MS = 20_000;

function randomNepalPhone(): string {
  const suffix = Math.floor(10_000_000 + Math.random() * 89_999_999);
  return `98${suffix}`;
}

async function fetchDebugOtpCode(phone: string): Promise<string> {
  const response = await fetch(
    `${API_BASE_URL}/auth/otp/debug-code?phone=${encodeURIComponent(phone)}`,
  );
  const body = (await response.json()) as { data: { code: string | null } };
  if (!body.data.code) throw new Error(`no debug OTP code for ${phone}`);
  return body.data.code;
}

async function loginAsUser(page: Page, phone: string): Promise<string> {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();

  await expect(page.getByLabel("Verification code")).toBeVisible({ timeout: LOGIN_TIMEOUT_MS });
  const code = await fetchDebugOtpCode(phone);
  await page.getByLabel("Verification code").fill(code);
  await page.getByRole("checkbox", { name: "I accept the Terms of Service" }).check();
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();
  await page.getByRole("button", { name: "Verify" }).click();

  await expect(page.getByRole("button", { name: "Verify" })).toBeHidden({
    timeout: LOGIN_TIMEOUT_MS,
  });

  const me = await page.request.get(`${API_BASE_URL}/auth/me`);
  const meBody = (await me.json()) as { data: { user: { id: string } } };
  return meBody.data.user.id;
}

test.describe("connections and direct messages", () => {
  test("shows a signed-in-only prompt for a guest", async ({ page }) => {
    await page.goto("/connections");
    await expect(page.getByText("Sign in to see your connections.")).toBeVisible();
  });

  test("lists a connection and exchanges a DM once a follow relationship exists", async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    const userAId = await loginAsUser(pageA, randomNepalPhone());
    const userBId = await loginAsUser(pageB, randomNepalPhone());

    const followResponse = await pageA.request.post(`${API_BASE_URL}/social/follow/${userBId}`);
    expect(followResponse.ok()).toBe(true);

    await pageA.goto("/connections");
    await expect(pageA.getByRole("link", { name: "Message" })).toBeVisible();

    await pageA.getByRole("link", { name: "Message" }).click();
    await pageA.waitForURL(new RegExp(`/connections/${userBId}$`), { timeout: 15_000 });

    await pageA.getByPlaceholder(/Type a message/).fill("hello from A");
    await pageA.getByRole("button", { name: "Send" }).click();
    await expect(pageA.getByText("hello from A")).toBeVisible();

    await pageB.goto(`/connections/${userAId}`);
    await expect(pageB.getByText("hello from A")).toBeVisible();

    await pageB.getByPlaceholder(/Type a message/).fill("hello back from B");
    await pageB.getByRole("button", { name: "Send" }).click();
    await expect(pageB.getByText("hello back from B")).toBeVisible();

    await pageA.reload();
    await expect(pageA.getByText("hello back from B")).toBeVisible();

    await contextA.close();
    await contextB.close();
  });
});
