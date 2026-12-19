export const STAGE_DEFS = [
  { id: 'submitted', label: 'Submitted URL' },
  { id: 'structure', label: 'URL structure' },
  { id: 'domain', label: 'Domain intelligence' },
  { id: 'reputation', label: 'Threat reputation' },
  { id: 'findings', label: 'Security findings' },
  { id: 'assessment', label: 'Final assessment' },
];

/**
 * Stage states always come from the backend response. While a request is in flight every stage is "analyzing"
 * because the server runs them as one request and reports nothing until it finishes. No stage is ever shown
 * completed without a server result for it.
 */
export function deriveStages({ result, pending, error }) {
  if (pending) return STAGE_DEFS.map((d) => ({ ...d, status: 'analyzing', summary: 'Waiting for the server to report this stage.' }));
  if (result?.stages) return STAGE_DEFS.map((d) => { const s = result.stages.find((x) => x.id === d.id); return s ? { ...d, ...s } : { ...d, status: 'waiting', summary: 'The server returned no result for this stage.' }; });
  if (error) return STAGE_DEFS.map((d, i) => ({ ...d, status: i === 0 ? 'failed' : 'waiting', summary: i === 0 ? error.message : 'Did not run.' }));
  return STAGE_DEFS.map((d) => ({ ...d, status: 'waiting', summary: 'Submit a URL to begin.' }));
}

// Serpentine layout keeps six nodes readable without shrinking: row 1 runs right, row 2 runs back left.
const POS = [[0, 0], [250, 0], [500, 0], [500, 150], [250, 150], [0, 150]];
const HANDLES = [['sr', 'tl'], ['sr', 'tl'], ['sb', 'tt'], ['sl', 'tr'], ['sl', 'tr']];

export function buildFlow(stages, selectedId, onSelect) {
  const nodes = stages.map((stage, i) => ({ id: stage.id, type: 'stage', position: { x: POS[i][0], y: POS[i][1] }, data: { stage, selected: stage.id === selectedId, onSelect }, draggable: false }));
  const edges = stages.slice(1).map((target, i) => {
    const src = stages[i];
    const flowing = src.status !== 'waiting' && target.status === 'analyzing';
    const color = target.status === 'waiting' ? '--muted' : target.status === 'analyzing' ? '--cyan' : target.status === 'unavailable' ? '--muted' : target.status === 'failed' ? '--danger' : target.status === 'warning' ? '--warn' : '--ok';
    return { id: `${src.id}-${target.id}`, source: src.id, target: target.id, sourceHandle: HANDLES[i][0], targetHandle: HANDLES[i][1], type: 'default', animated: flowing, style: { stroke: `rgb(var(${color}))`, strokeWidth: 2, strokeDasharray: target.status === 'waiting' || target.status === 'unavailable' ? '4 6' : undefined, opacity: target.status === 'waiting' ? 0.5 : 1 } };
  });
  return { nodes, edges };
}

export const nextStageId = (stages, current, dir) => {
  const ids = stages.map((s) => s.id);
  const i = Math.max(0, ids.indexOf(current));
  return ids[Math.min(ids.length - 1, Math.max(0, i + dir))];
};

export function radialLayout(nodes, rx = 270, ry = 150) {
  const others = nodes.filter((n) => n.id !== 'domain');
  const pos = { domain: { x: 0, y: 0 } };
  others.forEach((n, i) => { const a = (2 * Math.PI * i) / Math.max(others.length, 1) - Math.PI / 2; pos[n.id] = { x: Math.round(rx * Math.cos(a)), y: Math.round(ry * Math.sin(a)) }; });
  return pos;
}
