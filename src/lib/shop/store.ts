import { create } from "zustand";
import { cashDerived, customerBalances, metrics } from "./metrics";
import { cleanImage, round2, roundQty, uid } from "./money";
import { demoShop } from "./seed";
import { hasSaved, persist, readIdbShop, readLocal } from "./storage";
import { emptyData, type CardKey, type Customer, type InventoryLock, type Product, type ReviewEntry, type Sale, type ShopData } from "./types";

export type CartInput = { productId: string; qty: number; sellPrice: number; buyPrice: number };

export type CheckoutInput = {
  lines: CartInput[];
  method: "cash" | "credit";
  customerId?: string;
  newCustomer?: { name: string; phone: string; image: string };
  paid: number;
};

type PersistFlag = { ok: boolean; message?: string };

type ShopStore = {
  status: "boot" | "ready";
  notice: string | null;
  data: ShopData;
  boot: () => Promise<void>;
  dismissNotice: () => void;
  setShopName: (name: string) => void;
  setBackupLabel: (label: string) => void;
  addProduct: (input: Omit<Product, "id" | "createdAt" | "archived"> & { opening?: boolean }) => void;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  archiveProduct: (id: string) => void;
  receiveSupply: (input: {
    productId: string;
    qty: number;
    unitCost: number;
    supplier: string;
  }) => string | null;
  checkout: (input: CheckoutInput) => { ok: true; sale: Sale } | { ok: false; error: string };
  voidSale: (id: string) => void;
  addCustomer: (input: {
    name: string;
    phone: string;
    image: string;
    note: string;
    openingAmount?: number;
    openingNote?: string;
    openingAt?: number | null;
  }) => string | null;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  addPayment: (customerId: string, amount: number, note: string, bucket?: "opening" | "sales") => string | null;
  settleCustomer: (customerId: string, amount: number, note: string) => string | null;
  addExpense: (title: string, amount: number, note: string) => string | null;
  deleteExpense: (id: string) => void;
  adjustMachine: (nextBalance: number, note: string) => string | null;
  sellMachine: (title: string, deducted: number, collected: number) => string | null;
  resetCard: (key: CardKey) => void;
  clearOldBalances: () => void;
  setInventoryCount: (amount: number, note: string) => void;
  setInventoryLock: (lock: InventoryLock) => void;
  addReview: (entry: Omit<ReviewEntry, "id" | "createdAt">) => void;
  importData: (data: ShopData) => void;
  clearAll: () => void;
  vaultOpen: boolean;
  setVaultOpen: (open: boolean) => void;
};

let bootPromise: Promise<void> | null = null;
let edits = 0;
let timer: ReturnType<typeof setInterval> | null = null;

function warn(result: PersistFlag, set: (partial: Partial<ShopStore>) => void) {
  if (!result.ok || result.message) {
    set({ notice: result.message ?? "تعذّر الحفظ." });
  }
}

export const useShop = create<ShopStore>((set, get) => {
  function replace(next: ShopData, notice?: string | null) {
    edits += 1;
    next.lastSavedAt = Date.now();
    set({
      data: next,
      status: "ready",
      notice: notice === undefined ? get().notice : notice,
    });
    void persist(next).then((result) => warn(result, set));
  }

  function update(recipe: (draft: ShopData) => void, notice?: string | null) {
    const next = structuredClone(get().data);
    recipe(next);
    replace(next, notice);
  }

  return {
    status: "boot",
    notice: null,
    data: emptyData(),
    vaultOpen: false,
    setVaultOpen: (open) => set({ vaultOpen: open }),
    boot: () => {
      if (bootPromise) return bootPromise;
      const local = readLocal();
      if (hasSaved(local)) {
        set({ status: "ready", data: local, notice: null });
      } else {
        const preview = demoShop();
        preview.lastSavedAt = 0;
        set({ status: "ready", data: preview, notice: null });
      }
      bootPromise = (async () => {
        let idb: ShopData | null = null;
        let failed = false;
        let timedOut = false;
        try {
          const raced = await Promise.race([
            readIdbShop().then((value) => ({ kind: "data" as const, value })),
            new Promise<{ kind: "timeout" }>((resolve) => setTimeout(() => resolve({ kind: "timeout" }), 3500)),
          ]);
          if (raced.kind === "timeout") timedOut = true;
          else idb = raced.value;
        } catch {
          failed = true;
        }

        const adopt = (next: ShopData, notice: string | null) => {
          if (edits > 0) return;
          set({ data: next, notice, status: "ready" });
        };

        if (failed) {
          if (!hasSaved(local)) {
            adopt(
              stampDemo(get().data),
              "تعذرت قراءة قاعدة البيانات. فُتحت واجهة جاهزة ببيانات تجريبية.",
            );
            if (edits === 0) await persist(get().data);
          } else {
            set({ notice: "حدث خطأ أثناء قراءة قاعدة البيانات. فُتحت النسخة السريعة." });
            void persist(local);
          }
        } else if (timedOut) {
          if (hasSaved(local)) {
            set({ notice: "تأخرت قاعدة البيانات المحلية، فُتحت آخر نسخة محفوظة فورًا." });
          } else {
            set({ notice: "انتهت مهلة القراءة. الواجهة جاهزة ونُكمل البحث في الخلفية." });
          }
          void readIdbShop()
            .then(async (late) => {
              if (edits > 0) return;
              if (hasSaved(late) && late.lastSavedAt > get().data.lastSavedAt) {
                set({ data: late, notice: "تم العثور على بيانات المحل المحفوظة." });
                return;
              }
              if (!hasSaved(late) && !hasSaved(local) && edits === 0) {
                const demo = stampDemo(get().data);
                set({ data: demo, notice: "لا توجد بيانات محفوظة. فُتح محل تجريبي ويمكن مسحه من الإعدادات." });
                await persist(demo);
              }
            })
            .catch(() => undefined);
        } else if (hasSaved(idb) && (!hasSaved(local) || idb.lastSavedAt > local.lastSavedAt)) {
          adopt(idb, null);
        } else if (hasSaved(local)) {
          void persist(local);
        } else {
          const demo = stampDemo(get().data);
          adopt(demo, null);
          if (edits === 0) await persist(get().data);
        }

        if (!timer) {
          timer = setInterval(() => {
            if (get().status !== "ready") return;
            const next = structuredClone(get().data);
            next.lastSavedAt = Date.now();
            set({ data: next });
            void persist(next).then((result) => warn(result, set));
          }, 180_000);
        }
      })();
      return bootPromise;
    },
    dismissNotice: () => set({ notice: null }),
    setShopName: (name) =>
      update((d) => {
        const trimmed = name.trim();
        if (trimmed) d.shopName = trimmed.slice(0, 40);
      }),
    setBackupLabel: (label) =>
      update((d) => {
        d.backupDirLabel = label.slice(0, 180);
      }),
    addProduct: (input) =>
      update((d) => {
        const product: Product = {
          id: uid(),
          name: input.name.trim(),
          category: input.category.trim() || "أخرى",
          barcode: input.barcode.trim(),
          buyPrice: round2(Math.max(0, input.buyPrice)),
          sellPrice: round2(Math.max(0, input.sellPrice)),
          qty: roundQty(Math.max(0, input.qty)),
          minQty: roundQty(Math.max(0, input.minQty)),
          image: cleanImage(input.image),
          unit: input.unit.trim() || "قطعة",
          archived: false,
          createdAt: Date.now(),
        };
        d.products.unshift(product);
        if (product.qty > 0) {
          d.supplies.unshift({
            id: uid(),
            productId: product.id,
            productName: product.name,
            qty: product.qty,
            unitCost: product.buyPrice,
            total: round2(product.qty * product.buyPrice),
            supplier: "رصيد افتتاحي",
            createdAt: Date.now(),
          });
        }
      }),
    updateProduct: (id, patch) =>
      update((d) => {
        const product = d.products.find((p) => p.id === id);
        if (!product) return;
        if (patch.name !== undefined) product.name = patch.name.trim() || product.name;
        if (patch.category !== undefined) product.category = patch.category.trim() || "أخرى";
        if (patch.barcode !== undefined) product.barcode = patch.barcode.trim();
        if (patch.buyPrice !== undefined) product.buyPrice = round2(Math.max(0, patch.buyPrice));
        if (patch.sellPrice !== undefined) product.sellPrice = round2(Math.max(0, patch.sellPrice));
        if (patch.qty !== undefined) product.qty = roundQty(Math.max(0, patch.qty));
        if (patch.minQty !== undefined) product.minQty = roundQty(Math.max(0, patch.minQty));
        if (patch.unit !== undefined) product.unit = patch.unit.trim() || "قطعة";
        if (patch.image !== undefined) product.image = cleanImage(patch.image);
        if (patch.archived !== undefined) product.archived = patch.archived;
      }),
    archiveProduct: (id) =>
      update((d) => {
        const product = d.products.find((p) => p.id === id);
        if (product) product.archived = true;
      }),
    receiveSupply: ({ productId, qty, unitCost, supplier }) => {
      if (qty <= 0) return "أدخل كمية التوريد.";
      if (unitCost < 0) return "سعر الشراء غير صالح.";
      let missing = false;
      update((d) => {
        const product = d.products.find((p) => p.id === productId && !p.archived);
        if (!product) {
          missing = true;
          return;
        }
        const add = roundQty(qty);
        const cost = round2(unitCost);
        const oldQty = product.qty;
        product.qty = roundQty(oldQty + add);
        if (product.qty > 0) {
          product.buyPrice =
            oldQty > 0 ? round2((oldQty * product.buyPrice + add * cost) / product.qty) : cost;
        }
        d.supplies.unshift({
          id: uid(),
          productId: product.id,
          productName: product.name,
          qty: add,
          unitCost: cost,
          total: round2(add * cost),
          supplier: supplier.trim().slice(0, 80),
          createdAt: Date.now(),
        });
      });
      return missing ? "الصنف غير موجود." : null;
    },
    checkout: (input) => {
      const draft = structuredClone(get().data);
      const built = buildSale(draft, input);
      if (!built.ok) return built;
      replace(draft);
      return built;
    },
    voidSale: (id) =>
      update((d) => {
        const sale = d.sales.find((s) => s.id === id);
        if (!sale || sale.voided) return;
        sale.voided = true;
        for (const line of sale.lines) {
          const product = d.products.find((p) => p.id === line.productId);
          if (product) product.qty = roundQty(product.qty + line.qty);
        }
      }),
    addCustomer: (input) => {
      const name = input.name.trim();
      if (!name) return null;
      const id = uid();
      update((d) => {
        d.customers.unshift({
          id,
          name,
          phone: input.phone.trim(),
          image: cleanImage(input.image),
          note: input.note.trim().slice(0, 200),
          createdAt: Date.now(),
          openingAmount: round2(Math.max(0, input.openingAmount ?? 0)),
          openingNote: (input.openingNote ?? "").trim().slice(0, 200),
          openingAt: input.openingAt && input.openingAt > 0 ? input.openingAt : null,
        });
      });
      return id;
    },
    updateCustomer: (id, patch) =>
      update((d) => {
        const customer = d.customers.find((c) => c.id === id);
        if (!customer) return;
        if (patch.name !== undefined && patch.name.trim()) customer.name = patch.name.trim();
        if (patch.phone !== undefined) customer.phone = patch.phone.trim();
        if (patch.note !== undefined) customer.note = patch.note.trim().slice(0, 200);
        if (patch.image !== undefined) customer.image = cleanImage(patch.image);
        if (patch.openingAmount !== undefined) customer.openingAmount = round2(Math.max(0, patch.openingAmount));
        if (patch.openingNote !== undefined) customer.openingNote = patch.openingNote.trim().slice(0, 200);
        if (patch.openingAt !== undefined) customer.openingAt = patch.openingAt && patch.openingAt > 0 ? patch.openingAt : null;
      }),
    addPayment: (customerId, amount, note, bucket = "sales") => {
      const value = round2(amount);
      if (value <= 0) return "أدخل مبلغ الدفعة.";
      const row = customerBalances(get().data).find((item) => item.customer.id === customerId);
      if (!row) return "العميل غير موجود.";
      const due = bucket === "opening" ? row.openingDue : Math.max(0, row.salesDue);
      if (due <= 0) return bucket === "opening" ? "لا يوجد رصيد قديم متبقٍ." : "لا توجد فواتير آجل مستحقة.";
      if (value - due > 0.009) return "المبلغ أكبر من المستحق في هذا البند.";
      update((d) => {
        d.payments.unshift({
          id: uid(),
          customerId,
          amount: value,
          note: note.trim().slice(0, 200),
          createdAt: Date.now(),
          bucket,
        });
      });
      return null;
    },
    settleCustomer: (customerId, amount, note) => {
      const value = round2(amount);
      if (value <= 0) return "أدخل مبلغ الدفعة.";
      const row = customerBalances(get().data).find((item) => item.customer.id === customerId);
      if (!row) return "العميل غير موجود.";
      const due = round2(Math.max(0, row.balance));
      if (due <= 0) return "لا يوجد مستحق على العميل.";
      if (value - due > 0.009) return "المبلغ أكبر من إجمالي المستحق.";
      const openingPart = round2(Math.min(value, row.openingDue));
      const salesPart = round2(value - openingPart);
      const text = note.trim().slice(0, 200);
      update((d) => {
        if (openingPart > 0) {
          d.payments.unshift({
            id: uid(),
            customerId,
            amount: openingPart,
            note: text || "تسوية رصيد قديم",
            createdAt: Date.now(),
            bucket: "opening",
          });
        }
        if (salesPart > 0) {
          d.payments.unshift({
            id: uid(),
            customerId,
            amount: salesPart,
            note: text,
            createdAt: Date.now(),
            bucket: "sales",
          });
        }
      });
      return null;
    },
    addExpense: (title, amount, note) => {
      const name = title.trim();
      const value = round2(amount);
      if (!name) return "اكتب وصف المصروف.";
      if (value <= 0) return "أدخل مبلغ المصروف.";
      update((d) => {
        d.expenses.unshift({
          id: uid(),
          title: name.slice(0, 80),
          amount: value,
          note: note.trim().slice(0, 200),
          createdAt: Date.now(),
        });
      });
      return null;
    },
    deleteExpense: (id) =>
      update((d) => {
        d.expenses = d.expenses.filter((e) => e.id !== id);
      }),
    adjustMachine: (nextBalance, note) => {
      if (!Number.isFinite(nextBalance)) return "الرصيد غير صالح.";
      update((d) => {
        const next = round2(nextBalance);
        d.machineTx.unshift({
          id: uid(),
          kind: "adjust",
          title: note.trim().slice(0, 80) || "تعديل رصيد",
          deducted: round2(d.machineBalance - next),
          collected: 0,
          commission: 0,
          balanceAfter: next,
          createdAt: Date.now(),
        });
        d.machineBalance = next;
      });
      return null;
    },
    sellMachine: (title, deducted, collected) => {
      const name = title.trim();
      if (!name) return "اكتب الخدمة المباعة.";
      if (deducted < 0 || collected < 0) return "المبالغ لا تكون سالبة.";
      update((d) => {
        const take = round2(deducted);
        const cash = round2(collected);
        const balance = round2(d.machineBalance - take);
        d.machineBalance = balance;
        d.machineTx.unshift({
          id: uid(),
          kind: "sale",
          title: name.slice(0, 80),
          deducted: take,
          collected: cash,
          commission: round2(cash - take),
          balanceAfter: balance,
          createdAt: Date.now(),
        });
      });
      return null;
    },
    resetCard: (key) =>
      update((d) => {
        const m = metrics(d);
        if (key === "profit") d.baselines.profit = m.lifetimeProfit;
        if (key === "expenses") d.baselines.expenses = m.lifetimeExpenses;
        if (key === "supplies") d.baselines.supplies = m.lifetimeSupplies;
        if (key === "payments") {
          d.baselines.collected = m.lifetimeCollected;
          d.baselines.net = m.lifetimeNet;
        }
        if (key === "credit") d.baselines.credit = m.debt;
        d.resetAt[key] = Date.now();
      }),
    clearOldBalances: () =>
      update((d) => {
        for (const customer of d.customers) {
          const paid = round2(
            d.payments
              .filter((p) => p.customerId === customer.id && p.bucket === "opening")
              .reduce((sum, p) => sum + p.amount, 0),
          );
          customer.openingAmount = paid;
        }
      }),
    setInventoryCount: (amount, note) =>
      update((d) => {
        d.inventoryCount = {
          manual: true,
          amount: round2(amount),
          note: note.trim().slice(0, 200),
          updatedAt: Date.now(),
          anchor: cashDerived(d),
        };
      }),
    setInventoryLock: (lock) =>
      update((d) => {
        d.inventoryLock = { v: 1, salt: lock.salt, hash: lock.hash };
      }),
    addReview: (entry) =>
      update((d) => {
        d.reviews.unshift({ ...entry, id: uid(), createdAt: Date.now() });
      }),
    importData: (data) => {
      const next = structuredClone(data);
      next.demo = false;
      replace(next, "تم استيراد النسخة وظهرت البيانات فورًا.");
    },
    clearAll: () => {
      const name = get().data.shopName;
      const fresh = emptyData();
      fresh.shopName = name;
      replace(fresh, "تم مسح بيانات هذا الجهاز. الواجهة جاهزة من جديد.");
    },
  };
});

function stampDemo(data: ShopData): ShopData {
  const next = structuredClone(data);
  next.lastSavedAt = Date.now();
  next.demo = true;
  return next;
}

function buildSale(d: ShopData, input: CheckoutInput): { ok: true; sale: Sale } | { ok: false; error: string } {
  if (input.lines.length === 0) return { ok: false, error: "السلة فارغة." };
  const lines = [];
  for (const line of input.lines) {
    const product = d.products.find((p) => p.id === line.productId && !p.archived);
    if (!product) return { ok: false, error: "صنف في السلة لم يعد متاحًا." };
    const qty = roundQty(line.qty);
    if (qty <= 0) return { ok: false, error: "كمية غير صالحة." };
    if (product.qty + 1e-9 < qty) return { ok: false, error: `الكمية غير كافية: ${product.name}` };
    lines.push({ product, qty, sellPrice: round2(line.sellPrice), buyPrice: round2(line.buyPrice) });
  }
  let customerId = input.customerId ?? "";
  let customerName = "";
  if (input.method === "credit") {
    if (input.newCustomer?.name.trim()) {
      customerId = uid();
      customerName = input.newCustomer.name.trim();
      d.customers.unshift({
        id: customerId,
        name: customerName,
        phone: input.newCustomer.phone.trim(),
        image: cleanImage(input.newCustomer.image),
        note: "",
        createdAt: Date.now(),
        openingAmount: 0,
        openingNote: "",
        openingAt: null,
      });
    } else {
      const customer = d.customers.find((c) => c.id === customerId);
      if (!customer) return { ok: false, error: "اختر عميل الآجل أو أضف اسمه." };
      customerName = customer.name;
    }
  }
  const total = round2(lines.reduce((sum, line) => sum + line.sellPrice * line.qty, 0));
  const cost = round2(lines.reduce((sum, line) => sum + line.buyPrice * line.qty, 0));
  let paid = input.method === "cash" ? total : round2(input.paid);
  if (paid < 0 || paid - total > 0.009) return { ok: false, error: "المبلغ المدفوع غير صالح." };
  if (input.method === "cash") paid = total;
  for (const line of lines) line.product.qty = roundQty(line.product.qty - line.qty);
  const sale: Sale = {
    id: uid(),
    number: d.nextInvoice,
    lines: lines.map((line) => ({
      productId: line.product.id,
      name: line.product.name,
      qty: line.qty,
      sellPrice: line.sellPrice,
      buyPrice: line.buyPrice,
      image: line.product.image,
      unit: line.product.unit,
    })),
    total,
    cost,
    profit: round2(total - cost),
    method: input.method,
    customerId: input.method === "credit" ? customerId : "",
    customerName: input.method === "credit" ? customerName : "",
    paid,
    createdAt: Date.now(),
    voided: false,
  };
  d.sales.unshift(sale);
  d.nextInvoice += 1;
  if (!d.firstSaleAt) d.firstSaleAt = sale.createdAt;
  return { ok: true, sale };
}
