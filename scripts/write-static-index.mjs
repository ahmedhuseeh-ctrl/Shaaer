import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
const manifestPath = ["manifest.json", ".vite/manifest.json"]
  .map((name) => join(dist, name))
  .find((path) => existsSync(path));

if (!manifestPath) {
  console.error("لم يُعثر على بيان البناء الثابت.");
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const entry = Object.values(manifest).find((item) => item && item.isEntry);
if (!entry?.file) {
  console.error("مدخل النسخة الثابتة غير موجود.");
  process.exit(1);
}

const css = Array.isArray(entry.css) ? entry.css : [];
const cssLinks = css
  .map((href) => `    <link rel="stylesheet" href="./${href}" />`)
  .join("\n");

const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#9e1b2e" />
    <meta name="color-scheme" content="light" />
    <title>بشاير الخير</title>
    <link rel="icon" type="image/png" href="./icon.png" />
    <link rel="apple-touch-icon" href="./icon.png" />
    <link rel="manifest" href="./manifest.webmanifest" />
${cssLinks}
  </head>
  <body style="margin:0;background:#f3ecdf;color:#1c1410">
    <div id="root">
      <main style="min-height:100vh;display:grid;place-items:center;text-align:center;padding:1.5rem;font-family:sans-serif">
        <div>
          <h1 style="margin:0;color:#9e1b2e">بشاير الخير</h1>
          <p>جارٍ فتح المحل المحفوظ على هذا الجهاز...</p>
        </div>
      </main>
    </div>
    <script type="module" src="./${entry.file}"></script>
  </body>
</html>
`;

writeFileSync(join(dist, "index.html"), html);
console.log("dist/index.html جاهز بمسارات نسبية ./assets/");
