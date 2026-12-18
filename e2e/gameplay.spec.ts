import { test, expect } from "@playwright/test";
test("create, join, draw, replay, guess", async ({ browser, page }) => {
  const shot = async (name: string) => {
    if (process.env.AUDIT)
      await page.screenshot({ path: ".audit/" + name + ".png" });
  };
  await page.goto("/");
  await page.getByLabel("Your name").fill("Maya");
  await shot("home");
  await page.getByLabel("Choose avatar").click();
  await expect(page.locator(".portrait-grid button")).toHaveCount(15);
  await shot("avatars");
  await page.getByRole("button", { name: "Braids" }).click();
  await page.getByLabel("Switch to light mode").click();
  await page.getByText("Create room").click();
  await expect(page.getByText("Room code", { exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const guest = await browser.newPage({
    viewport: { width: 360, height: 740 },
  });
  await guest.goto(page.url());
  await guest.getByLabel("Switch to light mode").click();
  await guest.getByLabel("Your name").fill("Rohan");
  await guest.getByText("Join room").click();
  await expect(page.getByText("Rohan")).toBeVisible();
  await expect(
    guest.locator(".player").first().getByLabel("Braids"),
  ).toBeVisible();
  await page.getByLabel("Choose avatar").click();
  await page.getByRole("button", { name: "Curls and round glasses" }).click();
  await expect(
    guest.locator(".player").first().getByLabel("Curls and round glasses"),
  ).toBeVisible();
  await guest.getByLabel("Choose avatar").click();
  await guest.getByRole("button", { name: "Tousled hair and beard" }).click();
  await expect(
    page.locator(".player").last().getByLabel("Tousled hair and beard"),
  ).toBeVisible();
  if (process.env.AUDIT)
    await guest.screenshot({ path: ".audit/lobby-mobile.png" });
  await shot("lobby");
  await expect(guest.locator("html")).toHaveAttribute("data-theme", "light");
  await guest.getByLabel("Switch to dark mode").click();
  await page.getByLabel("Switch to dark mode").click();
  await page.getByText("Start game").click();
  const button = page.locator(".overlay button").first();
  await expect(button).toBeVisible();
  await shot("pick");
  const word = await button.innerText();
  await button.click();
  await expect(page.locator(".hint")).toHaveText(word.toLocaleUpperCase());
  const canvas = page.locator("canvas");
  const initial = (await canvas.boundingBox())!;
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(guest.locator("html")).toHaveAttribute("data-theme", "dark");
  await shot("light-header");
  await page.getByLabel("Settings").click();
  await page.getByLabel("Choose avatar").click();
  await shot("avatars-light");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.getByLabel("Hide player names").click();
  expect((await canvas.boundingBox())!.width).toBeGreaterThan(initial.width);
  await expect(page.locator(".roster .player-name")).toHaveCount(0);
  await page.locator(".avatar").last().hover();
  await expect(page.getByRole("tooltip")).toHaveText("Rohan");
  await shot("compact-board");
  await page.getByLabel("Settings").click();
  await page.getByLabel("Choose avatar").click();
  await page.getByRole("button", { name: "Cap", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(
    guest.locator(".roster [aria-label='Cap']").first(),
  ).toBeVisible();
  await page.getByLabel(/Stroke width/).hover();
  await shot("compact-tools");
  await page.getByLabel("Brush size 24", { exact: true }).click();
  await page.getByLabel("Eraser (E)").click();
  await page.getByLabel(/Stroke width/).hover();
  await page.getByLabel("Eraser size 48").click();
  await page.getByLabel("Brush (B)").click();
  await expect(page.getByLabel(/Stroke width 24/)).toBeVisible();
  await page.getByLabel("Show player names").click();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.getByRole("button", { name: /Chat ·/ }).click();
  await page.getByLabel("Eraser (E)").click();
  await expect(page.getByLabel("Eraser (E)")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("Brush (B)").click();
  await canvas.click();
  const centerAlpha = () =>
    guest
      .locator("canvas")
      .evaluate(
        (el) =>
          (el as HTMLCanvasElement)
            .getContext("2d")!
            .getImageData(800, 500, 1, 1).data[3],
      );
  await expect.poll(centerAlpha).toBe(255);
  await page.getByLabel("Undo (Z)").click();
  await expect.poll(centerAlpha).toBe(0);
  await page.getByLabel("Close chat").click();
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
  await page.getByLabel("Custom color").fill("#ab34ce");
  await page.getByRole("button", { name: "Rectangle", exact: true }).click();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.8);
  await expect(page.locator(".shape-preview polyline")).toHaveAttribute(
    "points",
    /.+/,
  );
  await page.mouse.up();
  const edge = () =>
    guest
      .locator("canvas")
      .evaluate((el) => [
        ...(el as HTMLCanvasElement)
          .getContext("2d")!
          .getImageData(800, 200, 1, 1).data,
      ]);
  await expect.poll(edge).toEqual([171, 52, 206, 255]);
  await page.getByLabel("Brush (B)").click();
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
  await guest.getByRole("button", { name: "Switch to light mode" }).click();
  await guest.reload();
  await expect(guest.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(guest.locator("canvas")).toBeVisible();
  await expect.poll(hasInk).toBe(true);
  await expect.poll(edge).toEqual([171, 52, 206, 255]);
  await page.getByLabel("Undo (Z)").click();
  await expect.poll(hasInk).toBe(false);
  await expect.poll(edge).toEqual([171, 52, 206, 255]);
  await page.getByLabel("Undo (Z)").click();
  await expect.poll(edge).toEqual([0, 0, 0, 0]);
  await guest.getByRole("button", { name: "Like", exact: true }).click();
  await expect(page.locator(".reaction-pop")).toBeVisible();
  await guest.getByRole("button", { name: /Chat ·/ }).click();
  await guest.getByRole("button", { name: "Laugh" }).click();
  const input = guest.getByLabel("Your guess");
  const paper = (await guest.locator("canvas").boundingBox())!;
  const sheet = (await guest.locator(".chat").boundingBox())!;
  const toolbar = guest.locator(".toolbar");
  const bar = (await toolbar.boundingBox())!;
  await expect(toolbar).toBeVisible();
  expect(paper.height).toBeGreaterThan(300);
  expect(paper.y + paper.height).toBeLessThanOrEqual(bar.y);
  expect(bar.y + bar.height).toBeLessThanOrEqual(sheet.y);
  expect(sheet.height).toBeLessThan(200);
  await input.focus();
  await guest.evaluate(() =>
    document.documentElement.style.setProperty("--keyboard", "320px"),
  );
  await expect(toolbar).toBeVisible();
  const keyboardBar = (await toolbar.boundingBox())!;
  const keyboardChat = (await guest.locator(".chat").boundingBox())!;
  expect(keyboardBar.y + keyboardBar.height).toBeLessThanOrEqual(
    keyboardChat.y,
  );
  expect(keyboardChat.y + keyboardChat.height).toBeLessThanOrEqual(420);
  if (process.env.AUDIT)
    await guest.screenshot({ path: ".audit/keyboard-layout.png" });
  await guest.evaluate(() =>
    document.documentElement.style.removeProperty("--keyboard"),
  );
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
  await guest.getByLabel("Hide player names").click();
  await input.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Everyone guessed" }),
  ).toBeVisible();
  await shot("end");
  await expect(guest.locator(".hint")).toHaveText(word.toUpperCase());
  await expect(page.locator(".king-notice")).toHaveText(
    "Rohan has become King of the room",
  );
  await expect(guest.locator(".roster .crown")).toBeVisible();
  await expect(
    guest.locator(".roster .player").last().locator("small"),
  ).not.toHaveText("0");
  await expect(page.locator(".king-notice")).toBeHidden({ timeout: 3000 });
  await guest.reload();
  await expect(guest.locator(".roster .crown")).toBeVisible();
  await expect(guest.locator(".king-notice")).toHaveCount(0);
  await expect(guest.locator(".messages")).not.toContainText(feedback);
  await guest.close();
});
