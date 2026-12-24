import { useMemo, useState } from "react";
import { toast } from "sonner";
import { toNum } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import type { Product } from "@/lib/shop/types";
import { Button, ConfirmDialog, Field, fieldClass, ImagePicker, Modal, Money, PageHead, ProductThumb } from "./ui";

const CATEGORIES = ["حبوب", "زيوت", "بقالة جافة", "مشروبات", "ألبان", "خضار", "منظفات", "أخرى"];
const UNITS = ["قطعة", "كجم", "لتر", "علبة", "كيس", "زجاجة", "طبق"];

const blank = {
  name: "",
  category: "بقالة جافة",
  barcode: "",
  buyPrice: "",
  sellPrice: "",
  qty: "",
  minQty: "3",
  unit: "قطعة",
  image: "",
};

export function Inventory() {
  const data = useShop((s) => s.data);
  const addProduct = useShop((s) => s.addProduct);
  const updateProduct = useShop((s) => s.updateProduct);
  const archiveProduct = useShop((s) => s.archiveProduct);
  const receiveSupply = useShop((s) => s.receiveSupply);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editor, setEditor] = useState<null | { id?: string; form: typeof blank }>(null);
  const [supplyFor, setSupplyFor] = useState<Product | null>(null);
  const [qty, setQty] = useState("");
  const [cost, setCost] = useState("");
  const [supplier, setSupplier] = useState("");
  const [archiveId, setArchiveId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const extra = data.products.map((p) => p.category);
    return [...new Set([...CATEGORIES, ...extra])];
  }, [data.products]);

  const list = data.products.filter((product) => {
    if (!showArchived && product.archived) return false;
    if (!query.trim()) return true;
    return `${product.name} ${product.barcode} ${product.category}`.includes(query.trim());
  });

  function openNew() {
    setEditor({ form: { ...blank } });
  }

  function openEdit(product: Product) {
    setEditor({
      id: product.id,
      form: {
        name: product.name,
        category: product.category,
        barcode: product.barcode,
        buyPrice: String(product.buyPrice),
        sellPrice: String(product.sellPrice),
        qty: String(product.qty),
        minQty: String(product.minQty),
        unit: product.unit,
        image: product.image,
      },
    });
  }

  function saveProduct() {
    if (!editor) return;
    const form = editor.form;
    if (!form.name.trim()) {
      toast.error("اكتب اسم الصنف.");
      return;
    }
    const payload = {
      name: form.name,
      category: form.category,
      barcode: form.barcode,
      buyPrice: toNum(form.buyPrice),
      sellPrice: toNum(form.sellPrice),
      qty: toNum(form.qty),
      minQty: toNum(form.minQty),
      unit: form.unit,
      image: form.image,
    };
    if (editor.id) updateProduct(editor.id, payload);
    else addProduct(payload);
    toast.success(editor.id ? "تم تعديل الصنف." : "أُضيف الصنف وظهر فورًا.");
    setEditor(null);
  }

  function saveSupply() {
    if (!supplyFor) return;
    const error = receiveSupply({
      productId: supplyFor.id,
      qty: toNum(qty),
      unitCost: toNum(cost || supplyFor.buyPrice),
      supplier,
    });
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("تم التوريد. خُصمت التكلفة من سيولة الجرد فورًا.");
    setSupplyFor(null);
    setQty("");
    setCost("");
    setSupplier("");
  }

  return (
    <div>
      <PageHead
        title="المخزون"
        subtitle="جدول الجرد. التوريد يزيد الكمية ويخصم تكلفته من الكاش فورًا."
        action={<Button onClick={openNew}>صنف جديد</Button>}
      />
      <div className="mb-3 flex gap-2">
        <input className={fieldClass} placeholder="بحث في الأصناف" value={query} onChange={(event) => setQuery(event.target.value)} />
        <Button variant={showArchived ? "primary" : "line"} onClick={() => setShowArchived((v) => !v)}>
          المؤرشف
        </Button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-ink/10 bg-surface">
        <div className="hidden grid-cols-[1.5fr_0.7fr_0.8fr_0.8fr] gap-2 border-b border-ink/10 px-3 py-2 text-xs font-semibold text-ink/50 sm:grid">
          <span>الصنف</span>
          <span>الكمية</span>
          <span>سعر الشراء</span>
          <span>سعر البيع</span>
        </div>
        <ul>
        {list.map((product) => (
          <li key={product.id} className="border-b border-dashed border-ink/10 p-3 last:border-0">
            <div className="grid items-center gap-3 sm:grid-cols-[1.5fr_0.7fr_0.8fr_0.8fr]">
              <div className="flex items-center gap-3">
                <ProductThumb image={product.image} name={product.name} className="h-14 w-14 rounded-xl" />
                <div className="min-w-0">
                  <p className="font-bold">
                    {product.name}
                    {product.archived ? " · مؤرشف" : ""}
                  </p>
                  <p className="text-xs text-ink/50">{product.category}</p>
                </div>
              </div>
              <p className={`text-sm tabular-nums ${product.qty <= product.minQty ? "font-bold text-primary" : ""}`} dir="ltr">
                <span className="me-1 text-xs text-ink/45 sm:hidden">الكمية</span>
                {product.qty} {product.unit}
              </p>
              <p className="text-sm">
                <span className="me-1 text-xs text-ink/45 sm:hidden">شراء</span>
                <Money value={product.buyPrice} />
              </p>
              <p className="text-sm font-bold">
                <span className="me-1 text-xs font-normal text-ink/45 sm:hidden">بيع</span>
                <Money value={product.sellPrice} />
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="line" onClick={() => openEdit(product)}>
                تعديل
              </Button>
              <Button
                variant="gold"
                onClick={() => {
                  setSupplyFor(product);
                  setCost(String(product.buyPrice));
                }}
              >
                توريد
              </Button>
              {!product.archived ? (
                <Button variant="danger" onClick={() => setArchiveId(product.id)}>
                  أرشفة
                </Button>
              ) : null}
            </div>
          </li>
        ))}
        </ul>
      </div>

      <Modal open={!!editor} title={editor?.id ? "تعديل صنف" : "صنف جديد"} onClose={() => setEditor(null)}>
        {editor ? (
          <div className="grid gap-3">
            <ImagePicker
              value={editor.form.image}
              onChange={(image) => setEditor({ ...editor, form: { ...editor.form, image } })}
            />
            <Field label="الاسم">
              <input className={fieldClass} value={editor.form.name} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, name: event.target.value } })} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="الفئة">
                <input className={fieldClass} list="cats" value={editor.form.category} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, category: event.target.value } })} />
                <datalist id="cats">
                  {categories.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </Field>
              <Field label="الوحدة">
                <input className={fieldClass} list="units" value={editor.form.unit} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, unit: event.target.value } })} />
                <datalist id="units">
                  {UNITS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </Field>
            </div>
            <Field label="الباركود">
              <input className={fieldClass} dir="ltr" value={editor.form.barcode} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, barcode: event.target.value } })} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="سعر الشراء">
                <input className={fieldClass} dir="ltr" inputMode="decimal" value={editor.form.buyPrice} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, buyPrice: event.target.value } })} />
              </Field>
              <Field label="سعر البيع">
                <input className={fieldClass} dir="ltr" inputMode="decimal" value={editor.form.sellPrice} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, sellPrice: event.target.value } })} />
              </Field>
              <Field label={editor.id ? "الجرد الحالي" : "كمية الافتتاح"}>
                <input className={fieldClass} dir="ltr" inputMode="decimal" value={editor.form.qty} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, qty: event.target.value } })} />
              </Field>
              <Field label="حد التنبيه">
                <input className={fieldClass} dir="ltr" inputMode="decimal" value={editor.form.minQty} onChange={(event) => setEditor({ ...editor, form: { ...editor.form, minQty: event.target.value } })} />
              </Field>
            </div>
            <Button onClick={saveProduct}>حفظ</Button>
          </div>
        ) : null}
      </Modal>

      <Modal open={!!supplyFor} title={supplyFor ? `توريد ${supplyFor.name}` : "توريد"} onClose={() => setSupplyFor(null)}>
        <div className="grid gap-3">
          <Field label="الكمية الواردة">
            <input className={fieldClass} dir="ltr" inputMode="decimal" value={qty} onChange={(event) => setQty(event.target.value)} />
          </Field>
          <Field label="سعر شراء الوحدة">
            <input className={fieldClass} dir="ltr" inputMode="decimal" value={cost} onChange={(event) => setCost(event.target.value)} />
          </Field>
          <Field label="المورد">
            <input className={fieldClass} value={supplier} onChange={(event) => setSupplier(event.target.value)} />
          </Field>
          <Button onClick={saveSupply}>تسجيل التوريد</Button>
        </div>
      </Modal>
      <ConfirmDialog
        open={!!archiveId}
        title="أرشفة الصنف"
        body="يختفي من الكاشير وتبقى فواتيره القديمة. لا يُحذف السجل."
        confirmLabel="أرشفة"
        onClose={() => setArchiveId(null)}
        onConfirm={() => {
          if (archiveId) archiveProduct(archiveId);
        }}
      />
    </div>
  );
}
