import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import logo from "@/assets/icon.png";
import { resolveAccessGate } from "@/lib/shop/access";
import { registerSw } from "@/lib/shop/storage";
import { useShop } from "@/lib/shop/store";
import { LockScreen } from "./lock";
import { Shell } from "./shell";

export function BootScreen({ detail = "جارٍ تحميل بيانات المحل المحفوظة..." }: { detail?: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-ink">
      <div className="w-full max-w-sm text-center">
        <img src={logo} alt="" className="mx-auto h-24 w-24 rounded-2xl object-cover shadow-sm" />
        <h1 className="mt-4 text-3xl font-extrabold text-primary">بشاير الخير</h1>
        <p className="mt-2 text-base">{detail}</p>
        <div className="relative mx-auto mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-ink/10">
          <span className="boot-bar absolute inset-y-0 w-16 rounded-full bg-gold" />
        </div>
        <p className="mt-4 text-xs text-ink/60">إن تعذرت القراءة تُفتح الواجهة جاهزة ولن يتوقف التحميل.</p>
      </div>
    </main>
  );
}

export function ShopApp() {
  const status = useShop((s) => s.status);
  const boot = useShop((s) => s.boot);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    void boot();
    registerSw();
    let alive = true;
    void resolveAccessGate().then((access) => {
      if (!alive) return;
      if (access.enabled && sessionStorage.getItem("bashayer.lock") !== "1") setLocked(true);
    });
    return () => {
      alive = false;
    };
  }, [boot]);

  if (status !== "ready") return <BootScreen />;
  if (locked) return <LockScreen onUnlock={() => setLocked(false)} />;
  return (
    <>
      <Shell />
      <Toaster position="top-center" />
    </>
  );
}
