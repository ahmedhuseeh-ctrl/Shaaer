import { useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { reviewStatus } from "@/lib/shop/metrics";
import { formatWhen } from "@/lib/shop/money";
import { useShop } from "@/lib/shop/store";
import { Button, fieldClass, PageHead } from "./ui";

const CHECKS = [
  { id: "clean", q: "هل المحل نظيف ومرتب؟" },
  { id: "prices", q: "هل الأسعار ظاهرة للزبون؟" },
  { id: "stock", q: "هل الأصناف الأساسية متوفرة؟" },
  { id: "speed", q: "هل الخدمة سريعة؟" },
  { id: "credit", q: "هل الآجل مُسجَّل ومُتابَع؟" },
  { id: "machine", q: "هل رصيد المكنة معروف ومُحدَّث؟" },
];

const STARS = [
  { id: "quality", q: "جودة البضاعة" },
  { id: "time", q: "الالتزام بالمواعيد" },
  { id: "order", q: "ترتيب المخزون" },
  { id: "customers", q: "رضا الزبائن" },
  { id: "finance", q: "الانضباط المالي" },
];

export function ReviewPage() {
  const data = useShop((s) => s.data);
  const addReview = useShop((s) => s.addReview);
  const status = reviewStatus(data.firstSaleAt);
  const [checks, setChecks] = useState<Record<string, boolean | null>>(
    Object.fromEntries(CHECKS.map((item) => [item.id, null])),
  );
  const [stars, setStars] = useState<Record<string, number>>(Object.fromEntries(STARS.map((item) => [item.id, 0])));
  const [note, setNote] = useState("");

  function save() {
    if (!status.open) return;
    if (CHECKS.some((item) => checks[item.id] === null) || STARS.some((item) => stars[item.id]! < 1)) {
      toast.error("أجب عن كل الأسئلة واختر النجوم.");
      return;
    }
    addReview({
      checks: CHECKS.map((item) => ({ id: item.id, yes: Boolean(checks[item.id]) })),
      stars: STARS.map((item) => ({ id: item.id, value: stars[item.id]! })),
      note,
    });
    toast.success("حُفظ التقييم على هذا الجهاز.");
    setNote("");
  }

  return (
    <div>
      <PageHead
        title="تقييم المحل"
        subtitle="تُفعَّل بعد 5 أيام فعلية من أول فاتورة بيع، وتُحفظ محليًا."
      />
      <section className="mb-4 rounded-2xl border border-ink/10 bg-surface p-4">
        {!data.firstSaleAt ? (
          <p>لم يُسجَّل بيع بعد. العدّاد يبدأ من أول فاتورة في الكاشير، والمتبقي 5 أيام.</p>
        ) : status.open ? (
          <p className="font-semibold text-primary">اكتملت الخمسة أيام. صفحة التقييم مفعّلة.</p>
        ) : (
          <div>
            <p className="text-lg font-bold">متبقي {status.left} من 5 أيام</p>
            <p className="mt-1 text-sm text-ink/65">
              مضى {status.passed} أيام. الموعد المتوقع للفتح: {status.unlockLabel}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full bg-gold" style={{ width: `${(status.passed / 5) * 100}%` }} />
            </div>
          </div>
        )}
      </section>
      <fieldset disabled={!status.open} className={status.open ? "grid gap-4" : "grid gap-4 opacity-60"}>
        <div className="grid gap-2">
          {CHECKS.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface px-3 py-2">
              <p className="font-semibold">{item.q}</p>
              <div className="flex gap-2">
                <Choice active={checks[item.id] === true} label="نعم" onClick={() => setChecks({ ...checks, [item.id]: true })} />
                <Choice active={checks[item.id] === false} label="لا" onClick={() => setChecks({ ...checks, [item.id]: false })} />
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-2">
          {STARS.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface px-3 py-2">
              <p className="font-semibold">{item.q}</p>
              <div className="flex">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="grid h-11 w-10 place-items-center"
                    aria-label={`${value} من 5`}
                    onClick={() => setStars({ ...stars, [item.id]: value })}
                  >
                    <Star className={`size-5 ${value <= (stars[item.id] ?? 0) ? "fill-gold text-gold" : "text-ink/25"}`} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <textarea
          className={`${fieldClass} h-24 py-2`}
          placeholder="ملاحظة للمالك"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <Button onClick={save} disabled={!status.open}>
          حفظ التقييم
        </Button>
      </fieldset>
      <h2 className="mb-2 mt-6 font-bold">سجل التقييمات</h2>
      {data.reviews.length === 0 ? (
        <p className="text-sm text-ink/60">لا تقييمات محفوظة بعد.</p>
      ) : (
        <ul className="grid gap-2">
          {data.reviews.map((review) => (
            <li key={review.id} className="rounded-2xl bg-surface p-3 text-sm">
              <p className="font-semibold">{formatWhen(review.createdAt)}</p>
              <p className="text-ink/65">
                نعم {review.checks.filter((c) => c.yes).length} من {review.checks.length} · متوسط النجوم{" "}
                {(review.stars.reduce((sum, star) => sum + star.value, 0) / Math.max(1, review.stars.length)).toFixed(1)}
              </p>
              {review.note ? <p className="mt-1">{review.note}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Choice({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-11 rounded-xl px-4 font-semibold ${active ? "bg-primary text-surface" : "border border-ink/15"}`}
    >
      {label}
    </button>
  );
}
