import assert from "node:assert/strict";
import test from "node:test";

import { remainingCharacters } from "./memory-utils.js";

test("remainingCharacters reports available capacity", () => {
  assert.equal(remainingCharacters("hello"), 175);
});

test("remainingCharacters never returns a negative value", () => {
  assert.equal(remainingCharacters("x".repeat(181)), 0);
});

test("remainingCharacters supports a custom limit", () => {
  assert.equal(remainingCharacters("idea", 10), 6);
});
