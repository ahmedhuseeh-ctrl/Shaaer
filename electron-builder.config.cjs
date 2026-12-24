/** Windows installer config. The web app does not import this file. */
module.exports = {
  appId: "com.bashayer.alkhair",
  productName: "بشاير الخير",
  directories: { output: "dist-desktop" },
  files: ["electron/**/*", "dist/**/*", "package.json"],
  extraMetadata: { main: "electron/main.cjs" },
  win: {
    target: ["nsis"],
    artifactName: "BashayerAlkhair-Setup.${ext}",
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    shortcutName: "بشاير الخير",
  },
};
