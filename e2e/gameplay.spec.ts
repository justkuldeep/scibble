import { test, expect } from "@playwright/test";
test("create, join, draw, replay, guess", async ({ browser, page }) => {
  const shot = async (name: string) => {
    if (process.env.AUDIT)
      await page.screenshot({ path: ".audit/" + name + ".png" });
  };
  await page.goto("/");
  await page.getByLabel("Your name").fill("Maya");
  await shot("home");
  await page.getByText("Create room").click();
  await expect(page.getByText("Room code", { exact: true })).toBeVisible();
  const guest = await browser.newPage({
    viewport: { width: 360, height: 740 },
  });
  await guest.goto(page.url());
  await guest.getByLabel("Your name").fill("Rohan");
  await guest.getByText("Join room").click();
  await expect(page.getByText("Rohan")).toBeVisible();
  await shot("lobby");
  await page.getByText("Start game").click();
  const button = page.locator(".overlay button").first();
  await expect(button).toBeVisible();
  await shot("pick");
  const word = await button.innerText();
  await button.click();
  await expect(page.locator(".hint")).toHaveText(word.toLocaleUpperCase());
  const canvas = page.locator("canvas");
  for (const viewport of [
    { width: 954, height: 440 },
    { width: 1536, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    const board = (await canvas.boundingBox())!;
    const tools = (await page.locator(".toolbar").boundingBox())!;
    expect(board.x).toBeCloseTo(tools.x, 0);
    expect(board.width).toBeCloseTo(tools.width, 0);
    expect(tools.y + tools.height).toBeLessThanOrEqual(viewport.height);
    await shot("board-" + viewport.width);
  }
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.01, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.99, box.y + box.height * 0.5, {
    steps: 12,
  });
  await page.mouse.up();
  const hasInk = () =>
    guest.locator("canvas").evaluate((el) => {
      const ctx = (el as HTMLCanvasElement).getContext("2d")!;
      return [20, 800, 1580].every(
        (x) => ctx.getImageData(x, 500, 1, 1).data[3] > 0,
      );
    });
  await expect.poll(hasInk).toBe(true);
  await guest.reload();
  await expect(guest.locator("canvas")).toBeVisible();
  await expect.poll(hasInk).toBe(true);
  await guest.getByRole("button", { name: /Chat ·/ }).click();
  const input = guest.getByLabel("Your guess");
  const paper = (await guest.locator("canvas").boundingBox())!;
  const sheet = (await guest.locator(".chat").boundingBox())!;
  expect(paper.y + paper.height).toBeLessThanOrEqual(sheet.y);
  await input.fill("star?");
  await input.press("Enter");
  await expect(page.getByText("star?", { exact: false })).toBeVisible();
  await shot("game");
  if (process.env.AUDIT) await guest.screenshot({ path: ".audit/mobile.png" });
  const near = "x" + word.slice(1);
  await input.fill(near);
  await input.press("Enter");
  const feedback = near.toLowerCase() + " is close";
  await expect(guest.locator(".messages")).toContainText(feedback);
  await expect(page.locator(".messages")).not.toContainText(near);
  await expect(input).toBeEnabled();
  await input.fill(word);
  await input.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Everyone guessed" }),
  ).toBeVisible();
  await shot("end");
  await expect(page.locator(".king-notice")).toHaveText(
    "Rohan has become King of the room",
  );
  await expect(guest.locator(".roster .crown")).toBeVisible();
  await expect(page.locator(".king-notice")).toBeHidden({ timeout: 3000 });
  await guest.reload();
  await expect(guest.locator(".roster .crown")).toBeVisible();
  await expect(guest.locator(".king-notice")).toHaveCount(0);
  await expect(guest.locator(".messages")).not.toContainText(feedback);
  await guest.close();
});
