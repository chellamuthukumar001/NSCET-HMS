import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line, Cell,
} from 'recharts';
import { fmtDate, fmtMoney } from '../../utils/format';

// Validated categorical order (indigo/blue, orange, emerald, amber) — assigned by entity, never cycled.
export const SERIES = ['#4f46e5', '#f97316', '#10b981', '#f59e0b'];
const GRID = '#e2e8f0';
const AXIS = { fontSize: 11, fill: '#64748b' };
const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  fontSize: 12,
  backgroundColor: 'rgba(255,255,255,0.96)',
  boxShadow: '0 10px 25px -5px rgba(15,23,42,0.1)',
};

export function ChartEmpty() {
  return <div className="flex h-56 items-center justify-center rounded-xl bg-slate-50/70 text-sm text-slate-400">No data for this period</div>;
}

/** Stacked bed status per hostel. */
export function OccupancyChart({ data }) {
  if (!data?.length) return <ChartEmpty />;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
        <XAxis dataKey="code" tickFormatter={(c) => `Hostel ${c}`} tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(148,163,184,.12)' }} labelFormatter={(c, p) => p?.[0]?.payload?.name || c} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Bar dataKey="occupied" name="Occupied" stackId="a" fill={SERIES[0]} stroke="#fff" strokeWidth={2} />
        <Bar dataKey="available" name="Available" stackId="a" fill={SERIES[2]} stroke="#fff" strokeWidth={2} />
        <Bar dataKey="unavailable" name="Maintenance / blocked" stackId="a" fill={SERIES[1]} stroke="#fff" strokeWidth={2} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Daily attendance % (single series, so no legend box). */
export function AttendanceTrend({ data }) {
  if (!data?.length) return <ChartEmpty />;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
        <XAxis dataKey="date" tickFormatter={(d) => fmtDate(d).slice(0, 6)} tick={AXIS} axisLine={false} tickLine={false} minTickGap={16} />
        <YAxis domain={[(min) => Math.max(0, Math.floor(min / 10) * 10), 100]} tickFormatter={(v) => `${v}%`} tick={AXIS} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={fmtDate}
          formatter={(v, n, p) => (n === 'percentage' ? [`${v}% (${p.payload.present} present, ${p.payload.absent} absent)`, 'Attendance'] : [v, n])} />
        <Line type="monotone" dataKey="percentage" stroke={SERIES[0]} strokeWidth={2.5} dot={{ r: 3.5, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5.5, fill: SERIES[0] }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Horizontal bars for one measure across categories (status-coloured when a row has `color`). */
export function CategoryBars({ data, valueFormatter = (v) => v, height = 220, nameKey = 'name', valueKey = 'value' }) {
  if (!data?.length || data.every((d) => !d[valueKey])) return <ChartEmpty />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, left: 8, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid horizontal={false} stroke={GRID} strokeDasharray="3 3" />
        <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} tickFormatter={valueFormatter} allowDecimals={false} />
        <YAxis type="category" dataKey={nameKey} tick={{ ...AXIS, fill: '#334155' }} axisLine={false} tickLine={false} width={115} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(148,163,184,.12)' }} formatter={(v) => [valueFormatter(v), '']} separator="" />
        <Bar dataKey={valueKey} radius={[0, 6, 6, 0]} label={{ position: 'right', fontSize: 11, fontWeight: 600, fill: '#334155', formatter: valueFormatter }}>
          {data.map((d) => <Cell key={d[nameKey]} fill={d.color || SERIES[0]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export const moneyShort = (v) => (v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : fmtMoney(v));
