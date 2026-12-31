import { access, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const sourcePath = path.join(rootDir, "characters.json");
const targetPath = path.join(rootDir, "characters-data.js");
const imagesDir = path.join(rootDir, "images");

const sourceText = await readFile(sourcePath, "utf8");
const payload = JSON.parse(sourceText);

if (!payload || !Array.isArray(payload.characters)) {
  throw new Error("characters.json must include a top-level characters array.");
}

const errors = [];
const seenPictures = new Set();

for (const [index, character] of payload.characters.entries()) {
  const label = `characters[${index}]`;

  if (typeof character.Group !== "string" || !character.Group) {
    errors.push(`${label}: missing or invalid "Group"`);
  }
  if (typeof character.Character !== "string" || !character.Character) {
    errors.push(`${label}: missing or invalid "Character"`);
  }
  if (typeof character.Picture !== "string" || !character.Picture) {
    errors.push(`${label}: missing or invalid "Picture"`);
    continue;
  }

  if (character.Picture !== character.Picture.toLowerCase()) {
    errors.push(`${label}: "Picture" must be lowercase (got "${character.Picture}")`);
  }
  if (seenPictures.has(character.Picture)) {
    errors.push(`${label}: duplicate "Picture" "${character.Picture}"`);
  }
  seenPictures.add(character.Picture);

  try {
    await access(path.join(imagesDir, character.Picture));
  } catch {
    errors.push(`${label}: image file not found (images/${character.Picture})`);
  }
}

if (errors.length > 0) {
  throw new Error(`characters.json validation failed:\n- ${errors.join("\n- ")}`);
}

const lines = [];
lines.push("window.memaiCharactersData = {");
lines.push("  characters: [");

for (const character of payload.characters) {
  const group = JSON.stringify(character.Group);
  const name = JSON.stringify(character.Character);
  const picture = JSON.stringify(character.Picture);
  lines.push(`    { Group: ${group}, Character: ${name}, Picture: ${picture} },`);
}

lines.push("  ],");
lines.push("};");
lines.push("");

await writeFile(targetPath, lines.join("\n"), "utf8");
console.log("Synced characters-data.js from characters.json");
