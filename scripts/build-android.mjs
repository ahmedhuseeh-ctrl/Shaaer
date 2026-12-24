import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

function run(command, args) {
  return spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
}

console.log("بشاير الخير — غلاف Capacitor (com.bashayer.alkhair) يفتح dist محليًا وليس صفحة بعيدة.");

if (!existsSync("dist/index.html")) {
  const built = run("npm", ["run", "build:static"]);
  if (built.status !== 0 || !existsSync("dist/index.html")) {
    console.log("تعذّر تجهيز dist/index.html. الواجهة الثابتة لم تُنسخ.");
    process.exit(0);
  }
}

if (!existsSync("node_modules/@capacitor/cli")) {
  console.log("حزمة Capacitor غير مثبتة. على جهاز البناء:");
  console.log("  npm install @capacitor/core @capacitor/cli @capacitor/android");
  console.log("  npx cap add android");
  console.log("  npx cap sync android");
  console.log("  cd android && ./gradlew assembleDebug");
  process.exit(0);
}

if (!existsSync("android")) {
  const add = run("npx", ["cap", "add", "android"]);
  if (add.status !== 0) {
    console.log("تعذّر إنشاء مجلد android هنا. كرّر: npx cap add android");
    process.exit(0);
  }
}

const sync = run("npx", ["cap", "sync", "android"]);
if (sync.status !== 0) {
  console.log("cap sync لم يكتمل. dist/index.html جاهز للنسخ إلى android/app/src/main/assets/public");
  process.exit(0);
}

console.log("مشروع android يضم الواجهة المحلية. لملف APK على جهاز فيه Android SDK:");
console.log("  cd android && ./gradlew assembleDebug");
process.exit(0);
