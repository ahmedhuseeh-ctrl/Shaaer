export const TZ = "Africa/Cairo";

export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function roundQty(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1000) / 1000;
}

export function toNum(v: string | number): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

export function formatMoney(n: number): string {
  const v = round2(n);
  const body = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(v));
  return `${v < 0 ? "−" : ""}${body} ج.م`;
}

export function formatQty(n: number): string {
  const v = roundQty(n);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(v);
}

export function cairoDayKey(ts: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ts);
}

export function calendarDaysBetween(from: number, to: number): number {
  const a = cairoDayKey(from).split("-").map(Number);
  const b = cairoDayKey(to).split("-").map(Number);
  const utcA = Date.UTC(a[0]!, a[1]! - 1, a[2]!);
  const utcB = Date.UTC(b[0]!, b[1]! - 1, b[2]!);
  return Math.round((utcB - utcA) / 86_400_000);
}

export function formatWhen(ts: number): string {
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: TZ,
    numberingSystem: "latn",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(ts);
}

export function formatDay(ts: number): string {
  return new Intl.DateTimeFormat("ar-EG", {
    timeZone: TZ,
    numberingSystem: "latn",
    day: "numeric",
    month: "short",
  }).format(ts);
}

export function relativeTime(ts: number, now: number): string {
  if (!ts) return "لم يُحفظ بعد";
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 15) return "الآن";
  if (s < 60) return `قبل ${s} ث`;
  const m = Math.round(s / 60);
  if (m < 60) return `قبل ${m} د`;
  const h = Math.round(m / 60);
  if (h < 24) return `قبل ${h} س`;
  return `قبل ${Math.round(h / 24)} ي`;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function norm(s: string): string {
  return s
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const IMAGE_OK = /^data:image\/(jpeg|png|webp);base64,/i;

export function cleanImage(value: unknown): string {
  if (typeof value !== "string") return "";
  if (!IMAGE_OK.test(value)) return "";
  if (value.length > 180_000) return "";
  return value;
}

export type RangeKey = "today" | "week" | "month" | "all";

export function inRange(ts: number, range: RangeKey, now = Date.now()): boolean {
  if (range === "all") return true;
  const key = cairoDayKey(ts);
  const today = cairoDayKey(now);
  if (range === "today") return key === today;
  const days = range === "week" ? 7 : 30;
  const [y, m, d] = today.split("-").map(Number);
  const start = Date.UTC(y!, m! - 1, d! - (days - 1));
  const [yy, mm, dd] = key.split("-").map(Number);
  const cur = Date.UTC(yy!, mm! - 1, dd!);
  return cur >= start && cur <= Date.UTC(y!, m! - 1, d!);
}
