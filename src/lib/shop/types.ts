export const DATA_VERSION = 1;

export type Product = {
  id: string;
  name: string;
  category: string;
  barcode: string;
  buyPrice: number;
  sellPrice: number;
  qty: number;
  minQty: number;
  image: string;
  unit: string;
  archived: boolean;
  createdAt: number;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  image: string;
  note: string;
  createdAt: number;
  /** Carried debt from before the app. Not a new sale. */
  openingAmount: number;
  openingNote: string;
  openingAt: number | null;
};

export type SaleLine = {
  productId: string;
  name: string;
  qty: number;
  sellPrice: number;
  buyPrice: number;
  image: string;
  unit: string;
};

export type Sale = {
  id: string;
  number: number;
  lines: SaleLine[];
  total: number;
  cost: number;
  profit: number;
  method: "cash" | "credit";
  customerId: string;
  customerName: string;
  paid: number;
  createdAt: number;
  voided: boolean;
};

export type CreditPayment = {
  id: string;
  customerId: string;
  amount: number;
  note: string;
  createdAt: number;
  /** `opening` settles carried debt. `sales` settles in-app credit invoices. */
  bucket: "opening" | "sales";
};

export type Expense = {
  id: string;
  title: string;
  amount: number;
  note: string;
  createdAt: number;
};

export type Supply = {
  id: string;
  productId: string;
  productName: string;
  qty: number;
  unitCost: number;
  total: number;
  supplier: string;
  createdAt: number;
};

export type MachineTx = {
  id: string;
  kind: "sale" | "adjust";
  title: string;
  deducted: number;
  collected: number;
  commission: number;
  balanceAfter: number;
  createdAt: number;
};

export type ReviewEntry = {
  id: string;
  createdAt: number;
  checks: { id: string; yes: boolean }[];
  stars: { id: string; value: number }[];
  note: string;
};

/** Card counters subtract these snapshots so each reset is independent. */
export type Baselines = {
  profit: number;
  expenses: number;
  supplies: number;
  collected: number;
  net: number;
  credit: number;
};

export type ResetAt = {
  profit: number | null;
  expenses: number | null;
  supplies: number | null;
  payments: number | null;
  credit: number | null;
};

export type CardKey = keyof ResetAt;

/** Manual cash-drawer correction. Later sales, collections and purchases still move from this figure. */
export type InventoryCount = {
  manual: boolean;
  amount: number;
  note: string;
  updatedAt: number | null;
  /** Derived cash at the moment of the manual correction. */
  anchor: number;
};

/** PBKDF2 hash only. Never store the password itself. */
export type InventoryLock = {
  v: 1;
  salt: string;
  hash: string;
};

export const EMPTY_COUNT: InventoryCount = {
  manual: false,
  amount: 0,
  note: "",
  updatedAt: null,
  anchor: 0,
};

export type ShopData = {
  version: number;
  shopName: string;
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  payments: CreditPayment[];
  expenses: Expense[];
  supplies: Supply[];
  machineBalance: number;
  machineTx: MachineTx[];
  reviews: ReviewEntry[];
  firstSaleAt: number | null;
  baselines: Baselines;
  resetAt: ResetAt;
  inventoryCount: InventoryCount;
  inventoryLock: InventoryLock | null;
  nextInvoice: number;
  lastSavedAt: number;
  backupDirLabel: string;
  demo: boolean;
};

export const EMPTY_BASELINES: Baselines = {
  profit: 0,
  expenses: 0,
  supplies: 0,
  collected: 0,
  net: 0,
  credit: 0,
};

export const EMPTY_RESET: ResetAt = {
  profit: null,
  expenses: null,
  supplies: null,
  payments: null,
  credit: null,
};

export function emptyData(): ShopData {
  return {
    version: DATA_VERSION,
    shopName: "بشاير الخير",
    products: [],
    customers: [],
    sales: [],
    payments: [],
    expenses: [],
    supplies: [],
    machineBalance: 0,
    machineTx: [],
    reviews: [],
    firstSaleAt: null,
    baselines: { ...EMPTY_BASELINES },
    resetAt: { ...EMPTY_RESET },
    inventoryCount: { ...EMPTY_COUNT },
    inventoryLock: null,
    nextInvoice: 1,
    lastSavedAt: 0,
    backupDirLabel: "",
    demo: false,
  };
}
