import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { formatMoney, formatWhen, inRange, type RangeKey } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import type { ShopData } from "@/lib/shop/types";
import { Button, Money, PageHead, ProductThumb } from "./ui";

const RANGES: { id: RangeKey; label: string }[] = [
  { id: "today", label: "اليوم" },
  { id: "week", label: "الأسبوع" },
  { id: "month", label: "الشهر" },
  { id: "all", label: "الكل" },
];

export function Reports() {
  const data = useShop((s) => s.data);
  const voidSale = useShop((s) => s.voidSale);
  const deleteExpense = useShop((s) => s.deleteExpense);
  const [range, setRange] = useState<RangeKey>("today");
  const [Chart, setChart] = useState<((props: { data: ShopData }) => ReactNode) | null>(null);

  useEffect(() => {
    void import("./week-chart").then((mod) => setChart(() => mod.WeekChart));
  }, []);

  const sales = data.sales.filter((s) => inRange(s.createdAt, range));
  const live = sales.filter((s) => !s.voided);
  const cashTotal = live.filter((s) => s.method === "cash").reduce((sum, s) => sum + s.total, 0);
  const creditTotal = live.filter((s) => s.method === "credit").reduce((sum, s) => sum + s.total, 0);
  const expenses = data.expenses.filter((e) => inRange(e.createdAt, range));
  const supplies = data.supplies.filter((s) => inRange(s.createdAt, range));
  const machine = data.machineTx.filter((t) => inRange(t.createdAt, range));

  return (
    <div>
      <PageHead
        title="التقارير"
        subtitle="السجلات الكاملة تبقى هنا. تصفير كروت اللوحة لا يحذف الفواتير."
      />
      <div className="mb-4 rounded-2xl border border-ink/10 bg-surface p-3">
        <h2 className="mb-2 font-bold">ربح 7 أيام</h2>
        {Chart ? <Chart data={data} /> : <p className="grid h-48 place-items-center text-sm text-ink/50">جارٍ رسم الأسبوع...</p>}
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {RANGES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`h-11 rounded-full px-4 text-sm font-semibold ${range === item.id ? "bg-primary text-surface" : "bg-surface"}`}
            onClick={() => setRange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="مبيعات نقدي" value={formatMoney(cashTotal)} />
        <Stat label="مبيعات آجل" value={formatMoney(creditTotal)} />
        <Stat label="الإجمالي" value={formatMoney(cashTotal + creditTotal)} />
        <Stat label="ربح البيع" value={formatMoney(live.reduce((sum, s) => sum + s.profit, 0))} />
      </div>
      <section className="grid gap-2">
        {sales.map((sale) => (
          <article key={sale.id} className="rounded-2xl border border-ink/10 bg-surface p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold">
                  فاتورة {sale.number}
                  {sale.voided ? " · ملغاة" : ""}
                </h3>
                <p className="text-xs text-ink/55">
                  {formatWhen(sale.createdAt)} · {sale.method === "cash" ? "نقدي" : `آجل ${sale.customerName}`}
                </p>
              </div>
              <Money value={sale.total} className="font-bold" />
            </div>
            <ul className="mt-2 grid gap-1">
              {sale.lines.map((line, index) => (
                <li key={`${line.productId}-${index}`} className="flex items-center gap-2 text-sm">
                  <ProductThumb image={line.image} name={line.name} className="h-8 w-8 rounded-md" />
                  <span className="flex-1">
                    {line.name} × {line.qty}
                  </span>
                </li>
              ))}
            </ul>
            {!sale.voided ? (
              <Button
                className="mt-2"
                variant="danger"
                onClick={() => {
                  voidSale(sale.id);
                  toast.success("أُلغيت الفاتورة وعادت الكمية للمخزون.");
                }}
              >
                إلغاء الفاتورة
              </Button>
            ) : null}
          </article>
        ))}
      </section>
      <h2 className="mb-2 mt-6 font-bold">المصروفات</h2>
      <ul className="grid gap-2">
        {expenses.map((expense) => (
          <li key={expense.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2 text-sm">
            <span>
              {expense.title}
              <span className="block text-xs text-ink/50">{formatWhen(expense.createdAt)}</span>
            </span>
            <span className="flex items-center gap-2">
              <Money value={expense.amount} />
              <Button variant="ghost" onClick={() => deleteExpense(expense.id)}>
                حذف
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <h2 className="mb-2 mt-6 font-bold">التوريدات</h2>
      <ul className="grid gap-2">
        {supplies.map((supply) => (
          <li key={supply.id} className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm">
            <span>
              {supply.productName} × {supply.qty}
              <span className="block text-xs text-ink/50">
                {supply.supplier || "بدون مورد"} · {formatWhen(supply.createdAt)}
              </span>
            </span>
            <Money value={supply.total} />
          </li>
        ))}
      </ul>
      <h2 className="mb-2 mt-6 font-bold">المكنة</h2>
      <ul className="grid gap-2">
        {machine.map((tx) => (
          <li key={tx.id} className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm">
            <span>
              {tx.title}
              <span className="block text-xs text-ink/50">{formatWhen(tx.createdAt)}</span>
            </span>
            <Money value={tx.kind === "sale" ? tx.commission : tx.balanceAfter} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface p-3">
      <p className="text-xs text-ink/55">{label}</p>
      <p className="font-bold tabular-nums" dir="ltr">
        {value}
      </p>
    </div>
  );
}
