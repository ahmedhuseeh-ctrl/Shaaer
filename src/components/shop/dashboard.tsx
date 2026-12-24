import { useState } from "react";
import { toast } from "sonner";
import { goodsProfitArchive, lowStock, metrics, stockCost } from "@/lib/shop/metrics";
import { formatDay, toNum } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import type { CardKey } from "@/lib/shop/types";
import type { View } from "./shell";
import { Button, ConfirmDialog, Field, fieldClass, Modal, Money, PageHead } from "./ui";
import { InventoryCard } from "./inventory-card";
import { VaultButton } from "./vault";

const CARDS: { key: CardKey; title: string; hint: string }[] = [
  {
    key: "profit",
    title: "إجمالي الربح عبر الزمن",
    hint: "أرباح البيع والمكنة دون خصم المصروف.",
  },
  {
    key: "expenses",
    title: "المصروفات الخارجية",
    hint: "مرتبطة مباشرة بزر مصروف +.",
  },
  {
    key: "supplies",
    title: "البضائع المورّدة",
    hint: "إجمالي فواتير الشراء والتوريد.",
  },
  {
    key: "payments",
    title: "ملخص المدفوعات وصافي الربح",
    hint: "التحصيل النقدي، ثم الصافي بعد المصروف.",
  },
  {
    key: "credit",
    title: "الآجل والسيولة المجمدة",
    hint: "يشمل الرصيد القديم المرحّل. التصفير يصفّر أثر الكارت فقط.",
  },
];

export function Dashboard({ go }: { go: (view: View) => void }) {
  const data = useShop((s) => s.data);
  const resetCard = useShop((s) => s.resetCard);
  const clearOldBalances = useShop((s) => s.clearOldBalances);
  const addExpense = useShop((s) => s.addExpense);
  const m = metrics(data);
  const profits = goodsProfitArchive(data);
  const vaultOpen = useShop((s) => s.vaultOpen);
  const lows = lowStock(data);
  const hidden = Boolean(data.inventoryLock) && !vaultOpen;
  const [pending, setPending] = useState<CardKey | null>(null);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeAck, setWipeAck] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const values: Record<CardKey, number> = {
    profit: m.profit,
    expenses: m.expenses,
    supplies: m.supplies,
    payments: m.net,
    credit: m.creditGap,
  };

  function saveExpense() {
    const error = addExpense(title, toNum(amount), note);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("سُجّل المصروف وظهر في الكارت فورًا.");
    setExpenseOpen(false);
    setTitle("");
    setAmount("");
    setNote("");
  }

  return (
    <div>
      <PageHead
        title={data.shopName}
        subtitle="كل حركة تُحفظ فورًا على هذا الجهاز، مع حفظ تلقائي كل 3 دقائق."
        action={
          <div className="flex flex-wrap gap-2">
            <VaultButton />
            <Button variant="gold" onClick={() => setExpenseOpen(true)}>
              مصروف +
            </Button>
          </div>
        }
      />
      {data.demo ? (
        <p className="mb-4 rounded-2xl border border-ink/10 bg-surface px-3 py-3 text-sm">
          البيانات الحالية تجريبية للتعرّف على المحل. امسحها من الإعدادات قبل التشغيل الفعلي. عدّاد تقييم المحل يبدأ من أول فاتورة.
        </p>
      ) : null}
      <div className={hidden ? "vault-hidden" : undefined}>
      <section className="mb-3 grid gap-3 md:grid-cols-2">
        <article className="rounded-2xl border border-ink/10 bg-surface p-4 md:col-span-2">
          <p className="text-xs font-semibold text-ink/55">إجمالي المحل</p>
          <p className="mt-1 text-4xl font-extrabold">
            <Money value={m.shopTotal} />
          </p>
          <p className="mt-2 text-sm text-ink/60">بضاعة بسعر البيع + الكاش الفعلي + الآجل اللي برا.</p>
        </article>
        <article className="rounded-2xl border border-ink/10 bg-surface p-4">
          <h2 className="text-base font-bold">بضاعة المحل</h2>
          <p className="mt-2 text-3xl font-extrabold">
            <Money value={m.sellValue} />
          </p>
          <p className="mt-1 text-sm text-ink/60">
            إجمالي سعر الشراء: <Money value={stockCost(data)} />
          </p>
          {lows.length > 0 ? (
            <button type="button" className="mt-2 text-sm font-semibold text-primary" onClick={() => go("stock")}>
              نواقص المخزون: {lows.length}
            </button>
          ) : null}
        </article>
        <article className="rounded-2xl border border-ink/10 bg-surface p-4">
          <h2 className="text-base font-bold">إجمالي المبيعات</h2>
          <p className="text-xs text-ink/50">كل المدد · نقدي + آجل</p>
          <p className="mt-2 text-3xl font-extrabold">
            <Money value={m.salesAll} />
          </p>
          <p className="mt-1 text-sm text-ink/60">فواتير الكاشير غير الملغاة. لا يتأثر بيوم الجرد ولا بتصفير العدادات.</p>
        </article>
      </section>
      <div className="mb-3">
        <InventoryCard />
      </div>
      <article className="mb-3 rounded-2xl border border-ink/15 bg-bg p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-bold">اليوم بيومه</h2>
          <span className="text-xs text-ink/50">{formatDay(Date.now())}</span>
        </div>
        <div className="mt-2 divide-y divide-ink/10 text-sm">
          <p className="flex items-center justify-between gap-3 py-2">
            <span>فلوس دخلت اليوم</span>
            <Money value={m.todayIn} className="font-bold" />
          </p>
          <p className="flex items-center justify-between gap-3 py-2">
            <span>مبيعات اليوم (نقدي + آجل)</span>
            <Money value={m.todaySales} className="font-bold" />
          </p>
        </div>
      </article>
      <article className="mb-3 rounded-2xl border border-ink/10 bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-bold">أرباح البضاعة</h2>
          <span className="text-xs text-ink/50">اليوم {formatDay(Date.now())}</span>
        </div>
        <p className="mt-2 text-3xl font-extrabold">
          <Money value={profits.today} />
        </p>
        <p className="mt-1 text-xs text-ink/55">ربح البضاعة المباعة اليوم. يتجدد مع بداية يوم جديد، والأيام السابقة تفضل محفوظة.</p>
        <ul className="mt-3 grid">
          {profits.past.length === 0 ? (
            <li className="border-t border-dashed border-ink/15 py-2 text-sm text-ink/55">لا أيام سابقة بعد.</li>
          ) : (
            profits.past.map((row) => (
              <li key={row.day} className="flex items-center justify-between gap-3 border-t border-dashed border-ink/15 py-2 text-sm">
                <span>
                  {row.label} — <Money value={row.profit} />
                </span>
              </li>
            ))
          )}
        </ul>
      </article>
      <details className="rounded-2xl border border-ink/10 bg-surface p-4">
        <summary className="cursor-pointer text-sm font-bold">عدادات التصفير</summary>
        <p className="mt-1 text-xs text-ink/55">تصفير العداد لا يحذف الفواتير ولا الديون ولا الكاش.</p>
      <section className="mt-3 grid gap-3 md:grid-cols-2">
        {CARDS.map((card) => (
          <article
            key={card.key}
            className={`flex flex-col gap-3 rounded-2xl border border-ink/10 bg-surface p-4 ${card.key === "credit" ? "md:col-span-2" : ""}`}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-bold">{card.title}</h2>
              <span className="text-xs text-ink/50">{data.resetAt[card.key] ? `صُفّر ${formatDay(data.resetAt[card.key]!)}` : "بدون تصفير"}</span>
            </div>
            {card.key === "payments" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-ink/55">التحصيل منذ التصفير</p>
                  <p className="text-2xl font-extrabold">
                    <Money value={m.collected} />
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink/55">صافي الربح</p>
                  <p className="text-2xl font-extrabold">
                    <Money value={m.net} />
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-3xl font-extrabold">
                <Money value={values[card.key]} />
              </p>
            )}
            <p className="text-sm text-ink/60">{card.hint}</p>
            {card.key === "credit" ? (
              <>
                <p className="text-sm">
                  المستحق الفعلي على العملاء: <Money value={m.debt} />
                </p>
                <p className="text-sm text-ink/60">
                  الرصيد القديم داخل هذا الرقم، ولا يُحسب ربح بيع. التحصيل النقدي يزيد السيولة فقط.
                </p>
              </>
            ) : null}
            <div className="mt-auto flex flex-wrap gap-2">
              {card.key === "expenses" ? (
                <Button variant="gold" onClick={() => setExpenseOpen(true)}>
                  مصروف +
                </Button>
              ) : null}
              {card.key === "credit" ? (
                <Button variant="line" onClick={() => go("credit")}>
                  سجل الآجل
                </Button>
              ) : null}
              <Button variant="danger" onClick={() => (card.key === "credit" ? setPending("credit") : setPending(card.key))}>
                تصفير
              </Button>
            </div>
          </article>
        ))}
      </section>
      </details>
      </div>

      <ConfirmDialog
        open={pending !== null && pending !== "credit"}
        title="تصفير هذا الكارت فقط"
        body="العداد يرجع لصفر دون حذف فواتير الكاشير أو ديون العملاء أو كروت اللوحة الأخرى. السجلات تبقى في التقارير."
        confirmLabel="تصفير الكارت"
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (pending && pending !== "credit") {
            resetCard(pending);
            toast.success("تم تصفير الكارت.");
          }
        }}
      />

      <Modal open={pending === "credit"} title="تصفير بطاقة الآجل" onClose={() => setPending(null)}>
        <p className="text-sm leading-relaxed text-ink/75">
          تصفير العداد يرجّع رقم البطاقة لصفر ولا يحذف فواتير الآجل ولا الأرصدة القديمة المرحّلة. الديون تبقى في كروت العملاء.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            onClick={() => {
              resetCard("credit");
              toast.success("تم تصفير عداد الآجل فقط.");
              setPending(null);
            }}
          >
            تصفير العداد فقط
          </Button>
          <Button variant="line" onClick={() => setPending(null)}>
            تراجع
          </Button>
        </div>
        <div className="mt-4 rounded-xl border border-primary/25 bg-primary/5 p-3">
          <p className="text-sm leading-relaxed">
            مسح الأرصدة القديمة خيار منفصل. لا يحدث مع تصفير العداد، حتى لا تضيع ديون العملاء القدامى بالغلط.
          </p>
          <Button
            className="mt-3"
            variant="danger"
            onClick={() => {
              setWipeAck(false);
              setWipeOpen(true);
            }}
          >
            تصفير الأرصدة القديمة…
          </Button>
        </div>
      </Modal>

      <Modal
        open={wipeOpen}
        title="تأكيد مسح الديون القديمة"
        onClose={() => setWipeOpen(false)}
      >
        <p className="text-sm leading-relaxed text-ink/75">
          سيُصفَّر الرصيد الافتتاحي لكل العملاء. فواتير الآجل المسجّلة داخل التطبيق تبقى. هذا ليس تحصيلًا ولا يُضاف إلى ربح المبيعات.
        </p>
        <label className="mt-3 flex items-start gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="mt-1 size-4"
            checked={wipeAck}
            onChange={(event) => setWipeAck(event.target.checked)}
          />
          أفهم أن الديون القديمة المرحّلة ستُمسح
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="danger"
            disabled={!wipeAck}
            onClick={() => {
              clearOldBalances();
              toast.success("صُفّرت الأرصدة القديمة. فواتير الآجل لم تُمس.");
              setWipeOpen(false);
              setPending(null);
            }}
          >
            مسح الأرصدة القديمة
          </Button>
          <Button variant="line" onClick={() => setWipeOpen(false)}>
            تراجع
          </Button>
        </div>
      </Modal>

      <Modal open={expenseOpen} title="مصروف +" onClose={() => setExpenseOpen(false)}>
        <div className="grid gap-3">
          <Field label="البيان">
            <input className={fieldClass} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="إيجار، نقل، أكياس..." />
          </Field>
          <Field label="المبلغ">
            <input className={fieldClass} inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Field>
          <Field label="ملاحظة">
            <input className={fieldClass} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          <Button onClick={saveExpense}>تسجيل المصروف</Button>
        </div>
      </Modal>
    </div>
  );
}
