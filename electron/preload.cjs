const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("bashayerDesktop", {
  isDesktop: true,
  pickBackupDir: () => ipcRenderer.invoke("pick-backup-dir"),
  writeBackup: (json) => ipcRenderer.invoke("write-backup", json),
  getBackupDir: () => ipcRenderer.invoke("get-backup-dir"),
});
