import type { Sale } from "@/lib/shop/types";
import { formatQty, formatWhen } from "@/lib/shop/money";
import { Button, Modal, Money, ProductThumb } from "./ui";

export function InvoiceDialog({
  sale,
  shopName,
  onClose,
}: {
  sale: Sale | null;
  shopName: string;
  onClose: () => void;
}) {
  return (
    <Modal open={!!sale} title={sale ? `فاتورة ${sale.number}` : "فاتورة"} onClose={onClose}>
      {sale ? (
        <div id="invoice-print" className="grid gap-3">
          <div>
            <p className="font-display text-xl font-extrabold text-primary">{shopName}</p>
            <p className="text-sm text-ink/60">{formatWhen(sale.createdAt)}</p>
            <p className="text-sm">{sale.method === "cash" ? "نقدي" : `آجل · ${sale.customerName}`}</p>
          </div>
          <ul className="grid gap-2">
            {sale.lines.map((line, index) => (
              <li key={`${line.productId}-${index}`} className="flex items-center gap-2 text-sm">
                <ProductThumb image={line.image} name={line.name} className="h-10 w-10 rounded-lg" />
                <span className="min-w-0 flex-1">
                  {line.name}
                  <span className="block text-ink/55" dir="ltr">
                    {formatQty(line.qty)} × {line.sellPrice}
                  </span>
                </span>
                <Money value={line.qty * line.sellPrice} />
              </li>
            ))}
          </ul>
          <div className="grid gap-1 border-t border-ink/10 pt-2 text-sm">
            <Row label="الإجمالي" value={sale.total} />
            <Row label="المدفوع" value={sale.paid} />
            <Row label="المتبقي" value={Math.max(0, sale.total - sale.paid)} />
            <Row label="الربح" value={sale.profit} />
          </div>
          <div className="flex gap-2 print:hidden">
            <Button onClick={() => window.print()}>طباعة</Button>
            <Button variant="line" onClick={onClose}>
              إغلاق
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <p className="flex justify-between gap-3">
      <span>{label}</span>
      <Money value={value} />
    </p>
  );
}
