import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const root = process.cwd();
const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

const iconCandidates = [
  path.join(root, "public/icon.png"),
  path.join(root, "assets/icon.png"),
  path.join(root, "src/assets/icon.png"),
];
const foundIcon = iconCandidates.find((p) => fs.existsSync(p));

function isPngAtLeast256(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    if (buf.length < 24) return false;
    const isPng = buf.readUInt32BE(0) === 0x89504e47;
    if (!isPng) return false;
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return width >= 256 && height >= 256;
  } catch {
    return false;
  }
}

let iconForWin = null;
if (foundIcon) {
  if (isPngAtLeast256(foundIcon)) {
    iconForWin = path.relative(root, foundIcon).replace(/\\/g, "/");
  } else {
    const outPng = path.join(root, "build-icon-512.png");
    let resized = false;
    try {
      execSync(`ffmpeg -y -i "${foundIcon}" -vf "scale=512:512:flags=lanczos" "${outPng}"`, { stdio: "ignore" });
      resized = isPngAtLeast256(outPng);
    } catch {}
    if (!resized) {
      try {
        execSync(
          `python3 -c "from PIL import Image; im=Image.open('${foundIcon.replace(/\\/g, "/")}').convert('RGBA').resize((512,512)); im.save('${outPng.replace(/\\/g, "/")}')"`,
          { stdio: "ignore" }
        );
        resized = isPngAtLeast256(outPng);
      } catch {}
    }
    if (resized) {
      iconForWin = "build-icon-512.png";
    }
  }
}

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
if (iconForWin) {
  winConfig.icon = iconForWin;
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
