import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, cp, mkdir, readdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const scriptPath = path.join(repoRoot, "scripts", "build.mjs");

async function createSandbox() {
  const dir = await mkdtemp(path.join(tmpdir(), "memai-build-"));
  for (const file of ["index.html", "styles.css", "app.js", "characters-data.js", "characters.json"]) {
    await cp(path.join(repoRoot, file), path.join(dir, file));
  }
  await cp(path.join(repoRoot, "images"), path.join(dir, "images"), { recursive: true });
  return dir;
}

function runBuild(dir) {
  return execFileAsync(process.execPath, [scriptPath], { cwd: dir });
}

test("build copies all expected files into dist/", async (t) => {
  const dir = await createSandbox();
  t.after(() => rm(dir, { recursive: true, force: true }));

  const { stdout } = await runBuild(dir);
  assert.match(stdout, /Built 5 files and images in dist\//);

  const distEntries = await readdir(path.join(dir, "dist"));
  for (const file of ["index.html", "styles.css", "app.js", "characters-data.js", "characters.json", "images"]) {
    assert.ok(distEntries.includes(file), `dist/ should contain ${file}`);
  }

  const imageCount = (await readdir(path.join(repoRoot, "images"))).length;
  const distImageCount = (await readdir(path.join(dir, "dist", "images"))).length;
  assert.equal(distImageCount, imageCount);
});

test("build removes a stale dist/ before rebuilding", async (t) => {
  const dir = await createSandbox();
  t.after(() => rm(dir, { recursive: true, force: true }));

  // Create a stale dist with a leftover file that should not survive a rebuild.
  await mkdir(path.join(dir, "dist"), { recursive: true });
  await writeFile(path.join(dir, "dist", "stale.txt"), "old");

  await runBuild(dir);

  const distEntries = await readdir(path.join(dir, "dist"));
  assert.ok(!distEntries.includes("stale.txt"), "stale dist files should be removed");
});