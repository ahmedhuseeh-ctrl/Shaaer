import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { last7DayProfit } from "@/lib/shop/metrics";
import { formatMoney } from "@/lib/shop/money";
import type { ShopData } from "@/lib/shop/types";

export function WeekChart({ data }: { data: ShopData }) {
  const rows = last7DayProfit(data);
  return (
    <div dir="ltr" className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows}>
          <XAxis dataKey="label" tick={{ fill: "var(--color-ink)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis hide />
          <Tooltip
            formatter={(value) => formatMoney(Number(value))}
            labelFormatter={(label) => String(label)}
            cursor={{ fill: "var(--color-bg)" }}
          />
          <Bar dataKey="profit" fill="var(--color-primary)" radius={8} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
