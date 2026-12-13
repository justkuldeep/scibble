import { test, expect } from "@playwright/test";
test("same-name rejoin restores a full room after tab loss and replaces a stale socket", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByLabel("Your name").fill("Host");
  await page.getByText("Create room").click();
  await page.getByLabel("Max players").fill("2");
  const context = await browser.newContext();
  const guest = await context.newPage();
  const url = page.url();
  await guest.goto(url);
  await guest.getByLabel("Your name").fill("Riya");
  await guest.getByText("Join room").click();
  await page.getByText("Start game").click();
  const choice = page.locator(".overlay button").first();
  const word = await choice.innerText();
  await choice.click();
  await guest.getByLabel("Your guess").fill(word);
  await guest.getByLabel("Your guess").press("Enter");
  await expect(
    guest.getByRole("heading", { name: "Everyone guessed" }),
  ).toBeVisible();
  const score = await guest
    .locator(".scores li")
    .filter({ hasText: "Riya" })
    .locator("span")
    .last()
    .innerText();
  const fresh = await context.newPage();
  await guest.close();
  await expect(page.getByText("Reconnecting", { exact: true })).toBeVisible();
  await fresh.goto(url);
  await fresh.getByLabel("Your name").fill("riya");
  await fresh.getByText("Rejoin room").click();
  await expect(
    fresh
      .locator(".scores li")
      .filter({ hasText: "Riya" })
      .locator("span")
      .last(),
  ).toHaveText(score);
  await expect(page.locator(".player")).toHaveCount(2);
  const replacement = await context.newPage();
  await replacement.goto("/");
  await replacement.getByLabel("Your name").fill("Riya");
  await replacement.getByLabel(/Room code/).fill(url.split("/").pop()!);
  await replacement.getByText("Rejoin room").click();
  await expect(replacement.locator(".player")).toHaveCount(2);
  await expect(fresh.getByText("Create room")).toBeVisible();
  await expect(
    replacement.getByText("Reconnecting", { exact: true }),
  ).toHaveCount(0);
  await replacement.getByLabel("Settings").click();
  await replacement.getByText("Leave room").click();
  await replacement.goto(url);
  await expect(
    replacement.getByText("Join room", { exact: true }),
  ).toBeVisible();
  await context.close();
});
