import { test, expect } from "@playwright/test";

for (const [winner, title] of [
  "OG's are the OG's",
  "Newbies are the new OG's",
].entries()) {
  test(title, async ({ page, browser }) => {
    await page.goto("/");
    await page.getByLabel("Your name").fill("Ada");
    await page.getByText("Create room").click();
    await page.getByLabel("Game mode").selectOption("teams");
    await page.getByLabel("Rounds").fill("2");
    const players = [page];
    for (const name of ["Ben", "Cat", "Dan"]) {
      const guest = await browser.newPage();
      players.push(guest);
      await guest.goto(page.url());
      await guest.getByLabel("Your name").fill(name);
      await guest.getByText("Join room").click();
      await expect(guest.locator(".current-team")).toBeVisible();
    }
    await expect(page.locator(".team-heading h3")).toHaveText([
      "OG's 2",
      "Newbies 2",
    ]);
    await page.getByText("Start game").click();
    for (const artist of players) {
      const guesser =
        players[winner] === artist ? players[winner + 2] : players[winner];
      const choice = artist.locator(".overlay button").first();
      await expect(choice).toBeVisible({ timeout: 10000 });
      const word = await choice.innerText();
      await choice.click();
      await guesser.getByLabel("Your guess").fill(word);
      await guesser.getByLabel("Your guess").press("Enter");
      await expect(page.locator(".overlay h2")).toContainText(
        winner === 0 ? "OG's +" : "Newbies +",
      );
    }
    await expect(page.getByRole("alertdialog")).toHaveAccessibleName(title, {
      timeout: 10000,
    });
    if (process.env.AUDIT)
      await page.screenshot({ path: ".audit/winner-" + winner + ".png" });
    for (const p of players.slice(1)) await p.close();
  });
}
