import { levelMeta } from '../../lib/risk.js';

const R = 52;
const ARC = 0.75; // 270 degrees
const CIRC = 2 * Math.PI * R;

/**
 * The gauge plots the indicator score (0-100), the exact quantity the backend produces by summing finding points.
 * Tick marks sit at the model's thresholds (20 / 45 / 70). The words never say "safe".
 */
export default function RiskGauge({ score = 0, level = 'low', confidence, size = 176, compact = false }) {
  const m = levelMeta(level);
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const ticks = [20, 45, 70];
  const pos = (v, r) => { const a = (135 + v * 2.7) * (Math.PI / 180); return [60 + r * Math.cos(a), 60 + r * Math.sin(a)]; };
  return (
    <figure className="m-0 text-center" role="img" aria-label={`Indicator score ${score} out of 100. ${m.label}.${confidence ? ` Check coverage: ${confidence}.` : ''}`}>
      <svg viewBox="0 0 120 120" width={size} height={size} className="mx-auto overflow-visible" aria-hidden="true">
        <circle cx="60" cy="60" r={R} fill="none" stroke="rgb(var(--edge) / 0.09)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${CIRC * ARC} ${CIRC}`} transform="rotate(135 60 60)" />
        <circle cx="60" cy="60" r={R} fill="none" stroke={`rgb(var(${m.var}))`} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${CIRC * ARC * pct} ${CIRC}`} transform="rotate(135 60 60)" style={{ transition: 'stroke-dasharray 700ms cubic-bezier(.2,.8,.2,1)' }} />
        {ticks.map((t) => { const [x1, y1] = pos(t, R + 7); const [x2, y2] = pos(t, R + 11); return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgb(var(--muted))" strokeWidth="1.5" strokeLinecap="round" />; })}
        <text x="60" y="62" textAnchor="middle" className="fill-ink font-display" style={{ fontSize: 30, fontWeight: 700 }}>{score}</text>
        <text x="60" y="78" textAnchor="middle" className="fill-muted" style={{ fontSize: 8 }}>indicator score</text>
      </svg>
      {!compact && <figcaption className={`-mt-3 text-sm font-semibold ${m.text}`}>{m.label}</figcaption>}
    </figure>
  );
}
