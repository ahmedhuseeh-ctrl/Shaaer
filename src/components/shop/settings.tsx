import { useEffect, useState } from "react";
import { toast } from "sonner";
import { resolveAccessGate } from "@/lib/shop/access";
import { chooseBackupFolder, downloadBackup, parseBackup, requestKeepStorage } from "@/lib/shop/storage";
import { useShop } from "@/lib/shop/store";
import { Button, ConfirmDialog, Field, fieldClass, PageHead, SavedLabel } from "./ui";
import { VaultButton } from "./vault";

export function SettingsPage() {
  const data = useShop((s) => s.data);
  const setShopName = useShop((s) => s.setShopName);
  const setBackupLabel = useShop((s) => s.setBackupLabel);
  const importData = useShop((s) => s.importData);
  const clearAll = useShop((s) => s.clearAll);
  const [name, setName] = useState(data.shopName);
  const [lockLabel, setLockLabel] = useState("جارٍ قراءة رمز التجربة...");
  const [desktop, setDesktop] = useState(false);
  const [android, setAndroid] = useState(false);
  const [folderHint, setFolderHint] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setDesktop(Boolean(window.bashayerDesktop));
    setAndroid(/Android/i.test(navigator.userAgent));
    void resolveAccessGate().then((gate) => {
      setLockLabel(gate.enabled ? "قفل التجربة مُفعَّل من ملف access-code.json" : "قفل التجربة معطّل. المالك يدخل مباشرة دون رمز.");
    });
    void window.bashayerDesktop?.getBackupDir().then((dir) => {
      if (dir) setFolderHint(dir);
    });
  }, []);

  async function pickFolder() {
    try {
      const namePicked = await chooseBackupFolder();
      if (!namePicked) {
        toast.error(
          android
            ? "تعذّر اختيار المجلد. اسمح بالتخزين في كروم أو نزّل ملف النسخة."
            : "اختيار المجلد غير متاح هنا. نزّل ملف النسخة، أو استخدم نسخة ويندوز.",
        );
        return;
      }
      setBackupLabel(namePicked);
      setFolderHint(namePicked);
      toast.success("سيُحفظ الملف bashayer-backup.json في هذا المجلد مع الحفظ التلقائي.");
    } catch {
      toast.error("أُلغي اختيار المجلد أو رُفضت الصلاحية.");
    }
  }

  async function keep() {
    const ok = await requestKeepStorage();
    toast.success(ok ? "المتصفح سيُبقي بيانات المحل قدر الإمكان." : "المتصفح لم يؤكد الحماية الدائمة، والحفظ المحلي مستمر.");
  }

  async function onImport(file?: File) {
    if (!file) return;
    if (file.size > 20_000_000) {
      toast.error("الملف أكبر من الحد المسموح.");
      return;
    }
    try {
      const parsed = parseBackup(JSON.parse(await file.text()) as unknown);
      if (!parsed) {
        toast.error("الملف ليس نسخة من بشاير الخير.");
        return;
      }
      importData(parsed);
      setName(parsed.shopName);
      toast.success("تم الاستيراد.");
    } catch {
      toast.error("تعذّر قراءة الملف.");
    }
  }

  return (
    <div>
      <PageHead title="الإعدادات" subtitle="الحفظ على الجهاز، والنسخ بين الأجهزة، دون اشتراط إنترنت." />
      <section className="mb-4 grid gap-3 rounded-2xl border border-ink/10 bg-surface p-4">
        <p className="text-sm text-ink/70">
          <SavedLabel ts={data.lastSavedAt} /> · حفظ فوري عند كل حركة، وإعادة حفظ كل 3 دقائق.
        </p>
        <Field label="اسم المحل">
          <input className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} onBlur={() => setShopName(name)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button variant="line" onClick={() => downloadBackup(data)}>
            تصدير نسخة
          </Button>
          <label className="inline-flex h-11 cursor-pointer items-center rounded-xl border border-ink/15 bg-surface px-4 text-sm font-semibold">
            استيراد نسخة
            <input
              className="sr-only"
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                void onImport(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <Button variant="gold" onClick={() => void pickFolder()}>
            {desktop ? "مجلد النسخ على ويندوز" : android ? "مجلد النسخ على أندرويد" : "اختيار مجلد النسخ"}
          </Button>
          <Button variant="line" onClick={() => void keep()}>
            إبقاء البيانات على الجهاز
          </Button>
        </div>
        <p className="text-sm text-ink/60">
          المجلد الحالي: {folderHint || data.backupDirLabel || "لم يُحدَّد. التصدير اليدوي يعمل في كل الأحوال."}
        </p>
        <p className="text-sm text-ink/60">
          باسورد بطاقة الجرد يُنسخ مع الملف بصيغة مجزّأة (ملح وتجزئة)، كحماية تشغيلية للواجهة بعد الاستيراد، وليس تشفيرًا لكامل بيانات المحل.
        </p>
        <p className="text-sm text-ink/60">
          النسخة تشمل الأرصدة القديمة المرحّلة مع الفواتير. تحصيل الرصيد القديم يزيد السيولة ولا يُسجَّل ربح بيع جديد.
        </p>
        {android ? (
          <p className="text-sm text-ink/60">على أندرويد اسمح بالتخزين عند الطلب، ثم حدّد مجلد النسخ من كروم. إن لم يظهر المنتقي، نزّل ملف JSON وانقله.</p>
        ) : null}
      </section>
      <section className="mb-4 rounded-2xl border border-ink/10 bg-surface p-4">
        <h2 className="font-bold">باسورد الحماية</h2>
        <p className="mt-1 text-sm text-ink/70">
          كلمة واحدة لإخفاء الأرقام ولقفل الجرد. التغيير من هنا أو من القفل، والحفظ مجزّأ داخل النسخة.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <VaultButton />
        </div>
      </section>
      <section className="mb-4 rounded-2xl border border-ink/10 bg-surface p-4">
        <h2 className="font-bold">شاشة القفل التجريبية</h2>
        <p className="mt-1 text-sm text-ink/70">{lockLabel}</p>
        <p className="mt-2 text-sm text-ink/60">
          التفعيل من ملف access-code.json فقط: enabled وcode. التشغيل العادي للمالك يبقى بدون حجب طالما الملف معطّل.
        </p>
      </section>
      <section className="rounded-2xl border border-primary/20 bg-surface p-4">
        <h2 className="font-bold">مسح بيانات هذا الجهاز</h2>
        <p className="mt-1 text-sm text-ink/70">يمسح الأصناف والفواتير والعملاء وعدادات الكروت. صدّر نسخة أولًا إن كنت تحتاجها.</p>
        <Button className="mt-3" variant="danger" onClick={() => setConfirmClear(true)}>
          مسح الكل
        </Button>
      </section>
      <ConfirmDialog
        open={confirmClear}
        title="مسح بيانات المحل"
        body="هذا الإجراء على هذا الجهاز فقط. لا يمكن التراجع إلا باستيراد نسخة محفوظة."
        confirmLabel="مسح الآن"
        onClose={() => setConfirmClear(false)}
        onConfirm={clearAll}
      />
    </div>
  );
}
