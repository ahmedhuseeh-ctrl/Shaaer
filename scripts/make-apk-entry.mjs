import fs from "fs";
import path from "path";

const dist = path.join(process.cwd(), "dist");
const idx = path.join(dist, "index.html");
if (!fs.existsSync(idx)) {
  const assetsDir = path.join(dist, "assets");
  const files = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
  const js = files.find((f) => /^spa-.*\.js$/.test(f)) || "";
  const css = files.find((f) => /^spa-.*\.css$/.test(f)) || "";
  const lines = [
    "<!doctype html>",
    '<html lang="ar" dir="rtl">',
    "<head>",
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    "  <title>بشاير الخير</title>",
    css ? `  <link rel="stylesheet" href="./assets/${css}" />` : "",
    "</head>",
    "<body>",
    '  <div id="root"></div>',
    js ? `  <script type="module" src="./assets/${js}"></script>` : "",
    "</body>",
    "</html>",
  ].filter(Boolean);
  fs.writeFileSync(idx, lines.join("\n") + "\n", "utf8");
}

fs.writeFileSync(
  "capacitor.config.json",
  JSON.stringify(
    {
      appId: "com.bashayer.alkhair",
      appName: "بشاير الخير",
      webDir: "dist",
    },
    null,
    2
  )
);
