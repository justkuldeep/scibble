import { test, expect, type Page } from "@playwright/test";
test("five players, hidden answer and a mid-turn arrival", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.getByLabel("Your name").fill("Maya");
  await page.getByText("Create room").click();
  await expect(page.getByText("Start game")).toBeVisible();
  const join = async (name: string, hasTouch = false) => {
    const p = await browser.newPage({
      viewport: { width: 1536, height: 800 },
      hasTouch,
    });
    await p.goto(page.url());
    await p.getByLabel("Your name").fill(name);
    await p.getByText("Join room").click();
    await expect(
      p.getByRole("button", { name: new RegExp("^" + name + "(,|$)") }),
    ).toBeVisible();
    return p;
  };
  const first = await join("Rohan"),
    viewer = await join("Aiko", true),
    third = await join("Tom");
  await page.getByLabel("Game mode").selectOption("teams");
  await expect(
    viewer.getByRole("button", { name: "Join Newbies" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Teams", exact: true })
    .selectOption("3");
  await expect(viewer.getByLabel("Game mode")).toHaveValue("teams");
  await expect(
    viewer.getByRole("combobox", { name: "Teams", exact: true }),
  ).toBeDisabled();
  await expect(viewer.locator(".roster")).toContainText("Lynx");
  const team = (p: Page, index: number) => p.locator(`[data-team="${index}"]`);
  await expect(page.locator(".drag-grip")).toHaveCount(4);
  for (const grip of await page.locator(".drag-grip").all())
    await expect(grip).toBeVisible();
  await expect(viewer.locator(".drag-grip")).toHaveCount(1);
  await expect(viewer.locator(".drag-grip")).toBeVisible();
  await viewer.getByRole("button", { name: "Join Owls" }).click();
  await expect(team(page, 1)).toContainText("Aiko");
  await expect(team(viewer, 1)).toContainText("Your team");
  await viewer.getByRole("button", { name: "Join Lynx" }).click();
  await expect(team(page, 2)).toContainText("Aiko");
  await page.getByRole("button", { name: "Save settings" }).click();
  const avatar = (p: Page, name: string) =>
    p
      .getByRole("button", { name: new RegExp("^" + name + ",") })
      .locator(".avatar");
  await avatar(page, "Aiko").locator(".drag-grip").dragTo(team(page, 0));
  await expect(team(viewer, 0)).toContainText("Aiko");
  await expect(page.getByText("Start game")).toBeDisabled();
  await viewer.setViewportSize({ width: 360, height: 740 });
  if (process.env.AUDIT)
    await viewer
      .locator(".players")
      .screenshot({ path: ".audit/guest-teams.png" });
  await avatar(viewer, "Tom").dragTo(team(viewer, 2));
  await expect(team(viewer, 0)).toContainText("Tom");
  await expect(viewer.locator(".drag-portrait")).toHaveCount(0);
  // Exercise touch pointer capture and hit testing, not just mouse input at a narrow width.
  const touch = await viewer.context().newCDPSession(viewer);
  const grip = viewer.locator(".drag-grip");
  const from = (await grip.boundingBox())!;
  const to = (await team(viewer, 2).boundingBox())!;
  const point = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: to.x + to.width / 2, y: to.y + to.height / 2 }],
  });
  await expect(viewer.locator(".drag-portrait")).toBeInViewport();
  await expect(team(viewer, 2)).toHaveClass(/over/);
  if (process.env.AUDIT)
    await viewer
      .locator(".players")
      .screenshot({ path: ".audit/guest-drag.png" });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await touch.detach();
  await expect(viewer.locator(".drag-portrait")).toHaveCount(0);
  await expect(team(page, 2)).toContainText("Aiko");
  await expect(team(page, 0)).toContainText("Tom");
  await expect(team(viewer, 2)).toContainText("Your team");
  if (process.env.AUDIT)
    await viewer
      .locator(".players")
      .screenshot({ path: ".audit/guest-dropped.png" });
  await avatar(viewer, "Tom").click();
  await expect(viewer.getByRole("dialog").getByRole("combobox")).toHaveCount(0);
  await viewer.keyboard.press("Escape");
  await viewer.setViewportSize({ width: 1536, height: 800 });
  await third.getByRole("button", { name: /^Tom,/ }).press("Enter");
  await third.getByRole("dialog").getByRole("combobox").selectOption("1");
  await expect(team(page, 1)).toContainText("Tom");
  if (process.env.AUDIT)
    await page.screenshot({ path: ".audit/team-lobby.png", fullPage: true });
  await page.getByText("Start game").click();
  const option = page.locator(".overlay button").first();
  const word = await option.innerText();
  await option.click();
  await expect(page.locator(".hint")).toHaveText(word.toUpperCase());
  await expect(page.locator(".my-team")).toContainText("Foxes");
  await expect(third.locator(".my-team")).toContainText("Owls");
  const owls = third.locator('.side-team[aria-label="Owls"]');
  await expect(owls.locator(".player")).toHaveCount(2);
  await third.getByLabel("Collapse teams").click();
  await expect(owls.locator(".member-name")).toHaveText(["Rohan", "Tom"]);
  await expect(third.locator(".side-team h4")).toHaveText([
    "Foxes",
    "Owls",
    "Lynx",
  ]);
  await first.getByRole("button", { name: "Mute sounds" }).click();
  await viewer.bringToFront();
  await viewer.evaluate(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      document.body.dataset.tone = "played";
      start.call(this, when);
    };
  });
  await viewer.getByRole("button", { name: "Love" }).click();
  await expect(viewer.locator("body")).toHaveAttribute("data-tone", "played");
  await expect(page.locator(".reaction-pop")).toHaveText("Aiko");
  const box = (await page.locator("canvas").boundingBox())!;
  const move = async (x: number, y: number) =>
    page.mouse.move(box.x + x * box.width, box.y + y * box.height);
  async function trace(steps: number, path: (t: number) => number[]) {
    for (let i = 0; i <= steps; i++) {
      const [x, y] = path(i / steps);
      await move(x, y);
      if (!i) await page.mouse.down();
    }
    await page.mouse.up();
  }
  const angle = (t: number) => t * 2 * Math.PI;
  await trace(72, (t) => [
    0.5 + 0.154 * Math.cos(angle(t)),
    0.5 + 0.246 * Math.sin(angle(t)),
  ]);
  await page.getByLabel("Vermilion").click();
  await trace(24, (t) => [
    0.38 + t * 0.23,
    0.41 - 0.04 * Math.sin(t * 3.14) + 0.016 * t,
  ]);
  await trace(24, (t) => [
    0.37 + t * 0.26,
    0.6 + 0.045 * Math.sin(t * 3.14) - 0.03 * t,
  ]);
  await page.getByLabel("Black").click();
  await trace(96, (t) => [
    0.5 + 0.28 * Math.cos(angle(t)) + 0.015 * Math.sin(angle(t)),
    0.5 - 0.156 * Math.cos(angle(t)) + 0.077 * Math.sin(angle(t)),
  ]);
  await page.getByLabel(/Stroke width/).click();
  await page.getByLabel("Brush size 32").click();
  for (const [x, y] of [
    [0.18, 0.21],
    [0.83, 0.28],
    [0.79, 0.8],
  ])
    await page.mouse.click(box.x + x * box.width, box.y + y * box.height);
  const guest = await join("Lena");
  await expect
    .poll(() =>
      guest
        .locator("canvas")
        .evaluate(
          (el) =>
            (el as HTMLCanvasElement)
              .getContext("2d")!
              .getImageData(288, 210, 1, 1).data[3],
        ),
    )
    .toBe(255);
  const guess = async (p: Page, text: string) => {
    await p.getByLabel("Your guess").fill(text);
    await p.getByLabel("Your guess").press("Enter");
  };
  await guess(viewer, "star?");
  await guess(third, word === "moon" ? "space?" : "moon?");
  const letters = word.match(/\p{L}/gu)!.length;
  await expect(viewer.locator(".letter-count")).toHaveText(
    letters + (letters === 1 ? " letter" : " letters"),
  );
  await first.reload();
  await expect(
    first.getByRole("button", { name: "Enable sounds" }),
  ).toBeVisible();
  await expect(first.locator(".my-team")).toContainText("Owls");
  await expect(first.locator(".hint")).toContainText("_");
  await guess(guest, "so close");
  await guess(viewer, "saturn?");
  await expect(viewer.locator(".hint")).not.toHaveText(word.toUpperCase());
  await expect(viewer.locator(".messages")).not.toContainText(word, {
    ignoreCase: true,
  });
  await expect(viewer.getByText("so close", { exact: false })).toBeVisible();
  await expect(viewer.locator(".drawing small")).toContainText("0");
  await expect(viewer.locator(".reaction-pop")).toHaveCount(0);
  if (process.env.AUDIT)
    await third
      .locator(".players")
      .screenshot({ path: ".audit/team-sidebar.png" });
  const roster = third.locator(".grouped");
  await roster.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(third.locator(".side-team").last()).toBeInViewport({
    ratio: 0.95,
  });
  await third.setViewportSize({ width: 360, height: 740 });
  await owls.scrollIntoViewIfNeeded();
  await expect(owls).toBeInViewport({ ratio: 0.95 });
  await expect(third.locator(".king-notice")).toHaveCount(0);
  await expect(owls).toBeVisible();
  await expect(third.locator(".toolbar")).toBeVisible();
  if (process.env.AUDIT)
    await third.screenshot({ path: ".audit/team-phone.png" });
  await third.getByLabel("Expand teams").click();
  await expect(owls.locator(".player-name")).toHaveCount(2);
  await first.getByRole("button", { name: "Fire" }).click();
  await expect(viewer.locator(".reaction-pop")).toHaveText("Rohan");
  await viewer.getByLabel("Your guess").blur();
  if (process.env.AUDIT) await viewer.screenshot({ path: ".audit/table.png" });
  await guess(first, word);
  await expect(viewer.locator(".overlay h2")).toHaveText(/^Owls \+\d+$/);
  await expect(first.locator(".hint")).toHaveText(word.toUpperCase());
  await expect(page.locator(".my-team")).toHaveText("Foxes (you)0");
  await expect(first.locator(".my-team")).toHaveText(/Owls \(you\)[1-9]\d*/);
  await expect(viewer.locator(".messages")).toContainText("guessed the word");
  await expect(first.locator(".overlay h2")).toHaveText("Choose a word", {
    timeout: 10000,
  });
  await expect(viewer.locator(".overlay h2")).toHaveText(
    "Team Owls is choosing a word",
  );
  for (const p of [first, viewer, third, guest]) await p.close();
});
