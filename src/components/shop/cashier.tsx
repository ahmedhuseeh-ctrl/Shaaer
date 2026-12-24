import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Minus, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { norm, roundQty, toNum } from "@/lib/shop/money";
import { useShop, type CartInput } from "@/lib/shop/store";
import type { Sale } from "@/lib/shop/types";
import { InvoiceDialog } from "./invoice";
import { Button, Field, fieldClass, ImagePicker, Modal, Money, PageHead, ProductThumb } from "./ui";

const CART_KEY = "bashayer.cart";

export function Cashier() {
  const data = useShop((s) => s.data);
  const checkout = useShop((s) => s.checkout);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("الكل");
  const [cart, setCart] = useState<CartInput[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newImage, setNewImage] = useState("");
  const [paid, setPaid] = useState("0");
  const [invoice, setInvoice] = useState<Sale | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(CART_KEY);
      if (raw) setCart(JSON.parse(raw) as CartInput[]);
    } catch {
      /* ignore broken cart */
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  const categories = useMemo(() => {
    const names = new Set(data.products.filter((p) => !p.archived).map((p) => p.category));
    return ["الكل", ...names];
  }, [data.products]);

  const products = data.products.filter((product) => {
    if (product.archived) return false;
    if (category !== "الكل" && product.category !== category) return false;
    if (!query.trim()) return true;
    const q = norm(query);
    return norm(`${product.name} ${product.category} ${product.barcode}`).includes(q);
  });

  const rows = cart
    .map((line) => {
      const product = data.products.find((p) => p.id === line.productId && !p.archived);
      if (!product) return null;
      return { ...line, product };
    })
    .filter((row): row is NonNullable<typeof row> => !!row);

  const total = rows.reduce((sum, row) => sum + row.sellPrice * row.qty, 0);
  const profit = rows.reduce((sum, row) => sum + (row.sellPrice - row.buyPrice) * row.qty, 0);

  function add(productId: string) {
    const product = data.products.find((p) => p.id === productId);
    if (!product || product.qty <= 0) return;
    setCart((prev) => {
      const found = prev.find((line) => line.productId === productId);
      if (!found) {
        return [...prev, { productId, qty: 1, sellPrice: product.sellPrice, buyPrice: product.buyPrice }];
      }
      const qty = roundQty(Math.min(product.qty, found.qty + 1));
      return prev.map((line) => (line.productId === productId ? { ...line, qty } : line));
    });
  }

  function setQty(productId: string, qty: number) {
    const product = data.products.find((p) => p.id === productId);
    if (!product) return;
    const next = roundQty(qty);
    setCart((prev) => {
      if (next <= 0) return prev.filter((line) => line.productId !== productId);
      return prev.map((line) =>
        line.productId === productId ? { ...line, qty: Math.min(product.qty, next) } : line,
      );
    });
  }

  function finishCash() {
    const result = checkout({ lines: rows, method: "cash", paid: total });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setCart([]);
    setCartOpen(false);
    setInvoice(result.sale);
    toast.success("تم البيع النقدي.");
  }

  function finishCredit() {
    const result = checkout({
      lines: rows,
      method: "credit",
      customerId,
      newCustomer: newName.trim() ? { name: newName, phone: newPhone, image: newImage } : undefined,
      paid: toNum(paid),
    });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setCart([]);
    setCreditOpen(false);
    setCartOpen(false);
    setNewName("");
    setNewPhone("");
    setNewImage("");
    setPaid("0");
    setInvoice(result.sale);
    toast.success("سُجّل الآجل وتحدّث رصيد العميل.");
  }

  const cartPanel = (
    <div className="grid gap-3">
      {rows.length === 0 ? (
        <p className="text-sm text-ink/60">السلة فارغة. اضغط صنفًا لإضافته.</p>
      ) : (
        <ul className="grid gap-2">
          {rows.map((row) => (
            <li key={row.productId} className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
              <ProductThumb image={row.product.image} name={row.product.name} className="h-12 w-12 rounded-lg" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{row.product.name}</p>
                <p className="text-xs text-ink/55">
                  <Money value={row.sellPrice} />
                </p>
              </div>
              <div className="flex items-center gap-1">
                <IconButton label="إنقاص" onClick={() => setQty(row.productId, row.qty - 1)}>
                  <Minus className="size-4" />
                </IconButton>
                <input
                  className="h-11 w-14 rounded-lg border border-ink/15 bg-bg text-center tabular-nums"
                  dir="ltr"
                  value={row.qty}
                  onChange={(event) => setQty(row.productId, toNum(event.target.value))}
                />
                <IconButton label="زيادة" onClick={() => setQty(row.productId, row.qty + 1)}>
                  <Plus className="size-4" />
                </IconButton>
                <IconButton label="حذف" onClick={() => setQty(row.productId, 0)}>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-1 border-t border-ink/10 pt-2 text-sm">
        <p className="flex justify-between">
          <span>الإجمالي</span>
          <Money value={total} className="font-bold" />
        </p>
        <p className="flex justify-between text-ink/60">
          <span>الربح المتوقع</span>
          <Money value={profit} />
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button disabled={rows.length === 0} onClick={finishCash}>
          نقدي
        </Button>
        <Button
          variant="line"
          disabled={rows.length === 0}
          onClick={() => {
            setCreditOpen(true);
            setPaid("0");
          }}
        >
          آجل
        </Button>
      </div>
    </div>
  );

  return (
    <div>
      <PageHead title="الكاشير" subtitle="بحث سريع، صورة الصنف، ثم نقدي أو آجل." />
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute top-3 start-3 size-5 text-ink/40" />
        <input
          className={`${fieldClass} ps-10`}
          placeholder="اسم الصنف أو الباركود"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="scroll-x mb-3 flex gap-2 overflow-x-auto">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={`h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${category === item ? "bg-primary text-surface" : "bg-surface text-ink"}`}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {products.map((product) => {
            const out = product.qty <= 0;
            return (
              <button
                key={product.id}
                type="button"
                disabled={out}
                onClick={() => add(product.id)}
                className="overflow-hidden rounded-2xl border border-ink/10 bg-surface text-start disabled:opacity-50"
              >
                <ProductThumb image={product.image} name={product.name} className="aspect-square w-full" />
                <span className="block p-2">
                  <span className="line-clamp-2 block font-semibold">{product.name}</span>
                  <span className="mt-1 block font-bold text-primary">
                    <Money value={product.sellPrice} />
                  </span>
                  <span className="block text-xs text-ink/55">
                    المتاح {product.qty} {product.unit}
                    {product.qty <= product.minQty ? " · ناقص" : ""}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <aside className="hidden rounded-2xl border border-ink/10 bg-surface p-3 lg:block">{cartPanel}</aside>
      </div>
      <button
        type="button"
        className="fixed inset-x-3 bottom-20 z-20 flex h-12 items-center justify-between rounded-2xl bg-primary px-4 font-semibold text-surface lg:hidden"
        onClick={() => setCartOpen(true)}
      >
        <span>السلة ({rows.length})</span>
        <Money value={total} />
      </button>
      <Modal open={cartOpen} title="السلة" onClose={() => setCartOpen(false)}>
        {cartPanel}
      </Modal>
      <Modal open={creditOpen} title="بيع آجل" onClose={() => setCreditOpen(false)}>
        <div className="grid gap-3">
          <p className="text-sm font-semibold">اختر العميل من صورته</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              className={`flex flex-col items-center rounded-2xl border p-2 text-center ${customerId ? "border-ink/10 bg-surface" : "border-primary bg-primary/10"}`}
              onClick={() => setCustomerId("")}
            >
              <span className="grid h-20 w-20 place-items-center rounded-2xl bg-bg text-sm font-bold text-primary">جديد</span>
              <span className="mt-1 text-sm font-bold">عميل جديد</span>
            </button>
            {data.customers.map((customer) => (
              <button
                key={customer.id}
                type="button"
                className={`flex flex-col items-center rounded-2xl border p-2 text-center ${customerId === customer.id ? "border-primary bg-primary/10" : "border-ink/10 bg-surface"}`}
                onClick={() => setCustomerId(customer.id)}
              >
                {customer.image ? (
                  <img src={customer.image} alt="" className="h-20 w-20 rounded-2xl bg-bg object-contain" />
                ) : (
                  <span className="grid h-20 w-20 place-items-center rounded-2xl bg-primary/10 font-display text-3xl font-bold text-primary">
                    {customer.name.trim().slice(0, 1) || "ع"}
                  </span>
                )}
                <span className="mt-1 line-clamp-2 text-sm font-bold">{customer.name}</span>
              </button>
            ))}
          </div>
          {!customerId ? (
            <>
              <Field label="اسم العميل">
                <input className={fieldClass} value={newName} onChange={(event) => setNewName(event.target.value)} />
              </Field>
              <Field label="الهاتف">
                <input className={fieldClass} dir="ltr" value={newPhone} onChange={(event) => setNewPhone(event.target.value)} />
              </Field>
              <ImagePicker value={newImage} onChange={setNewImage} />
            </>
          ) : (
            <CustomerPreview id={customerId} />
          )}
          <Field label="مدفوع الآن">
            <input className={fieldClass} dir="ltr" inputMode="decimal" value={paid} onChange={(event) => setPaid(event.target.value)} />
          </Field>
          <p className="text-sm text-ink/65">
            المتبقي على العميل: <Money value={Math.max(0, total - toNum(paid))} />
          </p>
          <Button onClick={finishCredit}>تأكيد الآجل</Button>
        </div>
      </Modal>
      <InvoiceDialog sale={invoice} shopName={data.shopName} onClose={() => setInvoice(null)} />
    </div>
  );
}

function CustomerPreview({ id }: { id: string }) {
  const customer = useShop((s) => s.data.customers.find((c) => c.id === id));
  if (!customer) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl bg-bg p-2">
      {customer.image ? (
        <img src={customer.image} alt="" className="h-12 w-12 rounded-full object-cover" />
      ) : (
        <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 font-bold text-primary">
          {customer.name.slice(0, 1)}
        </span>
      )}
      <span>
        <span className="block font-semibold">{customer.name}</span>
        <span className="block text-xs text-ink/55" dir="ltr">
          {customer.phone}
        </span>
      </span>
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} className="grid h-11 w-10 place-items-center rounded-lg border border-ink/10" onClick={onClick}>
      {children}
    </button>
  );
}
