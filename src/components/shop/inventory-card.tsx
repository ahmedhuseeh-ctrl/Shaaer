import { useState } from "react";
import { Lock, LockOpen } from "lucide-react";
import { toast } from "sonner";
import { hashInventoryPassword, verifyInventoryPassword } from "@/lib/shop/inventory-lock";
import { cashOnHand } from "@/lib/shop/metrics";
import { cairoDayKey, formatDay, formatWhen, toNum } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import { Button, Field, fieldClass, Modal, Money } from "./ui";

type Gate = "create" | "ask" | "manage" | "change" | "edit" | null;

export function InventoryCard() {
  const data = useShop((s) => s.data);
  const setInventoryCount = useShop((s) => s.setInventoryCount);
  const setInventoryLock = useShop((s) => s.setInventoryLock);
  const vaultOpen = useShop((s) => s.vaultOpen);
  const setVaultOpen = useShop((s) => s.setVaultOpen);
  const [gate, setGate] = useState<Gate>(null);
  const [afterUnlock, setAfterUnlock] = useState<"edit" | "manage" | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [current, setCurrent] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const lock = data.inventoryLock;
  const shown = cashOnHand(data);
  const count = data.inventoryCount;

  function resetFields() {
    setPassword("");
    setConfirm("");
    setCurrent("");
    setBusy(false);
  }

  function close() {
    setGate(null);
    setAfterUnlock(null);
    resetFields();
  }

  function openEdit() {
    setAmount(String(shown));
    setNote(count?.note ?? "");
    setGate("edit");
  }

  function requestEdit() {
    if (!lock) {
      setAfterUnlock("edit");
      setGate("create");
      return;
    }
    if (!vaultOpen) {
      setAfterUnlock("edit");
      setGate("ask");
      return;
    }
    openEdit();
  }

  function requestLockMenu() {
    if (!lock) {
      setAfterUnlock("manage");
      setGate("create");
      return;
    }
    if (!vaultOpen) {
      setAfterUnlock("manage");
      setGate("ask");
      return;
    }
    setGate("manage");
  }

  async function createPassword() {
    if (password.trim().length < 4) {
      toast.error("اختر باسورد من 4 خانات على الأقل.");
      return;
    }
    if (password !== confirm) {
      toast.error("تأكيد الباسورد غير مطابق.");
      return;
    }
    setBusy(true);
    const next = await hashInventoryPassword(password);
    setInventoryLock(next);
    setVaultOpen(true);
    toast.success("حُفظ باسورد الجرد. التعديل متاح الآن.");
    const nextStep = afterUnlock;
    resetFields();
    setAfterUnlock(null);
    if (nextStep === "edit") openEdit();
    else setGate("manage");
  }

  async function submitCurrent() {
    if (!lock) return;
    setBusy(true);
    const ok = await verifyInventoryPassword(password, lock);
    setBusy(false);
    if (!ok) {
      toast.error("الباسورد غير صحيح.");
      return;
    }
    setVaultOpen(true);
    const nextStep = afterUnlock;
    resetFields();
    setAfterUnlock(null);
    if (nextStep === "edit") openEdit();
    else setGate("manage");
  }

  async function changePassword() {
    if (!lock) return;
    if (password.trim().length < 4) {
      toast.error("الباسورد الجديد من 4 خانات على الأقل.");
      return;
    }
    if (password !== confirm) {
      toast.error("تأكيد الباسورد غير مطابق.");
      return;
    }
    setBusy(true);
    const ok = await verifyInventoryPassword(current, lock);
    setBusy(false);
    if (!ok) {
      toast.error("الباسورد الحالي غير صحيح.");
      return;
    }
    const next = await hashInventoryPassword(password);
    setInventoryLock(next);
    setVaultOpen(true);
    toast.success("تم تغيير باسورد الجرد.");
    close();
  }

  function saveAmount() {
    const value = toNum(amount);
    if (!Number.isFinite(value)) {
      toast.error("اكتب مبلغ الكاش.");
      return;
    }
    setInventoryCount(value, note);
    toast.success("تم تعديل الجرد وظهرت القيمة فورًا.");
    close();
  }

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">الجرد</h2>
          <p className="text-xs text-ink/55">فلوس الدرج الفعلية، مش قيمة البضاعة</p>
        </div>
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-full border border-ink/15"
          aria-label={vaultOpen ? "إدارة قفل الجرد" : "قفل الجرد"}
          onClick={requestLockMenu}
        >
          {vaultOpen ? <LockOpen className="size-5 text-gold" /> : <Lock className="size-5 text-primary" />}
        </button>
      </div>
      <p className="text-3xl font-extrabold">
        <Money value={shown} />
      </p>
      <p className="text-sm text-ink/60">
        {count?.manual
          ? "الرقم اتثبت يدويًا. البيع النقدي وتحصيل الآجل يتضافوا بعده، وتوريد البضاعة يخصم سعر الشراء."
          : "البيع النقدي وتحصيل الآجل يتضافوا هنا. توريد بضاعة يخصم سعر الشراء ويضيف الكمية لبضاعة المحل."}
      </p>
      {count?.updatedAt ? (
        <p className="text-sm">
          آخر تعديل {formatWhen(count.updatedAt)}
          {count.note ? ` · ${count.note}` : ""}
        </p>
      ) : (
        <p className="text-sm text-ink/50">لا تعديل يدوي بعد. التعديل يطلب باسورد الجرد.</p>
      )}
      <DeductionLog supplies={data.supplies} today={cairoDayKey(Date.now())} />
      <div className="mt-auto">
        <Button variant="line" onClick={requestEdit}>
          تعديل الجرد
        </Button>
      </div>

      <Modal open={gate === "create"} title="باسورد الجرد" onClose={close}>
        <p className="mb-3 text-sm text-ink/70">
          أول استخدام يحتاج باسورد من اختيارك. يُحفظ محليًا بصيغة مجزّأة مع ملح، وينتقل مع تصدير JSON عند الاستعادة.
        </p>
        <div className="grid gap-3">
          <Field label="باسورد جديد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="تأكيد الباسورد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
          <Button disabled={busy} onClick={() => void createPassword()}>
            حفظ وفتح التعديل
          </Button>
        </div>
      </Modal>

      <Modal open={gate === "ask"} title="باسورد الجرد" onClose={close}>
        <div className="grid gap-3">
          <Field label="الباسورد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Button disabled={busy} onClick={() => void submitCurrent()}>
            متابعة
          </Button>
        </div>
      </Modal>

      <Modal open={gate === "manage"} title="قفل الجرد" onClose={close}>
        <p className="mb-3 text-sm text-ink/70">البطاقة مفتوحة في هذه الزيارة. أقفلها فورًا أو غيّر الباسورد بعد الحالي.</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="line"
            onClick={() => {
              resetFields();
              setGate("change");
            }}
          >
            تغيير الباسورد
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setVaultOpen(false);
              toast.success("أُقفلت بطاقة الجرد.");
              close();
            }}
          >
            قفل البطاقة فورًا
          </Button>
        </div>
      </Modal>

      <Modal open={gate === "change"} title="تغيير باسورد الجرد" onClose={close}>
        <div className="grid gap-3">
          <Field label="الباسورد الحالي">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
          </Field>
          <Field label="باسورد جديد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="تأكيد الجديد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
          <Button disabled={busy} onClick={() => void changePassword()}>
            حفظ الباسورد
          </Button>
        </div>
      </Modal>

      <Modal open={gate === "edit"} title="تعديل الجرد" onClose={close}>
        <div className="grid gap-3">
          <p className="text-sm text-ink/65">
            اكتب فلوس الكاش الموجودة دلوقتي. المبيعات والتحصيل والتوريد بعد الحفظ تتحرك من الرقم ده. قيمة البضاعة مش داخلة هنا.
          </p>
          <Field label="مبلغ الكاش">
            <input className={fieldClass} dir="ltr" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Field>
          <Field label="ملاحظة آخر تعديل">
            <input className={fieldClass} value={note} onChange={(event) => setNote(event.target.value)} placeholder="جرد الدرج، فرق عجز..." />
          </Field>
          <Button onClick={saveAmount}>حفظ الجرد</Button>
        </div>
      </Modal>
    </article>
  );
}

function DeductionLog({
  supplies,
  today,
}: {
  supplies: { id: string; productName: string; total: number; createdAt: number }[];
  today: string;
}) {
  const todays = supplies.filter((item) => cairoDayKey(item.createdAt) === today);
  const rows = (todays.length > 0 ? todays : supplies).slice(0, 4);
  return (
    <div>
      <p className="text-xs font-semibold text-ink/55">
        {todays.length > 0
          ? "خصومات توريد اليوم"
          : rows.length > 0
            ? "لا خصم توريد اليوم — آخر الخصومات"
            : "لا خصم توريد بعد"}
      </p>
      <ul className="mt-1 grid">
        {rows.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-2 border-t border-dashed border-ink/15 py-1.5 text-sm">
            <span>
              خصم توريد · {item.productName}
              {cairoDayKey(item.createdAt) !== today ? (
                <span className="block text-xs text-ink/45">{formatDay(item.createdAt)}</span>
              ) : null}
            </span>
            <Money value={-item.total} />
          </li>
        ))}
      </ul>
    </div>
  );
}
