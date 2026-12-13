import { expect, test, type Browser, type Page } from "@playwright/test";

const START_BUTTON_NAME = "Start chatting";
const CALL_CONTROLS_NAME = "Call controls";
const MATCH_TIMEOUT_MS = 30_000;

async function startChatting(page: Page): Promise<void> {
  await page.goto("/chat");
  await page.getByRole("button", { name: START_BUTTON_NAME }).click();
}

async function waitForConnectedCall(page: Page): Promise<void> {
  await expect(page.getByRole("group", { name: CALL_CONTROLS_NAME })).toBeVisible({
    timeout: MATCH_TIMEOUT_MS,
  });
}

async function waitForRemoteFrames(page: Page): Promise<void> {
  const remoteVideo = page.locator("video").first();
  await expect(remoteVideo).toBeVisible({ timeout: MATCH_TIMEOUT_MS });
  await expect
    .poll(() => remoteVideo.evaluate((element: HTMLVideoElement) => element.videoWidth), {
      timeout: MATCH_TIMEOUT_MS,
    })
    .toBeGreaterThan(0);
}

async function newContextWithMediaPermissions(
  browser: Browser,
  baseURL: string | undefined,
): ReturnType<Browser["newContext"]> {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL");
  const context = await browser.newContext();
  await context.grantPermissions(["camera", "microphone"], { origin: baseURL });
  return context;
}

test.describe("random video chat matching", () => {
  test("two fake-media sessions match and exchange real video frames", async ({
    browser,
    baseURL,
  }) => {
    const contextA = await newContextWithMediaPermissions(browser, baseURL);
    const contextB = await newContextWithMediaPermissions(browser, baseURL);

    try {
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      await startChatting(pageA);
      await startChatting(pageB);

      await Promise.all([waitForConnectedCall(pageA), waitForConnectedCall(pageB)]);
      await Promise.all([waitForRemoteFrames(pageA), waitForRemoteFrames(pageB)]);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
