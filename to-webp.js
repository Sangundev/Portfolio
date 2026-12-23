/* Chuyển PNG/JPG/GIF/TIFF trong assets và projects sang WebP, xoá ảnh gốc,
   rồi sửa đường dẫn trong html/css/js.
   Cài:  npm install sharp
   Chạy: node to-webp.js   (đặt file này trong thư mục Portfolio) */
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const sharp = require("sharp");

sharp.cache(false); // để Windows không khoá file, xoá được ảnh gốc
const ROOT = __dirname;
const IMG = /\.(png|jpe?g|gif|tiff?)$/i;
const rel = (p) => path.relative(ROOT, p);

const walk = (dir) =>
  !fs.existsSync(dir)
    ? []
    : fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        if (e.name === "node_modules" || e.name.startsWith(".")) return [];
        const p = path.join(dir, e.name);
        return e.isDirectory() ? walk(p) : [p];
      });

async function convert(src, dst) {
  const animated = /\.gif$/i.test(src);
  let img = sharp(src, { animated });
  if (!animated) img = img.rotate(); // xoay đúng theo EXIF
  await img.keepIccProfile().webp(/\.jpe?g$/i.test(src) ? { quality: 90 } : { lossless: true }).toFile(dst);
  await sharp(dst).stats(); // đọc lại để chắc file không hỏng
}

async function main() {
  const files = ["assets", "projects"].flatMap((d) => walk(path.join(ROOT, d))).filter((p) => IMG.test(p));
  if (!files.length) return console.log("Không có ảnh nào cần chuyển.");
  files.forEach((p) => console.log("  ", rel(p)));

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((r) => rl.question(`Chuyển ${files.length} ảnh và XOÁ ảnh gốc? (y/n): `, r));
  rl.close();
  if (answer.trim().toLowerCase() !== "y") return;

  const done = new Set();
  const failed = new Set();
  for (const src of files) {
    const name = path.basename(src);
    const dst = src.replace(IMG, ".webp");
    if (fs.existsSync(dst)) {
      console.log("Bỏ qua, đã có file", rel(dst));
      failed.add(name);
      continue;
    }
    try {
      await convert(src, dst);
      fs.unlinkSync(src);
      done.add(name);
    } catch (e) {
      if (fs.existsSync(src)) fs.rmSync(dst, { force: true });
      console.log("Lỗi, kiểm tra lại:", rel(src), e.message);
      failed.add(name);
    }
  }

  const names = [...done].filter((n) => !failed.has(n));
  for (const file of walk(ROOT).filter((p) => /\.(html|css|js)$/i.test(p) && p !== __filename)) {
    const old = fs.readFileSync(file, "utf8");
    let text = old;
    for (const n of names)
      for (const form of new Set([n, encodeURI(n)])) {
        const safe = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        text = text.replace(new RegExp(`(?<![^/\\\\"'(=\\s])${safe}`, "g"), () => form.replace(IMG, ".webp"));
      }
    if (text !== old) {
      fs.writeFileSync(file, text);
      console.log("Đã sửa đường dẫn:", rel(file));
    }
  }
  console.log(`Xong: chuyển ${done.size} ảnh.`);
}

main();