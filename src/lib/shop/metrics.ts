import type { Customer, ShopData } from "./types";
import { calendarDaysBetween, cairoDayKey, formatDay, round2 } from "./money";

export type CustomerBalance = {
  customer: Customer;
  balance: number;
  openingOriginal: number;
  openingPaid: number;
  openingDue: number;
  salesCharges: number;
  salesPaid: number;
  salesDue: number;
  purchases: number;
};

export function customerBalances(data: ShopData): CustomerBalance[] {
  return data.customers.map((customer) => {
    const openingOriginal = round2(Math.max(0, customer.openingAmount || 0));
    const openingPaid = round2(
      data.payments
        .filter((p) => p.customerId === customer.id && p.bucket === "opening")
        .reduce((sum, p) => sum + p.amount, 0),
    );
    const salesPaid = round2(
      data.payments
        .filter((p) => p.customerId === customer.id && p.bucket !== "opening")
        .reduce((sum, p) => sum + p.amount, 0),
    );
    const grossSales = round2(
      data.sales
        .filter((s) => !s.voided && s.method === "credit" && s.customerId === customer.id)
        .reduce((sum, s) => sum + s.total, 0),
    );
    const salesCharges = round2(
      data.sales
        .filter((s) => !s.voided && s.method === "credit" && s.customerId === customer.id)
        .reduce((sum, s) => sum + (s.total - s.paid), 0),
    );
    const openingDue = round2(Math.max(0, openingOriginal - openingPaid));
    const salesDue = round2(salesCharges - salesPaid);
    return {
      customer,
      openingOriginal,
      openingPaid,
      openingDue,
      salesCharges,
      salesPaid,
      salesDue,
      purchases: round2(openingOriginal + grossSales),
      balance: round2(openingDue + salesDue),
    };
  });
}

export function stockSellValue(data: ShopData): number {
  return round2(
    data.products.filter((p) => !p.archived).reduce((sum, p) => sum + p.qty * p.sellPrice, 0),
  );
}

export function lifetimeSalesTotal(data: ShopData): number {
  return round2(data.sales.filter((s) => !s.voided).reduce((sum, s) => sum + s.total, 0));
}

export function stockCost(data: ShopData): number {
  return round2(
    data.products.filter((p) => !p.archived).reduce((sum, p) => sum + p.qty * p.buyPrice, 0),
  );
}

export function cashDerived(data: ShopData): number {
  const sales = data.sales.filter((s) => !s.voided);
  const machineSales = data.machineTx.filter((t) => t.kind === "sale");
  const cash = sales.filter((s) => s.method === "cash").reduce((sum, s) => sum + s.total, 0);
  const creditNow = sales.filter((s) => s.method === "credit").reduce((sum, s) => sum + s.paid, 0);
  const later = data.payments.reduce((sum, p) => sum + p.amount, 0);
  const machineCollected = machineSales.reduce((sum, t) => sum + t.collected, 0);
  const expenses = data.expenses.reduce((sum, e) => sum + e.amount, 0);
  const supplies = data.supplies.reduce((sum, s) => sum + s.total, 0);
  return round2(cash + creditNow + later + machineCollected - expenses - supplies);
}

/** Actual drawer cash. A passworded correction stays the base; later movements still apply. */
export function cashOnHand(data: ShopData): number {
  const derived = cashDerived(data);
  const count = data.inventoryCount;
  if (!count?.manual) return derived;
  return round2(count.amount + derived - count.anchor);
}

export function inventoryFigure(data: ShopData): number {
  return cashOnHand(data);
}

export type DayProfit = { day: string; label: string; profit: number };

/** Goods profit only (not machine). Today stands alone; older days stay listed. */
export function goodsProfitArchive(data: ShopData, now = Date.now()): { today: number; past: DayProfit[] } {
  const today = cairoDayKey(now);
  const byDay = new Map<string, number>();
  for (const sale of data.sales) {
    if (sale.voided) continue;
    const day = cairoDayKey(sale.createdAt);
    byDay.set(day, round2((byDay.get(day) ?? 0) + sale.profit));
  }
  const past = [...byDay.entries()]
    .filter(([day]) => day < today)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([day, profit]) => {
      const [y, m, d] = day.split("-").map(Number);
      return { day, label: formatDay(Date.UTC(y!, m! - 1, d!, 12)), profit };
    });
  return { today: round2(byDay.get(today) ?? 0), past };
}

export function customerBalance(data: ShopData, id: string): number {
  return customerBalances(data).find((c) => c.customer.id === id)?.balance ?? 0;
}

export type ShopMetrics = {
  lifetimeProfit: number;
  lifetimeExpenses: number;
  lifetimeSupplies: number;
  lifetimeCollected: number;
  lifetimeNet: number;
  debt: number;
  profit: number;
  expenses: number;
  supplies: number;
  collected: number;
  net: number;
  creditGap: number;
  sellValue: number;
  liquidity: number;
  salesAll: number;
  shopTotal: number;
  todayIn: number;
  todaySales: number;
  todayProfit: number;
};

export function metrics(data: ShopData): ShopMetrics {
  const sales = data.sales.filter((s) => !s.voided);
  const machineSales = data.machineTx.filter((t) => t.kind === "sale");
  const lifetimeProfit = round2(
    sales.reduce((sum, s) => sum + s.profit, 0) +
      machineSales.reduce((sum, t) => sum + t.commission, 0),
  );
  const lifetimeExpenses = round2(data.expenses.reduce((sum, e) => sum + e.amount, 0));
  const lifetimeSupplies = round2(data.supplies.reduce((sum, s) => sum + s.total, 0));
  const cash = sales.filter((s) => s.method === "cash").reduce((sum, s) => sum + s.total, 0);
  const creditNow = sales.filter((s) => s.method === "credit").reduce((sum, s) => sum + s.paid, 0);
  const later = data.payments.reduce((sum, p) => sum + p.amount, 0);
  const machineCollected = machineSales.reduce((sum, t) => sum + t.collected, 0);
  const lifetimeCollected = round2(cash + creditNow + later + machineCollected);
  const lifetimeNet = round2(lifetimeProfit - lifetimeExpenses);
  const debt = round2(
    customerBalances(data).reduce((sum, c) => sum + Math.max(0, c.balance), 0),
  );
  const sellValue = stockSellValue(data);
  const liquidity = cashOnHand(data);
  const salesAll = lifetimeSalesTotal(data);
  const today = cairoDayKey(Date.now());
  const todaySalesRows = sales.filter((s) => cairoDayKey(s.createdAt) === today);
  const todayIn = round2(
    todaySalesRows.filter((s) => s.method === "cash").reduce((sum, s) => sum + s.total, 0) +
      todaySalesRows.filter((s) => s.method === "credit").reduce((sum, s) => sum + s.paid, 0) +
      data.payments.filter((p) => cairoDayKey(p.createdAt) === today).reduce((sum, p) => sum + p.amount, 0) +
      machineSales.filter((t) => cairoDayKey(t.createdAt) === today).reduce((sum, t) => sum + t.collected, 0),
  );
  const todaySales = round2(todaySalesRows.reduce((sum, s) => sum + s.total, 0));
  const todayProfit = round2(
    todaySalesRows.reduce((sum, s) => sum + s.profit, 0) +
      machineSales.filter((t) => cairoDayKey(t.createdAt) === today).reduce((sum, t) => sum + t.commission, 0),
  );
  const b = data.baselines;
  return {
    lifetimeProfit,
    lifetimeExpenses,
    lifetimeSupplies,
    lifetimeCollected,
    lifetimeNet,
    debt,
    profit: round2(lifetimeProfit - b.profit),
    expenses: round2(lifetimeExpenses - b.expenses),
    supplies: round2(lifetimeSupplies - b.supplies),
    collected: round2(lifetimeCollected - b.collected),
    net: round2(lifetimeNet - b.net),
    creditGap: round2(debt - b.credit),
    sellValue,
    liquidity,
    salesAll,
    shopTotal: round2(sellValue + liquidity + debt),
    todayIn,
    todaySales,
    todayProfit,
  };
}

export type ReviewStatus = {
  open: boolean;
  passed: number;
  left: number;
  unlockLabel: string | null;
};

export function reviewStatus(firstSaleAt: number | null, now = Date.now()): ReviewStatus {
  if (!firstSaleAt) {
    return { open: false, passed: 0, left: 5, unlockLabel: null };
  }
  const passedRaw = calendarDaysBetween(firstSaleAt, now);
  const passed = Math.max(0, Math.min(5, passedRaw));
  const left = Math.max(0, 5 - passedRaw);
  const [y, m, d] = cairoDayKey(firstSaleAt).split("-").map(Number);
  const unlock = new Date(Date.UTC(y!, m! - 1, d! + 5));
  const unlockLabel = new Intl.DateTimeFormat("ar-EG", {
    timeZone: "UTC",
    numberingSystem: "latn",
    day: "numeric",
    month: "long",
  }).format(unlock);
  return { open: passedRaw >= 5, passed, left, unlockLabel };
}

export function last7DayProfit(data: ShopData, now = Date.now()): { label: string; profit: number }[] {
  const today = cairoDayKey(now);
  const [y, m, d] = today.split("-").map(Number);
  const rows: { label: string; profit: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const stamp = Date.UTC(y!, m! - 1, d! - i);
    const key = new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(stamp);
    const label = new Intl.DateTimeFormat("ar-EG", {
      timeZone: "UTC",
      numberingSystem: "latn",
      weekday: "short",
    }).format(stamp);
    const profit = round2(
      data.sales
        .filter((s) => !s.voided && cairoDayKey(s.createdAt) === key)
        .reduce((sum, s) => sum + s.profit, 0) +
        data.machineTx
          .filter((t) => t.kind === "sale" && cairoDayKey(t.createdAt) === key)
          .reduce((sum, t) => sum + t.commission, 0),
    );
    rows.push({ label, profit });
  }
  return rows;
}

export function lowStock(data: ShopData) {
  return data.products
    .filter((p) => !p.archived && p.qty <= p.minQty)
    .sort((a, b) => a.qty - b.qty);
}
