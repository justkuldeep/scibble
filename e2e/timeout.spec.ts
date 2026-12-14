import { expect, test } from "@playwright/test";

test("a player who misses the word sees it only after the countdown", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByLabel("Your name").fill("Maya");
  await page.getByText("Create room").click();
  await page.getByLabel("Draw time (s)").fill("30");
  const guest = await browser.newPage({
    viewport: { width: 360, height: 740 },
  });
  await guest.goto(page.url());
  await guest.getByLabel("Your name").fill("Rohan");
  await guest.getByText("Join room").click();
  await page.getByText("Start game").click();
  const choice = page.locator(".overlay button").first();
  const word = await choice.innerText();
  await choice.click();
  await guest.getByRole("button", { name: /Chat ·/ }).click();
  await expect(guest.getByLabel("Your guess")).toBeVisible();
  await expect(guest.locator(".answer-reveal")).toHaveCount(0);
  await expect(guest.locator(".answer-reveal strong")).toHaveText(word, {
    timeout: 35000,
  });
  await expect(guest.locator(".answer-reveal")).toBeInViewport();
  if (process.env.AUDIT) await guest.screenshot({ path: ".audit/timeout.png" });
  await expect(guest.locator(".answer-reveal")).toHaveCount(0, {
    timeout: 7500,
  });
  await guest.close();
});
