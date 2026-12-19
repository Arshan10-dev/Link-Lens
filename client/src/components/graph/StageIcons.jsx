import { CheckCircle2, AlertTriangle, XCircle, Loader2, Circle, MinusCircle, Link2, Braces, Globe2, ShieldQuestion, ListChecks, Gauge } from 'lucide-react';

export const STAGE_ICON = { submitted: Link2, structure: Braces, domain: Globe2, reputation: ShieldQuestion, findings: ListChecks, assessment: Gauge };
const STATUS_ICON = { completed: CheckCircle2, warning: AlertTriangle, failed: XCircle, analyzing: Loader2, waiting: Circle, unavailable: MinusCircle };

export function StatusIcon({ status, className = 'h-4 w-4' }) {
  const I = STATUS_ICON[status] || Circle;
  return <I className={`${className} ${status === 'analyzing' ? 'spin' : ''}`} aria-hidden="true" />;
}
