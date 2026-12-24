import { publicFile } from "./access";
import { cleanImage, uid } from "./money";
import {
  EMPTY_BASELINES,
  EMPTY_COUNT,
  type CreditPayment,
  type Customer,
  type Expense,
  type InventoryLock,
  type MachineTx,
  type Product,
  type ReviewEntry,
  type Sale,
  type ShopData,
  type Supply,
  emptyData,
} from "./types";

const LOCAL_KEY = "bashayer.alkhair.v1";
const DB_NAME = "bashayer-alkhair";
const STORE = "kv";
const SHOP_KEY = "shop";
const HANDLE_KEY = "backup-handle";
const BACKUP_FILE = "bashayer-backup.json";

type DirHandle = FileSystemDirectoryHandle & {
  queryPermission?: (desc: { mode: "readwrite" }) => Promise<PermissionState>;
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("no-idb"));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error("idb"));
    };
  });
  return dbPromise;
}

function idbGet<T>(key: string): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(key);
        req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error("idb-get"));
      }),
  );
}

function idbSet(key: string, value: unknown): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("idb-set"));
      }),
  );
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function hasSaved(data: ShopData | null): data is ShopData {
  return !!data && data.lastSavedAt > 0;
}

export function readLocal(): ShopData | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    return parseBackup(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export async function readIdbShop(): Promise<ShopData | null> {
  const raw = await idbGet<unknown>(SHOP_KEY);
  return parseBackup(raw);
}

async function writeFolderCopy(data: ShopData): Promise<void> {
  try {
    if (window.bashayerDesktop) {
      await window.bashayerDesktop.writeBackup(JSON.stringify(data));
      return;
    }
    const handle = await idbGet<DirHandle>(HANDLE_KEY);
    if (!handle?.getFileHandle) return;
    if (handle.queryPermission) {
      const perm = await handle.queryPermission({ mode: "readwrite" });
      if (perm !== "granted") return;
    }
    const file = await handle.getFileHandle(BACKUP_FILE, { create: true });
    const writable = await file.createWritable();
    await writable.write(JSON.stringify(data));
    await writable.close();
  } catch {
    /* folder copy is best-effort; the local copy already landed */
  }
}

export async function persist(data: ShopData): Promise<{ ok: boolean; message?: string }> {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
  } catch {
    return { ok: false, message: "تعذّر الحفظ في المساحة السريعة للجهاز." };
  }
  try {
    await idbSet(SHOP_KEY, data);
  } catch {
    return { ok: false, message: "حُفظت النسخة السريعة، وتعذّر تحديث قاعدة البيانات المحلية." };
  }
  await writeFolderCopy(data);
  return { ok: true };
}

export function parseBackup(input: unknown): ShopData | null {
  if (!isRecord(input)) return null;
  const raw = input;
  if (!Array.isArray(raw.products) && !Array.isArray(raw.customers) && !Array.isArray(raw.sales)) return null;
  const base = emptyData();
  const products = Array.isArray(raw.products) ? raw.products.filter(isRecord).map(asProduct) : [];
  const customers = Array.isArray(raw.customers) ? raw.customers.filter(isRecord).map(asCustomer) : [];
  const resetRaw = isRecord(raw.resetAt) ? raw.resetAt : {};
  const baselines = isRecord(raw.baselines) ? { ...EMPTY_BASELINES, ...nums(raw.baselines) } : base.baselines;
  return {
    version: 1,
    shopName: str(raw.shopName).trim() || base.shopName,
    products,
    customers,
    sales: Array.isArray(raw.sales) ? raw.sales.filter(isRecord).map(asSale) : [],
    payments: Array.isArray(raw.payments) ? raw.payments.filter(isRecord).map(asPayment) : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses.filter(isRecord).map(asExpense) : [],
    supplies: Array.isArray(raw.supplies) ? raw.supplies.filter(isRecord).map(asSupply) : [],
    machineTx: Array.isArray(raw.machineTx) ? raw.machineTx.filter(isRecord).map(asMachine) : [],
    reviews: Array.isArray(raw.reviews) ? raw.reviews.filter(isRecord).map(asReview) : [],
    machineBalance: num(raw.machineBalance),
    firstSaleAt: typeof raw.firstSaleAt === "number" ? raw.firstSaleAt : null,
    baselines,
    resetAt: {
      profit: stamp(resetRaw.profit),
      expenses: stamp(resetRaw.expenses),
      supplies: stamp(resetRaw.supplies),
      payments: stamp(resetRaw.payments),
      credit: stamp(resetRaw.credit),
    },
    inventoryCount: asCount(raw.inventoryCount),
    inventoryLock: asLock(raw.inventoryLock),
    nextInvoice: Math.max(1, Math.floor(num(raw.nextInvoice) || 1)),
    lastSavedAt: num(raw.lastSavedAt),
    backupDirLabel: str(raw.backupDirLabel),
    demo: Boolean(raw.demo),
  };
}

function nums(o: Record<string, unknown>): Partial<ShopData["baselines"]> {
  return {
    profit: num(o.profit),
    expenses: num(o.expenses),
    supplies: num(o.supplies),
    collected: num(o.collected),
    net: num(o.net),
    credit: num(o.credit),
  };
}

function stamp(v: unknown): number | null {
  return typeof v === "number" && v > 0 ? v : null;
}

function asCount(raw: unknown): ShopData["inventoryCount"] {
  if (!isRecord(raw)) return { ...EMPTY_COUNT };
  const hasAnchor = typeof raw.anchor === "number";
  return {
    manual: Boolean(raw.manual) && hasAnchor,
    amount: num(raw.amount),
    note: str(raw.note).slice(0, 200),
    updatedAt: typeof raw.updatedAt === "number" && raw.updatedAt > 0 ? raw.updatedAt : null,
    anchor: hasAnchor ? num(raw.anchor) : 0,
  };
}

function asLock(raw: unknown): InventoryLock | null {
  if (!isRecord(raw)) return null;
  const salt = str(raw.salt).toLowerCase();
  const hash = str(raw.hash).toLowerCase();
  if (!/^[0-9a-f]{16,128}$/.test(salt) || !/^[0-9a-f]{32,128}$/.test(hash)) return null;
  return { v: 1, salt, hash };
}

function asProduct(p: Record<string, unknown>): Product {
  return {
    id: str(p.id) || uid(),
    name: str(p.name).trim() || "صنف",
    category: str(p.category).trim() || "أخرى",
    barcode: str(p.barcode),
    buyPrice: Math.max(0, num(p.buyPrice)),
    sellPrice: Math.max(0, num(p.sellPrice)),
    qty: num(p.qty),
    minQty: Math.max(0, num(p.minQty)),
    image: cleanImage(p.image),
    unit: str(p.unit).trim() || "قطعة",
    archived: Boolean(p.archived),
    createdAt: num(p.createdAt) || Date.now(),
  };
}

function asCustomer(p: Record<string, unknown>): Customer {
  return {
    id: str(p.id) || uid(),
    name: str(p.name).trim() || "عميل",
    phone: str(p.phone),
    image: cleanImage(p.image),
    note: str(p.note).slice(0, 200),
    createdAt: num(p.createdAt) || Date.now(),
    openingAmount: Math.max(0, num(p.openingAmount)),
    openingNote: str(p.openingNote).slice(0, 200),
    openingAt: typeof p.openingAt === "number" && p.openingAt > 0 ? p.openingAt : null,
  };
}

function asSale(p: Record<string, unknown>): Sale {
  const lines = Array.isArray(p.lines) ? p.lines.filter(isRecord) : [];
  return {
    id: str(p.id) || uid(),
    number: Math.max(1, Math.floor(num(p.number) || 1)),
    lines: lines.map((line) => ({
      productId: str(line.productId),
      name: str(line.name) || "صنف",
      qty: Math.max(0, num(line.qty)),
      sellPrice: num(line.sellPrice),
      buyPrice: num(line.buyPrice),
      image: cleanImage(line.image),
      unit: str(line.unit) || "قطعة",
    })),
    total: num(p.total),
    cost: num(p.cost),
    profit: num(p.profit),
    method: p.method === "credit" ? "credit" : "cash",
    customerId: str(p.customerId),
    customerName: str(p.customerName),
    paid: num(p.paid),
    createdAt: num(p.createdAt) || Date.now(),
    voided: Boolean(p.voided),
  };
}

function asPayment(p: Record<string, unknown>): CreditPayment {
  return {
    id: str(p.id) || uid(),
    customerId: str(p.customerId),
    amount: Math.max(0, num(p.amount)),
    note: str(p.note).slice(0, 200),
    createdAt: num(p.createdAt) || Date.now(),
    bucket: p.bucket === "opening" ? "opening" : "sales",
  };
}

function asExpense(p: Record<string, unknown>): Expense {
  return {
    id: str(p.id) || uid(),
    title: str(p.title).trim() || "مصروف",
    amount: Math.max(0, num(p.amount)),
    note: str(p.note).slice(0, 200),
    createdAt: num(p.createdAt) || Date.now(),
  };
}

function asSupply(p: Record<string, unknown>): Supply {
  return {
    id: str(p.id) || uid(),
    productId: str(p.productId),
    productName: str(p.productName) || "صنف",
    qty: Math.max(0, num(p.qty)),
    unitCost: Math.max(0, num(p.unitCost)),
    total: Math.max(0, num(p.total)),
    supplier: str(p.supplier).slice(0, 80),
    createdAt: num(p.createdAt) || Date.now(),
  };
}

function asMachine(p: Record<string, unknown>): MachineTx {
  return {
    id: str(p.id) || uid(),
    kind: p.kind === "sale" ? "sale" : "adjust",
    title: str(p.title).slice(0, 80) || "حركة",
    deducted: num(p.deducted),
    collected: num(p.collected),
    commission: num(p.commission),
    balanceAfter: num(p.balanceAfter),
    createdAt: num(p.createdAt) || Date.now(),
  };
}

function asReview(p: Record<string, unknown>): ReviewEntry {
  const checks = Array.isArray(p.checks) ? p.checks.filter(isRecord) : [];
  const stars = Array.isArray(p.stars) ? p.stars.filter(isRecord) : [];
  return {
    id: str(p.id) || uid(),
    createdAt: num(p.createdAt) || Date.now(),
    checks: checks.map((item) => ({ id: str(item.id), yes: Boolean(item.yes) })),
    stars: stars.map((item) => ({ id: str(item.id), value: Math.max(0, Math.min(5, num(item.value))) })),
    note: str(p.note).slice(0, 500),
  };
}

export async function chooseBackupFolder(): Promise<string | null> {
  if (window.bashayerDesktop) return window.bashayerDesktop.pickBackupDir();
  if (!window.showDirectoryPicker) return null;
  const handle = await window.showDirectoryPicker({ mode: "readwrite" });
  await idbSet(HANDLE_KEY, handle);
  await handle.getFileHandle(BACKUP_FILE, { create: true });
  return handle.name;
}

export function downloadBackup(data: ShopData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = `bashayer-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function requestKeepStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function registerSw(): void {
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol === "file:") return;
  const native = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (native?.isNativePlatform?.()) return;
  void navigator.serviceWorker.register(publicFile("sw.js")).catch(() => undefined);
}
