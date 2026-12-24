export type DesktopBackupResult = { ok: boolean; path?: string; error?: string };

export type BashayerDesktop = {
  isDesktop: true;
  pickBackupDir: () => Promise<string | null>;
  writeBackup: (json: string) => Promise<DesktopBackupResult>;
  getBackupDir: () => Promise<string | null>;
};

declare global {
  interface Window {
    bashayerDesktop?: BashayerDesktop;
    showDirectoryPicker?: (options?: {
      mode?: "read" | "readwrite";
    }) => Promise<FileSystemDirectoryHandle>;
  }
}

export {};
