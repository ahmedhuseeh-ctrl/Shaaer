import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { compressImage } from "@/lib/shop/image";
import { formatMoney, relativeTime } from "@/lib/shop/money";

const buttonStyles = {
  primary: "bg-primary text-surface hover:opacity-90",
  gold: "bg-gold text-ink hover:opacity-90",
  line: "border border-ink/15 bg-surface text-ink hover:bg-ink/5",
  ghost: "text-primary hover:bg-primary/10",
  danger: "border border-primary/30 bg-primary/10 text-primary hover:bg-primary/15",
} as const;

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
        buttonStyles[variant],
        className,
      )}
      {...props}
    />
  );
}

export const fieldClass =
  "h-11 w-full rounded-xl border border-ink/15 bg-bg px-3 text-base text-ink outline-none focus:border-primary";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold text-ink">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "max-h-[92vh] w-full overflow-auto rounded-t-2xl bg-surface p-4 shadow-xl sm:rounded-2xl",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-ink/5"
            onClick={onClose}
            aria-label="إغلاق"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm leading-relaxed text-ink/75">{body}</p>
      <div className="mt-4 flex gap-2">
        <Button
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
        <Button variant="line" onClick={onClose}>
          تراجع
        </Button>
      </div>
    </Modal>
  );
}

export function Money({ value, className }: { value: number; className?: string }) {
  return (
    <span dir="ltr" className={cn("tabular-nums", className)}>
      {formatMoney(value)}
    </span>
  );
}

export function ProductThumb({
  image,
  name,
  className,
}: {
  image?: string;
  name: string;
  className?: string;
}) {
  if (image) {
    return <img src={image} alt="" className={cn("object-cover", className)} />;
  }
  return (
    <span
      className={cn(
        "grid place-items-center bg-primary/10 font-display text-lg font-bold text-primary",
        className,
      )}
    >
      {name.trim().slice(0, 1) || "ب"}
    </span>
  );
}

export function ImagePicker({
  value,
  onChange,
  label = "صورة",
  previewClassName = "h-16 w-16",
}: {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  previewClassName?: string;
}) {
  const camId = useId();
  const fileId = useId();
  async function take(file?: File) {
    if (!file) return;
    try {
      onChange(await compressImage(file));
    } catch {
      toast.error("تعذّر ضغط الصورة. جرّب صورة أصغر.");
    }
  }
  return (
    <div className="flex items-center gap-3">
      <ProductThumb image={value} name={label} className={cn("shrink-0 rounded-2xl", previewClassName)} />
      <div className="flex flex-wrap gap-2">
        <label htmlFor={camId} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-ink/15 bg-surface px-3 text-sm font-semibold">
          <Camera className="size-4" />
          كاميرا
          <input
            id={camId}
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(event) => {
              void take(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        <label htmlFor={fileId} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-ink/15 bg-surface px-3 text-sm font-semibold">
          <ImagePlus className="size-4" />
          المعرض
          <input
            id={fileId}
            className="sr-only"
            type="file"
            accept="image/*"
            onChange={(event) => {
              void take(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {value ? (
          <Button variant="ghost" onClick={() => onChange("")}>
            حذف
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function PageHead({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-ink/60">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function SavedLabel({ ts }: { ts: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);
  return <span>آخر حفظ {relativeTime(ts, now)}</span>;
}

export function Notice({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-gold/40 bg-gold/15 px-3 py-3 text-sm">
      <p>{message}</p>
      <button type="button" className="shrink-0 font-semibold text-primary" onClick={onClose}>
        إخفاء
      </button>
    </div>
  );
}
