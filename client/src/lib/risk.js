export const LEVELS = {
  low: { label: 'Few indicators', text: 'text-cyan', bg: 'bg-cyan/15', var: '--cyan', order: 0 },
  moderate: { label: 'Suspicious', text: 'text-warn', bg: 'bg-warn/15', var: '--warn', order: 1 },
  high: { label: 'High risk', text: 'text-danger', bg: 'bg-danger/15', var: '--danger', order: 2 },
  critical: { label: 'Critical', text: 'text-danger', bg: 'bg-danger/25', var: '--danger', order: 3 },
};
export const levelMeta = (l) => LEVELS[l] || LEVELS.low;

export const STATUS = {
  waiting: { label: 'Waiting', var: '--muted' },
  analyzing: { label: 'Analyzing', var: '--cyan' },
  completed: { label: 'Completed', var: '--ok' },
  warning: { label: 'Warning', var: '--warn' },
  failed: { label: 'Failed', var: '--danger' },
  unavailable: { label: 'Not run', var: '--muted' },
};
export const statusMeta = (s) => STATUS[s] || STATUS.waiting;

export const SEVERITY = {
  info: { label: 'Info', text: 'text-muted', bg: 'bg-white/5' },
  low: { label: 'Low', text: 'text-cyan', bg: 'bg-cyan/12' },
  medium: { label: 'Medium', text: 'text-warn', bg: 'bg-warn/15' },
  high: { label: 'High', text: 'text-danger', bg: 'bg-danger/15' },
  critical: { label: 'Critical', text: 'text-danger', bg: 'bg-danger/25' },
};
export const severityMeta = (s) => SEVERITY[s] || SEVERITY.info;
