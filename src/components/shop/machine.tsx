import { useState } from "react";
import { toast } from "sonner";
import { formatWhen, round2, toNum } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import { Button, Field, fieldClass, Modal, Money, PageHead } from "./ui";

export function MachineDesk() {
  const data = useShop((s) => s.data);
  const sellMachine = useShop((s) => s.sellMachine);
  const adjustMachine = useShop((s) => s.adjustMachine);
  const [title, setTitle] = useState("");
  const [deducted, setDeducted] = useState("");
  const [collected, setCollected] = useState("");
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [nextBalance, setNextBalance] = useState(String(data.machineBalance));
  const [note, setNote] = useState("");

  const commission = round2(toNum(collected) - toNum(deducted));

  function sell() {
    const error = sellMachine(title, toNum(deducted), toNum(collected));
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("سُجّل بيع المكنة وتحدّث الرصيد.");
    setTitle("");
    setDeducted("");
    setCollected("");
  }

  function saveAdjust() {
    const error = adjustMachine(toNum(nextBalance), note);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("تم تعديل رصيد المكنة.");
    setAdjustOpen(false);
    setNote("");
  }

  return (
    <div>
      <PageHead title="المكنة" subtitle="رصيد فوري والخدمات، وبيع نصي يخصم من الرصيد فورًا." />
      <section className="mb-4 rounded-2xl border border-ink/10 bg-surface p-4">
        <p className="text-sm text-ink/60">الرصيد الحالي</p>
        <p className="text-4xl font-extrabold">
          <Money value={data.machineBalance} />
        </p>
        <Button
          className="mt-3"
          variant="line"
          onClick={() => {
            setNextBalance(String(data.machineBalance));
            setAdjustOpen(true);
          }}
        >
          تعديل الرصيد
        </Button>
      </section>
      <section className="rounded-2xl border border-ink/10 bg-surface p-4">
        <h2 className="mb-3 text-lg font-bold">بيع</h2>
        <div className="grid gap-3">
          <Field label="الخدمة">
            <input className={fieldClass} value={title} placeholder="شحن، فاتورة، كارت..." onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="يُخصم من الرصيد">
              <input className={fieldClass} dir="ltr" inputMode="decimal" value={deducted} onChange={(event) => setDeducted(event.target.value)} />
            </Field>
            <Field label="يُحصَّل من العميل">
              <input className={fieldClass} dir="ltr" inputMode="decimal" value={collected} onChange={(event) => setCollected(event.target.value)} />
            </Field>
          </div>
          <p className="text-sm">
            العمولة: <Money value={commission} />
          </p>
          <Button onClick={sell}>تسجيل البيع</Button>
        </div>
      </section>
      <ul className="mt-4 grid gap-2">
        {data.machineTx.slice(0, 12).map((tx) => (
          <li key={tx.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2 text-sm">
            <span>
              <span className="block font-semibold">{tx.kind === "sale" ? tx.title : `تعديل · ${tx.title}`}</span>
              <span className="text-xs text-ink/55">{formatWhen(tx.createdAt)}</span>
            </span>
            <span className="text-end">
              {tx.kind === "sale" ? <Money value={tx.commission} /> : <Money value={tx.balanceAfter} />}
              <span className="block text-xs text-ink/50">{tx.kind === "sale" ? "عمولة" : "الرصيد بعد التعديل"}</span>
            </span>
          </li>
        ))}
      </ul>
      <Modal open={adjustOpen} title="تعديل الرصيد" onClose={() => setAdjustOpen(false)}>
        <div className="grid gap-3">
          <Field label="الرصيد الجديد">
            <input className={fieldClass} dir="ltr" inputMode="decimal" value={nextBalance} onChange={(event) => setNextBalance(event.target.value)} />
          </Field>
          <Field label="سبب التعديل">
            <input className={fieldClass} value={note} onChange={(event) => setNote(event.target.value)} placeholder="شحن الرصيد، تصحيح..." />
          </Field>
          <Button onClick={saveAdjust}>حفظ الرصيد</Button>
        </div>
      </Modal>
    </div>
  );
}
