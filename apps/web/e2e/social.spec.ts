import { expect, test, type Page } from "@playwright/test";

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? "http://localhost:4000";

function randomMockEmail(): string {
  return `e2e-${Date.now()}-${Math.floor(Math.random() * 100_000)}@example.com`;
}

async function loginAsUser(page: Page, email: string): Promise<string> {
  await page.goto("/login");

  const params = new URLSearchParams({
    tosAccepted: "true",
    mockEmail: email,
  });
  await page.goto(`${API_BASE_URL}/auth/google/start?${params.toString()}`);
  await page.waitForURL((url) => url.origin !== API_BASE_URL, { timeout: 15_000 });

  const me = await page.request.get(`${API_BASE_URL}/auth/me`);
  const meBody = (await me.json()) as { data: { user: { id: string } } };
  return meBody.data.user.id;
}

test.describe("connections and direct messages", () => {
  test("shows a signed-in-only prompt for a guest", async ({ page }) => {
    await page.goto("/connections");
    await expect(page.getByText("Sign in to see your connections.")).toBeVisible();
  });

  test("lists a connection and exchanges a DM once a friend request is accepted", async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    const userAId = await loginAsUser(pageA, randomMockEmail());
    const userBId = await loginAsUser(pageB, randomMockEmail());

    const requestResponse = await pageA.request.post(`${API_BASE_URL}/social/follow/${userBId}`);
    expect(requestResponse.ok()).toBe(true);

    const acceptResponse = await pageB.request.post(
      `${API_BASE_URL}/social/follow/${userAId}/accept`,
    );
    expect(acceptResponse.ok()).toBe(true);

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
