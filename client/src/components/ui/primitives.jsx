import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { levelMeta, severityMeta, statusMeta } from '../../lib/risk.js';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Panel({ as: Tag = 'section', className, raised, children, ...rest }) {
  return <Tag className={cx('panel', raised && 'panel-raised', className)} {...rest}>{children}</Tag>;
}

export function LevelBadge({ level, className }) {
  const m = levelMeta(level);
  return <span className={cx('chip', m.bg, m.text, className)}>{m.label}</span>;
}
export function SeverityBadge({ severity }) {
  const m = severityMeta(severity);
  return <span className={cx('chip', m.bg, m.text)}>{m.label}</span>;
}
export function StatusDot({ status, label = true }) {
  const m = statusMeta(status);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
      <span className="h-2 w-2 rounded-full" style={{ background: `rgb(var(${m.var}))` }} aria-hidden="true" />
      {label && m.label}
    </span>
  );
}
/** Honest availability pill for data sections */
export function Availability({ status }) {
  const map = { ok: ['Available', 'bg-ok/15 text-ok'], none: ['No records', 'bg-white/5 text-muted'], unavailable: ['Unavailable', 'bg-white/5 text-muted'], not_run: ['Not run', 'bg-white/5 text-muted'], failed: ['Failed', 'bg-danger/15 text-danger'], not_configured: ['Not configured', 'bg-white/5 text-muted'], checked: ['Checked', 'bg-ok/15 text-ok'] };
  const [t, c] = map[status] || [status, 'bg-white/5 text-muted'];
  return <span className={cx('chip', c)}>{t}</span>;
}

export function Spinner({ label = 'Loading', className }) {
  return (
    <span role="status" className={cx('inline-flex items-center gap-2 text-sm text-muted', className)}>
      <Loader2 className="spin h-4 w-4" aria-hidden="true" />
      {label}
    </span>
  );
}

export function LoadingPanel({ label = 'Loading', className }) {
  return <Panel className={cx('flex min-h-40 items-center justify-center p-8', className)}><Spinner label={label} /></Panel>;
}

export function ErrorState({ error, onRetry, className }) {
  if (!error) return null;
  return (
    <div role="alert" className={cx('flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4', className)}>
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{error.message || String(error)}</p>
        {error.details?.length > 0 && <ul className="mt-1 list-disc pl-5 text-sm text-muted">{error.details.map((d, i) => <li key={i}>{d.message}</li>)}</ul>}
        {error.network && <p className="mt-1 text-sm text-muted">No result was produced, so nothing below reflects this attempt.</p>}
      </div>
      {onRetry && <button type="button" className="btn btn-ghost !min-h-9" onClick={onRetry}><RefreshCw className="h-4 w-4" aria-hidden="true" />Retry</button>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <div className={cx('flex flex-col items-center px-6 py-10 text-center', className)}>
      {Icon && <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><Icon className="h-7 w-7" aria-hidden="true" /></span>}
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <p className="mt-1.5 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function KeyValue({ rows }) {
  return (
    <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1.5 text-sm">
      {rows.filter((r) => r[1] !== undefined && r[1] !== null && r[1] !== '').map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="mono min-w-0 break-all">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Field({ id, label, hint, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, children, actions }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {children && <p className="mt-1 max-w-2xl text-sm text-muted">{children}</p>}
      </div>
      {actions}
    </header>
  );
}
