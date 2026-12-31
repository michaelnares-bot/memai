import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, cp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const scriptPath = path.join(repoRoot, "scripts", "sync-characters-data.mjs");

async function createSandbox() {
  const dir = await mkdtemp(path.join(tmpdir(), "memai-sync-"));
  // The script resolves paths relative to its own location (parent dir),
  // so mirror the repo layout with a scripts/ subfolder.
  await mkdir(path.join(dir, "scripts"), { recursive: true });
  await cp(scriptPath, path.join(dir, "scripts", "sync-characters-data.mjs"));
  await cp(path.join(repoRoot, "characters.json"), path.join(dir, "characters.json"));
  await cp(path.join(repoRoot, "images"), path.join(dir, "images"), { recursive: true });
  return dir;
}

function runSync(dir) {
  return execFileAsync(
    process.execPath,
    [path.join(dir, "scripts", "sync-characters-data.mjs")],
    { cwd: dir },
  );
}

test("sync writes characters-data.js matching characters.json", async (t) => {
  const dir = await createSandbox();
  t.after(() => rm(dir, { recursive: true, force: true }));

  const { stdout } = await runSync(dir);
  assert.match(stdout, /Synced characters-data\.js/);

  const output = await readFile(path.join(dir, "characters-data.js"), "utf8");
  assert.ok(output.startsWith("window.memaiCharactersData = {"));
  assert.ok(output.trimEnd().endsWith("};"));

  const source = JSON.parse(await readFile(path.join(dir, "characters.json"), "utf8"));
  for (const character of source.characters) {
    const line = `    { Group: ${JSON.stringify(character.Group)}, Character: ${JSON.stringify(character.Character)}, Picture: ${JSON.stringify(character.Picture)} },`;
    assert.ok(output.includes(line), `expected generated line for ${character.Character}`);
  }
});

test("sync fails when characters.json has no characters array", async (t) => {
  const dir = await createSandbox();
  t.after(() => rm(dir, { recursive: true, force: true }));

  await writeFile(
    path.join(dir, "characters.json"),
    JSON.stringify({ nope: true }),
  );

  await assert.rejects(runSync(dir), /top-level characters array/);
});

test("sync fails when a picture file is missing", async (t) => {
  const dir = await createSandbox();
  t.after(() => rm(dir, { recursive: true, force: true }));

  const sourcePath = path.join(dir, "characters.json");
  const source = JSON.parse(await readFile(sourcePath, "utf8"));
  source.characters[0].Picture = "does-not-exist.png";
  await writeFile(sourcePath, JSON.stringify(source));

  await assert.rejects(runSync(dir), /image file not found/);
});

test("sync fails on duplicate picture names", async (t) => {
  const dir = await createSandbox();
  t.after(() => rm(dir, { recursive: true, force: true }));

  const sourcePath = path.join(dir, "characters.json");
  const source = JSON.parse(await readFile(sourcePath, "utf8"));
  source.characters[1].Picture = source.characters[0].Picture;
  await writeFile(sourcePath, JSON.stringify(source));

  await assert.rejects(runSync(dir), /duplicate "Picture"/);
});

test("sync fails when Picture is not lowercase", async (t) => {
  const dir = await createSandbox();
  t.after(() => rm(dir, { recursive: true, force: true }));

  const sourcePath = path.join(dir, "characters.json");
  const source = JSON.parse(await readFile(sourcePath, "utf8"));
  source.characters[0].Picture = "Gilligan.png";
  await writeFile(sourcePath, JSON.stringify(source));

  await assert.rejects(runSync(dir), /must be lowercase/);
});