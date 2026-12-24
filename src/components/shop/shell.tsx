import { useEffect, useState } from "react";
import {
  BarChart3,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Smartphone,
  Star,
  Wallet,
  X,
} from "lucide-react";
import logo from "@/assets/icon.png";
import { useShop } from "@/lib/shop/store";
import { Cashier } from "./cashier";
import { CreditDesk } from "./credit";
import { Dashboard } from "./dashboard";
import { Inventory } from "./inventory";
import { MachineDesk } from "./machine";
import { Reports } from "./reports";
import { ReviewPage } from "./review";
import { SettingsPage } from "./settings";
import { Notice, SavedLabel } from "./ui";

const VIEWS = ["home", "cashier", "stock", "credit", "machine", "reports", "review", "settings"] as const;
export type View = (typeof VIEWS)[number];

const ITEMS: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "home", label: "الرئيسية", icon: LayoutDashboard },
  { id: "cashier", label: "الكاشير", icon: ShoppingCart },
  { id: "stock", label: "المخزون", icon: Package },
  { id: "credit", label: "الآجل", icon: Wallet },
  { id: "machine", label: "المكنة", icon: Smartphone },
  { id: "reports", label: "التقارير", icon: BarChart3 },
  { id: "review", label: "التقييم", icon: Star },
  { id: "settings", label: "الإعدادات", icon: Settings },
];

function isView(value: string): value is View {
  return (VIEWS as readonly string[]).includes(value);
}

export function Shell() {
  const data = useShop((s) => s.data);
  const notice = useShop((s) => s.notice);
  const dismiss = useShop((s) => s.dismissNotice);
  const [view, setViewState] = useState<View>("home");
  const [more, setMore] = useState(false);

  function setView(next: View) {
    setViewState(next);
    setMore(false);
    const url = `${location.pathname}${location.search}#${next}`;
    history.replaceState(null, "", url);
  }

  useEffect(() => {
    const hash = location.hash.replace("#", "");
    if (isView(hash)) setViewState(hash);
    const onHash = () => {
      const next = location.hash.replace("#", "");
      if (isView(next)) setViewState(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const mobile = [ITEMS[0]!, ITEMS[1]!, ITEMS[2]!, ITEMS[3]!, ITEMS[5]!];
  const moreItems = ITEMS.filter((item) => item.id === "machine" || item.id === "review" || item.id === "settings");

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-l border-ink/10 bg-surface p-3 lg:flex">
        <div className="mb-4 flex items-center gap-2 px-1">
          <img src={logo} alt="" className="h-12 w-12 rounded-xl object-cover" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-extrabold text-primary">بشاير الخير</p>
            <p className="truncate text-xs text-ink/60">{data.shopName}</p>
          </div>
        </div>
        <nav className="grid gap-1">
          {ITEMS.map((item) => (
            <NavButton key={item.id} item={item} active={view === item.id} onClick={() => setView(item.id)} />
          ))}
        </nav>
        <p className="mt-auto px-2 pt-4 text-xs text-ink/55">
          <SavedLabel ts={data.lastSavedAt} />
        </p>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-ink/10 bg-surface/95 px-3 py-2 backdrop-blur lg:hidden">
          <img src={logo} alt="" className="h-11 w-11 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-extrabold leading-none text-primary">بشاير الخير</p>
            <p className="mt-1 truncate text-xs text-ink/60">
              {data.shopName} · <SavedLabel ts={data.lastSavedAt} />
            </p>
          </div>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-xl text-ink"
            aria-label="المزيد"
            onClick={() => setMore(true)}
          >
            <Menu className="size-5" />
          </button>
        </header>
        <main className="mx-auto w-full max-w-5xl px-3 py-4 pb-28 lg:px-6 lg:pb-8">
          {notice ? <Notice message={notice} onClose={dismiss} /> : null}
          {view === "home" ? <Dashboard go={setView} /> : null}
          {view === "cashier" ? <Cashier /> : null}
          {view === "stock" ? <Inventory /> : null}
          {view === "credit" ? <CreditDesk /> : null}
          {view === "machine" ? <MachineDesk /> : null}
          {view === "reports" ? <Reports /> : null}
          {view === "review" ? <ReviewPage /> : null}
          {view === "settings" ? <SettingsPage /> : null}
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink/10 bg-surface lg:hidden">
        {mobile.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`grid h-16 place-items-center gap-1 text-xs font-semibold ${view === item.id ? "text-primary" : "text-ink/60"}`}
            onClick={() => setView(item.id)}
          >
            <item.icon className="size-5" />
            {item.label}
          </button>
        ))}
      </nav>
      {more ? (
        <div className="fixed inset-0 z-40 bg-ink/45 lg:hidden" onClick={() => setMore(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface p-3" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold">أقسام المحل</h2>
              <button type="button" className="grid h-11 w-11 place-items-center" onClick={() => setMore(false)} aria-label="إغلاق">
                <X className="size-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pb-2">
              {moreItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="flex h-14 items-center gap-2 rounded-xl border border-ink/10 px-3 font-semibold"
                  onClick={() => setView(item.id)}
                >
                  <item.icon className="size-5 text-primary" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: (typeof ITEMS)[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold ${active ? "bg-primary text-surface" : "text-ink hover:bg-ink/5"}`}
    >
      <Icon className="size-5" />
      {item.label}
    </button>
  );
}
