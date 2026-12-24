import { useState } from "react";
import { Lock, LockOpen } from "lucide-react";
import { toast } from "sonner";
import { hashInventoryPassword, verifyInventoryPassword } from "@/lib/shop/inventory-lock";
import { useShop } from "@/lib/shop/store";
import { Button, Field, fieldClass, Modal } from "./ui";

export function VaultButton() {
  const lock = useShop((s) => s.data.inventoryLock);
  const open = useShop((s) => s.vaultOpen);
  const setVaultOpen = useShop((s) => s.setVaultOpen);
  const setInventoryLock = useShop((s) => s.setInventoryLock);
  const [mode, setMode] = useState<"create" | "ask" | "change" | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);

  function close() {
    setMode(null);
    setPassword("");
    setConfirm("");
    setCurrent("");
    setBusy(false);
  }

  function onPress() {
    if (!lock) {
      setMode("create");
      return;
    }
    if (open) {
      setVaultOpen(false);
      toast.success("أُخفيت الأرقام. نفس باسورد الجرد يفتحها.");
      return;
    }
    setMode("ask");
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
    toast.success("حُفظ باسورد الحماية. يفتح الجرد والإخفاء معًا.");
    close();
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
    close();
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
    if (!ok) {
      setBusy(false);
      toast.error("الباسورد الحالي غير صحيح.");
      return;
    }
    const next = await hashInventoryPassword(password);
    setInventoryLock(next);
    setVaultOpen(true);
    toast.success("تم تغيير باسورد الحماية.");
    close();
  }

  return (
    <>
      <Button variant="line" onClick={onPress} aria-label={open || !lock ? "إخفاء الأرقام" : "إظهار الأرقام"}>
        {open || !lock ? <Lock className="size-4" /> : <LockOpen className="size-4" />}
        {open || !lock ? "إخفاء" : "إظهار"}
      </Button>
      {lock ? (
        <Button variant="line" onClick={() => setMode("change")}>
          تغيير الباسورد
        </Button>
      ) : null}
      <Modal open={mode === "create"} title="باسورد الحماية" onClose={close}>
        <p className="mb-3 text-sm text-ink/70">باسورد واحد للجرد ولإخفاء الأرقام. يُحفظ مجزّأً وينتقل مع النسخة الاحتياطية.</p>
        <div className="grid gap-3">
          <Field label="باسورد جديد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="تأكيد الباسورد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </Field>
          <Button disabled={busy} onClick={() => void createPassword()}>
            حفظ
          </Button>
        </div>
      </Modal>
      <Modal open={mode === "ask"} title="باسورد الجرد" onClose={close}>
        <div className="grid gap-3">
          <Field label="الباسورد">
            <input className={fieldClass} type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Button disabled={busy} onClick={() => void submitCurrent()}>
            إظهار
          </Button>
        </div>
      </Modal>
      <Modal open={mode === "change"} title="تغيير باسورد الحماية" onClose={close}>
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
    </>
  );
}
