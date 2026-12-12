import { cp, mkdir, rm } from "node:fs/promises";

const files = ["index.html", "styles.css", "app.js", "characters-data.js", "characters.json"];

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await Promise.all(files.map((file) => cp(file, `dist/${file}`)));
await cp("images", "dist/images", { recursive: true });

console.log(`Built ${files.length} files and images in dist/`);
