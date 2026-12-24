import { useState, type FormEvent } from "react";
import logo from "@/assets/shop-logo.png";
import { resolveAccessGate } from "@/lib/shop/access";
import { Button, fieldClass } from "./ui";

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const access = await resolveAccessGate();
    setBusy(false);
    if (!access.enabled || code.trim() === access.code) {
      sessionStorage.setItem("bashayer.lock", "1");
      onUnlock();
      return;
    }
    setError("الرمز غير صحيح.");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-bg px-4">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-sm rounded-2xl border border-ink/10 bg-surface p-5 shadow-sm">
        <img src={logo} alt="" className="mx-auto h-20 w-20 rounded-2xl object-cover" />
        <h1 className="mt-3 text-center text-2xl font-extrabold text-primary">بشاير الخير</h1>
        <p className="mt-1 text-center text-sm text-ink/65">هذه نسخة تجربة. أدخل رمز الدخول للمتابعة.</p>
        <label className="mt-4 grid gap-1.5 text-sm font-semibold">
          رمز الدخول
          <input
            dir="ltr"
            className={fieldClass}
            autoComplete="off"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setError("");
            }}
          />
        </label>
        {error ? <p className="mt-2 text-sm text-primary">{error}</p> : null}
        <Button type="submit" className="mt-4 w-full" disabled={busy}>
          {busy ? "جارٍ التحقق..." : "دخول"}
        </Button>
      </form>
    </main>
  );
}
