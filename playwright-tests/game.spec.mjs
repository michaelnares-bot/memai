import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const payload = JSON.parse(
  await readFile(new URL("../characters.json", import.meta.url), "utf8"),
);
const cowboys = payload.characters.filter((c) => c.Group === "Cowboys");

async function startCowboys(page) {
  await page.goto("/");
  await page.click('.mode-button[data-mode="match"]');
  await page.click('.group-button[data-group="Cowboys"]');
  await expect(page.locator(".image-card")).toHaveCount(cowboys.length);
}

test("selecting a group renders the gallery in a real browser", async ({ page }) => {
  await startCowboys(page);

  await expect(page.locator(".name-box")).toHaveCount(cowboys.length);
  await expect(page.locator("#score-total")).toHaveText(String(cowboys.length));
  await expect(page.locator("#current-category")).toHaveText("Cowboys");
  await expect(page.locator("#lives-value")).toHaveText("3");
  await expect(page.locator("#timer-value")).toHaveText(/^\d+:\d{2}$/);
});

test("images actually load from the server", async ({ page }) => {
  await startCowboys(page);

  const hasBackground = await page.$$eval(".image-card", (cards) =>
    cards.every((card) => {
      const url = card.style.backgroundImage.match(/url\("(.+)"\)/)?.[1];
      return Boolean(url);
    }),
  );
  expect(hasBackground).toBe(true);

  // Verify one image resolves with a 200 response.
  const response = await page.request.get("/images/johnwayne.png");
  expect(response.ok()).toBe(true);
});

test("dragging the correct name onto a card marks it correct", async ({ page }) => {
  await startCowboys(page);

  const card = page.locator(".image-card").first();
  const secret = await card.getAttribute("data-secret");
  const nameBox = page.locator(`.name-box:text-is("${secret}")`);

  await nameBox.dragTo(card);

  await expect(card).toHaveClass(/correct/);
  await expect(card.locator(".card-label")).toHaveText(secret);
  await expect(page.locator("#score-correct")).toHaveText("1");
  await expect(page.locator("#lives-value")).toHaveText("3");
});

test("dragging a wrong name costs a life and marks the card incorrect", async ({ page }) => {
  await startCowboys(page);

  const card = page.locator(".image-card").first();
  const secret = await card.getAttribute("data-secret");
  const wrong = cowboys.find((c) => c.Character !== secret).Character;

  await page.locator(`.name-box:text-is("${wrong}")`).dragTo(card);

  await expect(card).toHaveClass(/incorrect/);
  await expect(page.locator("#lives-value")).toHaveText("2");
  await expect(page.locator("#score-correct")).toHaveText("0");
});

test("three wrong drops trigger the game over dialog", async ({ page }) => {
  await startCowboys(page);

  // Regression test: a wrong drop must not mark the name as used,
  // so the same wrong name can be dropped on multiple cards.
  const cards = page.locator(".image-card");
  for (let i = 0; i < 3; i += 1) {
    const card = cards.nth(i);
    const secret = await card.getAttribute("data-secret");
    const wrong = cowboys.find((c) => c.Character !== secret).Character;
    await page.locator(`.name-box:text-is("${wrong}")`).dragTo(card);
    // Assert after each drop so a silently-dropped drag fails fast
    // with a clear message instead of timing out at the end.
    await expect(page.locator("#lives-value")).toHaveText(String(2 - i));
  }

  await expect(page.locator("#lives-value")).toHaveText("0");
  await expect(page.locator(".game-over")).toBeVisible();
});

test("matching every character shows the success message", async ({ page }) => {
  await startCowboys(page);

  const cards = page.locator(".image-card");
  const count = await cards.count();
  for (let i = 0; i < count; i += 1) {
    const card = cards.nth(i);
    const secret = await card.getAttribute("data-secret");
    await page.locator(`.name-box:text-is("${secret}")`).dragTo(card);
  }

  await expect(page.locator(".success-message")).toBeVisible();
  await expect(page.locator("#score-correct")).toHaveText(String(cowboys.length));
  await expect(page.locator(".success-message-text")).toContainText("Cowboys");
});

test("timer counts up while the game is active", async ({ page }) => {
  await startCowboys(page);

  const first = await page.locator("#timer-value").textContent();
  await page.waitForTimeout(2100);
  const second = await page.locator("#timer-value").textContent();

  expect(second).not.toBe(first);
});

test("category menu lists all groups and starts a game", async ({ page }) => {
  await page.goto("/");

  // The menu button lives inside the score board, which is hidden until a
  // game starts; open a game first, then use the menu to switch categories.
  await startCowboys(page);
  await page.click(".category-menu-button");
  const menu = page.locator(".category-menu");
  await expect(menu).toBeVisible();

  const groups = [...new Set(payload.characters.map((c) => c.Group))];
  await expect(menu.locator(".category-menu-button-item")).toHaveCount(groups.length);

  await menu.locator('.category-menu-button-item:text-is("Aliens")').click();
  await expect(page.locator(".image-card")).toHaveCount(
    payload.characters.filter((c) => c.Group === "Aliens").length,
  );
  await expect(menu).toBeHidden();
});