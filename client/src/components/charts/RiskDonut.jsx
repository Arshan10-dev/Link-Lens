import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { cssColor, useThemeKey } from '../../lib/colors.js';
import { LEVELS } from '../../lib/risk.js';

export default function RiskDonut({ byLevel, total }) {
  useThemeKey();
  const data = Object.keys(LEVELS).map((k) => ({ key: k, name: LEVELS[k].label, value: byLevel[k] || 0 })).filter((d) => d.value > 0);
  return (
    <div className="relative h-44 w-44 shrink-0" role="img" aria-label={`Risk distribution: ${Object.keys(LEVELS).map((k) => `${byLevel[k] || 0} ${LEVELS[k].label}`).join(', ')}`}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" innerRadius={56} outerRadius={78} paddingAngle={data.length > 1 ? 3 : 0} cornerRadius={5} stroke="none" isAnimationActive={false}>
            {data.map((d) => <Cell key={d.key} fill={cssColor(LEVELS[d.key].var)} />)}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-3xl font-bold">{total}</span><span className="text-xs text-muted">recent</span></div>
    </div>
  );
}
