import { useState } from "react";
import { toast } from "sonner";
import { customerBalances, type CustomerBalance } from "@/lib/shop/metrics";
import { formatWhen, round2, toNum } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import type { ShopData } from "@/lib/shop/types";
import { Button, Field, fieldClass, ImagePicker, Modal, Money, PageHead } from "./ui";

export function CreditDesk() {
  const data = useShop((s) => s.data);
  const addCustomer = useShop((s) => s.addCustomer);
  const settleCustomer = useShop((s) => s.settleCustomer);
  const rows = customerBalances(data).sort((a, b) => b.balance - a.balance);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [openingAmount, setOpeningAmount] = useState("");
  const [settleAmount, setSettleAmount] = useState("");

  const selected = rows.find((row) => row.customer.id === openId) ?? null;

  function blankForm() {
    setName("");
    setImage("");
    setOpeningAmount("");
  }

  function saveCustomer() {
    const id = addCustomer({
      name,
      phone: "",
      image,
      note: "",
      openingAmount: toNum(openingAmount),
      openingNote: "",
      openingAt: null,
    });
    if (!id) {
      toast.error("اكتب اسم العميل.");
      return;
    }
    toast.success("أُضيف العميل.");
    setCreating(false);
    setOpenId(id);
    setSettleAmount("");
  }

  function recordSettlement(full = false) {
    if (!selected) return;
    const due = round2(Math.max(0, selected.balance));
    const value = full ? due : toNum(settleAmount);
    const error = settleCustomer(selected.customer.id, value, "");
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("اتخصم من المستحق واتضاف للجرد.");
    setSettleAmount("");
  }

  const debtOut = round2(rows.reduce((sum, row) => sum + Math.max(0, row.balance), 0));

  if (selected && !creating) {
    const statement = buildStatement(data, selected);
    return (
      <div>
        <button type="button" className="mb-3 h-11 text-sm font-semibold text-primary" onClick={() => setOpenId(null)}>
          رجوع للعملاء
        </button>
        <article className="rounded-2xl border border-ink/10 bg-surface p-4">
          <div className="flex items-center gap-4">
            <CustomerPortrait image={selected.customer.image} name={selected.customer.name} size="h-28 w-28" showName={false} />
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold">{selected.customer.name}</h1>
              <p className="mt-2 text-xs font-semibold text-ink/55">إجمالي المستحق</p>
              <p className="text-4xl font-extrabold text-primary">
                <Money value={Math.max(0, selected.balance)} />
              </p>
            </div>
          </div>
        </article>
        <section className="mt-3 rounded-2xl border border-ink/10 bg-surface p-4">
          <h2 className="font-bold">تسجيل دفعة سداد</h2>
          <p className="mt-1 text-xs text-ink/55">الفلوس تتنقص من المستحق وتتضاف للجرد فورًا، وتفضل محفوظة.</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              className={fieldClass}
              dir="ltr"
              inputMode="decimal"
              placeholder="المبلغ"
              value={settleAmount}
              onChange={(event) => setSettleAmount(event.target.value)}
            />
            <Button onClick={() => recordSettlement(false)}>تسجيل الدفعة</Button>
            {selected.balance > 0 ? (
              <Button variant="line" onClick={() => recordSettlement(true)}>
                سداد الكل
              </Button>
            ) : null}
          </div>
        </section>
        <section className="mt-3 overflow-hidden rounded-2xl border border-ink/10 bg-surface">
          <h2 className="border-b border-ink/10 px-4 py-3 font-bold">كشف الحساب</h2>
          <ul>
            {statement.length === 0 ? (
              <li className="px-4 py-3 text-sm text-ink/55">لا حركات بعد.</li>
            ) : (
              statement.map((item) => (
                <li key={item.id} className="border-b border-dashed border-ink/10 px-4 py-3 last:border-0">
                  <p className="font-bold">{item.title}</p>
                  <p className="mt-1 text-sm">
                    <Money value={item.amount} className="font-bold" />
                    <span className="text-ink/55"> · {formatWhen(item.at)}</span>
                  </p>
                  {item.detail ? <p className="mt-1 text-xs text-ink/55">{item.detail}</p> : null}
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    );
  }

  return (
    <div>
      <PageHead
        title="حسابات الآجل"
        subtitle="إجمالي الآجل اللي برا، ثم دفتر كل عميل بصورته."
        action={
          <Button
            onClick={() => {
              setCreating(true);
              setOpenId(null);
              blankForm();
            }}
          >
            عميل جديد
          </Button>
        }
      />
      <article className="mb-4 rounded-2xl border border-ink/10 bg-surface p-4">
        <p className="text-sm text-ink/60">إجمالي الآجل اللي برا</p>
        <p className="mt-1 text-3xl font-extrabold">
          <Money value={debtOut} />
        </p>
      </article>
      <ul className="grid gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <li key={row.customer.id}>
            <button
              type="button"
              className="flex w-full flex-col items-center gap-2 rounded-2xl border border-ink/10 bg-surface p-4 text-center"
              onClick={() => {
                setCreating(false);
                setOpenId(row.customer.id);
                setSettleAmount("");
              }}
            >
              <CustomerPortrait image={row.customer.image} name={row.customer.name} size="h-32 w-32" />
              <span className={`text-sm ${row.balance > 0 ? "font-bold text-primary" : "text-ink/60"}`}>
                {row.balance > 0 ? <Money value={row.balance} /> : row.balance < 0 ? "رصيد دائن" : "خالص"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Modal open={creating} title="عميل جديد" onClose={() => setCreating(false)}>
        <div className="grid gap-3">
          <ImagePicker
            value={image}
            onChange={setImage}
            label={name || "عميل"}
            previewClassName="h-28 w-28 bg-bg object-contain text-3xl"
          />
          <Field label="اسم العميل">
            <input className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="المبلغ القديم إن وجد">
            <input
              className={fieldClass}
              dir="ltr"
              inputMode="decimal"
              placeholder="0"
              value={openingAmount}
              onChange={(event) => setOpeningAmount(event.target.value)}
            />
          </Field>
          <Button onClick={saveCustomer}>حفظ العميل</Button>
        </div>
      </Modal>
    </div>
  );
}

function buildStatement(data: ShopData, row: CustomerBalance) {
  const id = row.customer.id;
  const lines: { id: string; at: number; title: string; detail: string; amount: number }[] = [];
  if (row.openingOriginal > 0) {
    lines.push({
      id: `opening-${id}`,
      at: row.customer.openingAt || row.customer.createdAt,
      title: "مبلغ قديم",
      detail: "",
      amount: row.openingOriginal,
    });
  }
  for (const sale of data.sales) {
    if (sale.voided || sale.method !== "credit" || sale.customerId !== id) continue;
    sale.lines.forEach((line, index) => {
      lines.push({
        id: `${sale.id}-${index}`,
        at: sale.createdAt,
        title: line.name,
        detail: "",
        amount: round2(line.qty * line.sellPrice),
      });
    });
    if (sale.paid > 0) {
      lines.push({
        id: `${sale.id}-paid`,
        at: sale.createdAt + 1,
        title: "دفعة سداد",
        detail: "",
        amount: -sale.paid,
      });
    }
  }
  for (const payment of data.payments) {
    if (payment.customerId !== id) continue;
    lines.push({
      id: payment.id,
      at: payment.createdAt,
      title: "دفعة سداد",
      detail: "",
      amount: -payment.amount,
    });
  }
  lines.sort((a, b) => a.at - b.at);
  return lines;
}

function CustomerPortrait({
  image,
  name,
  size = "h-24 w-24",
  showName = true,
}: {
  image: string;
  name: string;
  size?: string;
  showName?: boolean;
}) {
  return (
    <span className={`flex flex-col items-center ${showName ? "w-28" : ""}`}>
      {image ? (
        <img src={image} alt="" className={`${size} rounded-2xl border border-ink/10 bg-bg object-contain`} />
      ) : (
        <span className={`grid ${size} place-items-center rounded-2xl border border-ink/10 bg-primary/10 font-display text-3xl font-bold text-primary`}>
          {name.trim().slice(0, 1) || "ع"}
        </span>
      )}
      {showName ? <span className="mt-1 line-clamp-2 text-center text-sm font-bold leading-snug">{name}</span> : null}
    </span>
  );
}
