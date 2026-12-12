import { readFile, writeFile } from "node:fs/promises";

const sourcePath = new URL("../characters.json", import.meta.url);
const targetPath = new URL("../characters-data.js", import.meta.url);

const sourceText = await readFile(sourcePath, "utf8");
const payload = JSON.parse(sourceText);

if (!payload || !Array.isArray(payload.characters)) {
  throw new Error("characters.json must include a top-level characters array.");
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
