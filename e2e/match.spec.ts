import { test, expect } from "@playwright/test";
test("two rounds, tools, settings, podium and rematch", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByLabel("Your name").fill("Lena");
  await page.getByText("Create room").click();
  await page.getByLabel("Rounds").fill("2");
  await page.getByLabel("Word category").selectOption("Indian names");
  const guest = await browser.newPage({
    viewport: { width: 1536, height: 800 },
  });
  await guest.goto(page.url());
  await guest.getByLabel("Your name").fill("Tom");
  await guest.getByText("Join room").click();
  await page.getByText("Save settings").click();
  await expect(guest.getByLabel("Word category")).toHaveValue("Indian names");
  await expect(guest.getByLabel("Word category")).toBeDisabled();
  await page.getByLabel("Chat message").fill("Ready to start");
  await page.getByLabel("Chat message").press("Enter");
  await expect(guest.locator(".messages")).toContainText("Ready to start");
  const used = new Set<string>();
  await page.getByText("Start game").click();
  for (let i = 0; i < 4; i++) {
    const [artist, guesser] = i % 2 ? [guest, page] : [page, guest];
    const button = artist.locator(".overlay button").first();
    await expect(button).toBeVisible({ timeout: 8500 });
    const word = await button.innerText();
    for (const option of await artist
      .locator(".overlay button")
      .allInnerTexts())
      expect(used.has(option)).toBe(false);
    used.add(word);
    await button.click();
    await expect(artist.locator(".hint")).toHaveText(word.toLocaleUpperCase());
    if (!i) {
      await artist.getByLabel("Chat message").fill("Hello from the drawer");
      await artist.getByLabel("Chat message").press("Enter");
      await expect(guesser.locator(".messages")).toContainText(
        "Hello from the drawer",
      );
      await artist.getByLabel("Chat message").fill(word);
      await artist.getByLabel("Chat message").press("Enter");
      await expect(artist.getByRole("status")).toHaveText(
        "Keep the word secret",
      );
      await expect(guesser.locator(".messages")).not.toContainText(word);
      const canvas = artist.locator("canvas");
      await canvas.focus();
      await artist.keyboard.press("f");
      await artist.keyboard.press("Space");
      const ink = () =>
        guesser
          .locator("canvas")
          .evaluate(
            (el) =>
              (el as HTMLCanvasElement)
                .getContext("2d")!
                .getImageData(12, 12, 1, 1).data[3],
          );
      await expect.poll(ink).toBe(255);
      await artist.keyboard.press("z");
      await expect.poll(ink).toBe(0);
      await artist.keyboard.press("b");
      await artist.keyboard.press("Space");
      await artist.keyboard.press("ArrowRight");
      await artist.keyboard.press("Space");
      await artist.getByLabel("Clear canvas").click();
      await guesser.getByLabel("Settings").click();
      if (process.env.AUDIT)
        await guesser.screenshot({ path: ".audit/settings.png" });
      await guesser.getByLabel("Appearance").selectOption("light");
      await guesser.keyboard.press("Escape");
      if (process.env.AUDIT)
        await guesser.screenshot({ path: ".audit/light.png" });
      // Give the next guesser a clear speed advantage over Tom.
      await guesser.waitForTimeout(1500);
    }
    await guesser.getByLabel("Your guess").fill(word);
    await guesser.getByLabel("Your guess").press("Enter");
    if (i === 1) {
      for (const client of [page, guest]) {
        await expect(client.locator(".king-notice")).toHaveText(
          "Lena is the new King",
        );
        await expect(
          client
            .locator(".roster .player")
            .filter({ has: client.locator(".crown") }),
        ).toContainText("Lena");
      }
    }
    await expect(
      artist.getByRole("heading", { name: "Everyone guessed" }),
    ).toBeVisible();
  }
  await expect(page.getByText("Final scores")).toBeVisible({ timeout: 8500 });
  const popup = page.getByRole("alertdialog");
  await expect(popup).toHaveAccessibleName(/(Lena|Tom).*wins!|tie for first!/);
  await expect(guest.getByRole("alertdialog")).toBeVisible();
  await expect(popup.locator(".confetti i")).toHaveCount(144);
  if (process.env.AUDIT) {
    await page.waitForTimeout(820);
    await page.screenshot({ path: ".audit/celebration.png" });
  }
  await page.getByText("View scores").click();
  await expect(popup).toHaveCount(0);
  if (process.env.AUDIT) await page.screenshot({ path: ".audit/podium.png" });
  await page.getByText("Return to lobby").click();
  await expect(guest.getByText("Game settings")).toBeVisible();
  await expect(guest.locator(".roster .crown")).toHaveCount(0);
  await guest.close();
});
