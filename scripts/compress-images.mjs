import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const imagesDir = fileURLToPath(new URL("../images/", import.meta.url));
const files = await readdir(imagesDir);

let totalBefore = 0;
let totalAfter = 0;

for (const file of files) {
  const filePath = path.join(imagesDir, file);
  const original = await readFile(filePath);
  totalBefore += original.length;

  const ext = path.extname(file).toLowerCase();
  let pipeline = sharp(original, { animated: ext === ".gif" });

  if (ext === ".gif") {
    pipeline = pipeline.webp({ quality: 80 });
  } else {
    pipeline = pipeline.webp({ quality: 80 });
  }

  const compressed = await pipeline.toBuffer();
  totalAfter += compressed.length;

  if (compressed.length < original.length) {
    await writeFile(filePath, compressed);
    console.log(
      `${file}: ${(original.length / 1024).toFixed(0)}KB -> ${(compressed.length / 1024).toFixed(0)}KB`,
    );
  } else {
    console.log(`${file}: already optimal, kept original`);
  }
}

console.log(
  `Total: ${(totalBefore / 1024 / 1024).toFixed(1)}MB -> ${(totalAfter / 1024 / 1024).toFixed(1)}MB`,
);
