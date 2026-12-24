import fs from "fs";
import path from "path";

const root = process.cwd();
const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

const iconCandidates = [
  path.join(root, "public/icon.png"),
  path.join(root, "assets/icon.png"),
  path.join(root, "src/assets/icon.png"),
];
const foundIcon = iconCandidates.find((p) => fs.existsSync(p));

pkg.name = "bashayer-khair";
pkg.version = pkg.version || "1.0.0";
pkg.description = pkg.description || "Bashayer El-Khair offline retail POS and credit ledger";
pkg.author = pkg.author || "Mohamed Hamde Abdulla";
pkg.productName = "Bashayer El-Khair";
pkg.main = "electron-main.cjs";
pkg.homepage = "./";
pkg.scripts = {
  ...(pkg.scripts || {}),
  "electron:dist": "electron-builder --win nsis portable --publish never",
};

const winConfig = {
  target: [
    { target: "nsis", arch: ["x64"] },
    { target: "portable", arch: ["x64"] },
  ],
};
if (foundIcon) {
  winConfig.icon = path.relative(root, foundIcon).replace(/\\/g, "/");
}

pkg.build = {
  appId: "com.bashayer.alkhair",
  productName: "Bashayer El-Khair",
  directories: {
    output: "release-win",
  },
  files: [
    "dist/**/*",
    "electron-main.cjs",
    "package.json",
  ],
  win: winConfig,
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
  },
};

fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");

const mainCode = `const { app, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  });

  const indexPath = path.join(__dirname, "dist", "index.html");
  if (fs.existsSync(indexPath)) {
    win.loadFile(indexPath);
  } else {
    win.loadURL("data:text/html;charset=utf-8,<h3>dist/index.html not found</h3>");
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
`;

fs.writeFileSync(path.join(root, "electron-main.cjs"), mainCode, "utf8");
console.log("Prepared Electron Windows config. Version:", pkg.version, "Icon:", winConfig.icon || "default");
