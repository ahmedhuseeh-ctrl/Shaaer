import { existsSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const config = "electron-builder.config.cjs";
if (!existsSync(config) || !existsSync("electron/main.cjs") || !existsSync("electron/preload.cjs")) {
  writeFileSync(
    config,
    `module.exports = { appId: "com.bashayer.alkhair", productName: "بشاير الخير", extraMetadata: { main: "electron/main.cjs" }, win: { target: ["nsis"] } };\n`,
  );
}

console.log("إعداد ويندوز جاهز: يفتح dist/index.html مباشرة بدون خادم.");
console.log("شاشة الإقلاع: «جارٍ تحميل بيانات المحل المحفوظة...» مع مهلة 8 ثوانٍ حتى لا تعلق.");

const builder = spawnSync("npx", ["--no-install", "electron-builder", "--win", "--config", config], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

if (builder.status !== 0) {
  console.log("electron-builder غير مثبت في هذه البيئة. لتوليد ملف التثبيت على ويندوز:");
  console.log("  npm install electron electron-builder");
  console.log("  npm run build:static");
  console.log("  npx electron-builder --win --config electron-builder.config.cjs");
  process.exit(0);
}
