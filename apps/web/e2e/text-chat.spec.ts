import { expect, test } from "@playwright/test";

test.describe("random text chat", () => {
  test("two sessions match in text mode and exchange messages", async ({ browser }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();

    try {
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      await pageA.goto("/chat");
      await pageB.goto("/chat");

      await pageA.getByRole("button", { name: "Text chat instead" }).click();
      await pageB.getByRole("button", { name: "Text chat instead" }).click();

      await expect(pageA.getByPlaceholder(/Type a message/)).toBeVisible({ timeout: 30_000 });
      await expect(pageB.getByPlaceholder(/Type a message/)).toBeVisible({ timeout: 30_000 });

      await pageA.getByPlaceholder(/Type a message/).fill("hi from a");
      await pageA.getByRole("button", { name: "Send" }).click();

      await expect(pageB.getByText("hi from a")).toBeVisible();
      await expect(pageA.getByText("hi from a")).toBeVisible();

      await pageB.getByPlaceholder(/Type a message/).fill("hi from b");
      await pageB.getByRole("button", { name: "Send" }).click();

      await expect(pageA.getByText("hi from b")).toBeVisible();
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
