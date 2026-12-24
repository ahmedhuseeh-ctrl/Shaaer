const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");

function configFile() {
  return path.join(app.getPath("userData"), "bashayer-desktop.json");
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configFile(), "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(next) {
  fs.mkdirSync(path.dirname(configFile()), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(next, null, 2));
}

function splash(message) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>بشاير الخير</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3ecdf;color:#1c1410;font-family:"Segoe UI",Tahoma,sans-serif}
  main{max-width:28rem;padding:2rem;text-align:center}
  h1{margin:0 0 .5rem;color:#9e1b2e;font-size:2rem}
  p{margin:0;font-size:1.15rem;line-height:1.6}
  small{display:block;margin-top:1rem;color:#6f6258}
</style></head><body><main>
  <h1>بشاير الخير</h1>
  <p id="msg">${message}</p>
  <small>لن تبقى الشاشة معلقة. إذا فشلت القراءة تُفتح الواجهة أو تظهر رسالة واضحة.</small>
</main></body></html>`;
}

function distIndex() {
  return path.join(__dirname, "..", "dist", "index.html");
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    show: true,
    backgroundColor: "#f3ecdf",
    title: "بشاير الخير",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const splashUrl = `data:text/html;charset=utf-8,${encodeURIComponent(splash("جارٍ تحميل بيانات المحل المحفوظة..."))}`;
  void win.loadURL(splashUrl);

  const safety = setTimeout(() => {
    if (win.isDestroyed()) return;
    const current = win.webContents.getURL();
    if (current.startsWith("data:")) {
      void win.webContents.executeJavaScript(
        `document.getElementById("msg").textContent = "استغرق التشغيل أطول من المهلة. أعد فتح التطبيق. لن يبقى التحميل معلّقًا بلا رسالة.";`,
      );
    }
  }, 8000);

  const index = distIndex();
  if (!fs.existsSync(index)) {
    clearTimeout(safety);
    void win.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(splash("ملفات الواجهة المحلية غير موجودة. أعد بناء النسخة الثابتة ثم افتح التطبيق."))}`,
    );
    return;
  }

  win
    .loadFile(index)
    .then(() => clearTimeout(safety))
    .catch((error) => {
      clearTimeout(safety);
      const text = `تعذّر فتح الواجهة المحلية (${error.message || "خطأ"}). البيانات المحفوظة لم تُمسَح.`;
      void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(splash(text))}`);
    });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("pick-backup-dir", async () => {
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory", "createDirectory"],
    title: "مجلد نسخ بشاير الخير",
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const cfg = readConfig();
  cfg.backupDir = result.filePaths[0];
  writeConfig(cfg);
  return cfg.backupDir;
});

ipcMain.handle("get-backup-dir", async () => readConfig().backupDir || null);

ipcMain.handle("write-backup", async (_event, json) => {
  const dir = readConfig().backupDir;
  if (!dir || typeof json !== "string") return { ok: false, error: "no-dir" };
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, "bashayer-backup.json");
    fs.writeFileSync(file, json, "utf8");
    return { ok: true, path: file };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "write" };
  }
});
