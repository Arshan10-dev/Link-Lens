import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { cssColor, useThemeKey } from '../../lib/colors.js';

export default function TrendArea({ trend }) {
  useThemeKey();
  const acc = cssColor('--accent');
  const dan = cssColor('--danger');
  return (
    <div className="h-28" role="img" aria-label={`Investigations per day over the last 14 days. Total ${trend.reduce((s, t) => s + t.count, 0)}, high risk ${trend.reduce((s, t) => s + t.highRisk, 0)}.`}>
      <ResponsiveContainer>
        <AreaChart data={trend} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
          <defs><linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={acc} stopOpacity={0.45} /><stop offset="100%" stopColor={acc} stopOpacity={0} /></linearGradient></defs>
          <XAxis dataKey="date" hide />
          <Tooltip contentStyle={{ background: cssColor('--raised'), border: 'none', borderRadius: 12, fontSize: 12, color: cssColor('--ink') }} labelFormatter={(d) => new Date(d).toLocaleDateString()} formatter={(v, n) => [v, n === 'count' ? 'Investigations' : 'High risk']} />
          <Area type="monotone" dataKey="count" stroke={acc} strokeWidth={2} fill="url(#gA)" isAnimationActive={false} />
          <Area type="monotone" dataKey="highRisk" stroke={dan} strokeWidth={2} fill="none" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
