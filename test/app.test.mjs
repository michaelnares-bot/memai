import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

async function createGame() {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    pretendToBeVisual: true,
    url: "http://localhost/",
  });
  const { window } = dom;

  // jsdom lacks scrollTo; app calls it on group selection.
  window.scrollTo = () => {};

  const payload = JSON.parse(
    await readFile(new URL("../characters.json", import.meta.url), "utf8"),
  );
  window.fetch = async () => ({ ok: true, json: async () => payload });

  window.eval(await readFile(new URL("../characters-data.js", import.meta.url), "utf8"));
  window.eval(await readFile(new URL("../app.js", import.meta.url), "utf8"));

  return { window, dom, payload };
}

async function startGroup(window, group) {
  const button = window.document.querySelector(`.group-button[data-group="${group}"]`);
  assert.ok(button, `group button for ${group} should exist`);
  button.click();
  // Let the async load/render pipeline settle.
  for (let i = 0; i < 20; i += 1) {
    if (window.document.querySelectorAll(".image-card").length > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(`gallery did not render for group ${group}`);
}

function dropName(window, card, name) {
  const event = new window.Event("drop", { bubbles: true, cancelable: true });
  event.dataTransfer = {
    getData: (type) =>
      type === "application/x-memai-drag"
        ? JSON.stringify({ name, source: "name-box", sourceCardId: null })
        : name,
  };
  card.dispatchEvent(event);
}

test("selecting a group renders name boxes and image cards", async (t) => {
  const { window, dom } = await createGame();
  t.after(() => dom.window.close());

  await startGroup(window, "Cowboys");

  const expected = JSON.parse(
    await readFile(new URL("../characters.json", import.meta.url), "utf8"),
  ).characters.filter((c) => c.Group === "Cowboys");

  const nameBoxes = window.document.querySelectorAll(".name-box");
  const cards = window.document.querySelectorAll(".image-card");
  assert.equal(nameBoxes.length, expected.length);
  assert.equal(cards.length, expected.length);
  assert.equal(window.document.querySelector("#score-total").textContent, String(expected.length));
  assert.equal(window.document.querySelector("#current-category").textContent, "Cowboys");
});

test("dropping the correct name marks the card correct and updates score", async (t) => {
  const { window, dom } = await createGame();
  t.after(() => dom.window.close());

  await startGroup(window, "Cowboys");

  const card = window.document.querySelector(".image-card");
  dropName(window, card, card.dataset.secret);

  assert.ok(card.classList.contains("correct"));
  assert.ok(!card.classList.contains("incorrect"));
  assert.equal(card.querySelector(".card-label").textContent, card.dataset.secret);
  assert.equal(window.document.querySelector("#score-correct").textContent, "1");
  assert.equal(window.document.querySelector("#lives-value").textContent, "3");
});

test("dropping a wrong name marks the card incorrect and costs a life", async (t) => {
  const { window, dom } = await createGame();
  t.after(() => dom.window.close());

  await startGroup(window, "Cowboys");

  const card = window.document.querySelector(".image-card");
  const wrongName = card.dataset.secret === "John Wayne" ? "Yul Brynner" : "John Wayne";
  dropName(window, card, wrongName);

  assert.ok(card.classList.contains("incorrect"));
  assert.equal(window.document.querySelector("#lives-value").textContent, "2");
  assert.equal(window.document.querySelector("#score-correct").textContent, "0");
});

test("three wrong drops trigger game over", async (t) => {
  const { window, dom } = await createGame();
  t.after(() => dom.window.close());

  await startGroup(window, "Cowboys");

  // Regression test: a wrong drop must not mark the name as used,
  // so the same wrong name can be dropped on multiple cards.
  const cards = Array.from(window.document.querySelectorAll(".image-card"));
  for (const card of cards.slice(0, 3)) {
    const wrongName = card.dataset.secret === "John Wayne" ? "Yul Brynner" : "John Wayne";
    dropName(window, card, wrongName);
  }

  assert.equal(window.document.querySelector("#lives-value").textContent, "0");
  assert.equal(window.document.querySelector(".game-over").hidden, false);
});

test("a wrong drop leaves the name box draggable for retry", async (t) => {
  const { window, dom } = await createGame();
  t.after(() => dom.window.close());

  await startGroup(window, "Cowboys");

  const card = window.document.querySelector(".image-card");
  const wrongName = card.dataset.secret === "John Wayne" ? "Yul Brynner" : "John Wayne";
  dropName(window, card, wrongName);

  const box = Array.from(window.document.querySelectorAll(".name-box")).find(
    (b) => b.textContent === wrongName,
  );
  assert.ok(!box.classList.contains("used"), "wrong drop should not consume the name");
  assert.equal(box.getAttribute("aria-disabled"), "false");
});

test("matching every character shows the success message", async (t) => {
  const { window, dom } = await createGame();
  t.after(() => dom.window.close());

  await startGroup(window, "Cowboys");

  for (const card of window.document.querySelectorAll(".image-card")) {
    dropName(window, card, card.dataset.secret);
  }

  const success = window.document.querySelector(".success-message");
  assert.equal(success.hidden, false);
  assert.equal(window.document.querySelector("#score-correct").textContent, "8");
  assert.match(success.querySelector(".success-message-text").textContent, /Cowboys/);
});

test("tap flow: tapping a name then tapping a card assigns the name", async (t) => {
  const { window, dom } = await createGame();
  t.after(() => dom.window.close());

  await startGroup(window, "Cowboys");

  // jsdom reports zero-size rects, so use the touch tap-to-select path
  // (pointerType "touch" without movement selects the name).
  const nameBox = window.document.querySelector(".name-box");
  const pointerDown = new window.Event("pointerdown", { bubbles: true, cancelable: true });
  Object.assign(pointerDown, { pointerType: "touch", button: 0, clientX: 10, clientY: 10, pointerId: 1 });
  nameBox.dispatchEvent(pointerDown);

  const pointerUp = new window.Event("pointerup", { bubbles: true, cancelable: true });
  Object.assign(pointerUp, { pointerType: "touch", button: 0, clientX: 10, clientY: 10, pointerId: 1 });
  window.document.dispatchEvent(pointerUp);

  const card = Array.from(window.document.querySelectorAll(".image-card")).find(
    (c) => c.dataset.secret === nameBox.textContent,
  );
  card.click();

  assert.ok(card.classList.contains("correct"));
  assert.equal(window.document.querySelector("#score-correct").textContent, "1");
});