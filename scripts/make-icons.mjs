// Draws the app icon (a white dumbbell on black) and writes the PNG sizes the PWA needs.
// No dependencies: rasterises simple shapes with 4x supersampling and encodes PNG with zlib.
import { deflateSync } from "node:zlib";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const BG = [10, 10, 10], FG = [255, 255, 255];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
function inRoundRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
// shapes in a 0..1 unit square
function draw(size, { maskable, scale: sc, ss, clear, fg: FGc = FG } = {}) {
  const S = ss ?? 4, out = Buffer.alloc(size * size * 4);
  const scale = sc ?? (maskable ? 0.72 : 0.86), off = (1 - scale) / 2;
  const fg = [
    [0.18, 0.47, 0.82, 0.53, 0.03],   // bar
    [0.24, 0.30, 0.33, 0.70, 0.04],   // inner plate L
    [0.67, 0.30, 0.76, 0.70, 0.04],   // inner plate R
    [0.14, 0.37, 0.22, 0.63, 0.035],  // outer plate L
    [0.78, 0.37, 0.86, 0.63, 0.035]   // outer plate R
  ];
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let bg = 0, f = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const x = (px + (sx + 0.5) / S) / size, y = (py + (sy + 0.5) / S) / size;
      const inBg = maskable ? true : inRoundRect(x, y, 0, 0, 1, 1, 0.22);
      if (!inBg) continue;
      bg++;
      const ux = (x - off) / scale, uy = (y - off) / scale;
      if (fg.some(([a, b, c, d, r]) => inRoundRect(ux, uy, a, b, c, d, r))) f++;
    }
    const n = S * S, i = (py * size + px) * 4, a = bg / n, t = bg ? f / bg : 0;
    // clear: only the dumbbell, on a transparent background (iOS dark and tinted icons draw their own background)
    if (clear) { for (let k = 0; k < 3; k++) out[i + k] = FGc[k]; out[i + 3] = Math.round(a * t * 255); continue; }
    for (let k = 0; k < 3; k++) out[i + k] = Math.round(BG[k] * (1 - t) + FGc[k] * t);
    out[i + 3] = Math.round(a * 255);
  }
  return png(size, out);
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", draw(192, { maskable: false }));
writeFileSync("public/icons/icon-512.png", draw(512, { maskable: false }));
writeFileSync("public/icons/icon-maskable-512.png", draw(512, { maskable: true }));
writeFileSync("public/icons/apple-touch-icon.png", draw(180, { maskable: true }));
writeFileSync("public/icons/favicon.png", draw(64, { maskable: false }));
// iOS app (Capacitor): opaque full-bleed icon (iOS rounds the corners itself) and a black launch screen.
if (existsSync("ios/App/App/Assets.xcassets")) {
  const set = "ios/App/App/Assets.xcassets/AppIcon.appiconset/";
  writeFileSync(set + "AppIcon-512@2x.png", draw(1024, { maskable: true, scale: 0.8 }));
  // iOS 18+: dark home screen (white dumbbell, system background) and tinted (grayscale, iOS applies your tint).
  writeFileSync(set + "AppIcon-dark.png", draw(1024, { maskable: true, scale: 0.8, clear: true }));
  writeFileSync(set + "AppIcon-tinted.png", draw(1024, { maskable: true, scale: 0.8, clear: true, fg: [236, 236, 236] }));
  const img = (filename, appearance) => ({ ...(appearance ? { appearances: [{ appearance: "luminosity", value: appearance }] } : {}), filename, idiom: "universal", platform: "ios", size: "1024x1024" });
  writeFileSync(set + "Contents.json", JSON.stringify({ images: [img("AppIcon-512@2x.png"), img("AppIcon-dark.png", "dark"), img("AppIcon-tinted.png", "tinted")], info: { author: "xcode", version: 1 } }, null, 2) + "\n");
  const splash = draw(2732, { maskable: true, scale: 0.16, ss: 1 });
  for (const n of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) writeFileSync("ios/App/App/Assets.xcassets/Splash.imageset/" + n, splash);
  console.log("iOS icon and splash written");
}
console.log("Icons written to public/icons");
