// Renders public/icons/icon.svg into the PNG sizes PWAs need (Android, iOS, desktop).
import sharp from "sharp";
import { readFileSync } from "fs";

const svg = readFileSync("public/icons/icon.svg");
const out = [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["public/icons/apple-touch-icon.png", 180],
  ["app/icon.png", 64],
];
for (const [file, size] of out) await sharp(svg).resize(size, size).png().toFile(file);

// maskable: icon on a full-bleed teal square with safe-zone padding
const pad = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#0F766E"/></svg>`
);
const inner = await sharp(svg).resize(360, 360).png().toBuffer();
await sharp(pad).composite([{ input: inner, top: 76, left: 76 }]).png().toFile("public/icons/maskable-512.png");
console.log("icons written");
