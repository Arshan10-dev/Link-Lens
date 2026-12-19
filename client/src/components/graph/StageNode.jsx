import { memo } from 'react';
import { Handle, Position } from 'reactflow';
import { motion } from 'framer-motion';
import { statusMeta } from '../../lib/risk.js';
import { STAGE_ICON, StatusIcon } from './StageIcons.jsx';

const H = '!pointer-events-none !h-1 !w-1 !border-0 !bg-transparent';

function StageNode({ data }) {
  const { stage, selected, onSelect } = data;
  const m = statusMeta(stage.status);
  const Icon = STAGE_ICON[stage.id];
  const color = `rgb(var(${m.var}))`;
  return (
    <div>
      <Handle id="tl" type="target" position={Position.Left} className={H} />
      <Handle id="tr" type="target" position={Position.Right} className={H} />
      <Handle id="tt" type="target" position={Position.Top} className={H} />
      <motion.button
        type="button" data-stage={stage.id} onClick={() => onSelect(stage.id)} aria-pressed={selected}
        aria-label={`${stage.label}: ${m.label}. ${stage.summary || ''}`}
        whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }} animate={{ scale: selected ? 1.05 : 1 }} transition={{ type: 'spring', stiffness: 420, damping: 26 }}
        className={`nodrag nopan flex w-[176px] flex-col gap-2 rounded-2xl border bg-surface p-3 text-left shadow-lift ${stage.status === 'analyzing' ? 'analyzing-ring' : ''} ${selected ? 'ring-2 ring-cyan ring-offset-2 ring-offset-bg' : ''}`}
        style={{ borderColor: `rgb(var(${m.var}) / 0.55)` }}
      >
        <span className="flex w-full items-center justify-between">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: `rgb(var(${m.var}) / 0.15)`, color }}><Icon className="h-4 w-4" aria-hidden="true" /></span>
          <span style={{ color }}><StatusIcon status={stage.status} /></span>
        </span>
        <span className="text-sm font-semibold leading-tight text-ink">{stage.label}</span>
        <span className="text-xs font-medium" style={{ color }}>{m.label}</span>
      </motion.button>
      <Handle id="sr" type="source" position={Position.Right} className={H} />
      <Handle id="sl" type="source" position={Position.Left} className={H} />
      <Handle id="sb" type="source" position={Position.Bottom} className={H} />
    </div>
  );
}
export default memo(StageNode);
