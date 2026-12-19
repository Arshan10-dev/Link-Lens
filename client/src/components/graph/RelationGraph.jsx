import { Suspense, lazy, memo, useMemo } from 'react';
import { Globe2, Server, Network, Mail, ShieldCheck, Building2, ShieldAlert } from 'lucide-react';
import { useReduced, useMediaQuery } from '../../hooks/useMotion.js';
import { radialLayout } from './graphUtils.js';

export const KINDS = {
  domain: { icon: Globe2, color: '--accent', label: 'Domain' },
  ip: { icon: Server, color: '--cyan', label: 'IP addresses' },
  nameserver: { icon: Network, color: '--violet', label: 'Name servers' },
  mail: { icon: Mail, color: '--cyan', label: 'Mail servers' },
  certificate: { icon: ShieldCheck, color: '--ok', label: 'Certificate' },
  registrar: { icon: Building2, color: '--muted', label: 'Registrar' },
  threat: { icon: ShieldAlert, color: '--danger', label: 'Threat intelligence' },
};

const RelationNode = memo(function RelationNode({ data }) {
  const k = KINDS[data.kind] || KINDS.domain;
  const I = k.icon;
  return (
    <button type="button" data-node={data.id} onClick={() => data.onSelect(data.id)} aria-pressed={data.selected} aria-label={`${k.label}: ${data.label}`}
      className={`nodrag nopan flex max-w-[220px] items-center gap-2 rounded-xl border bg-surface px-3 py-2 text-left shadow-lift ${data.selected ? 'ring-2 ring-cyan ring-offset-2 ring-offset-bg' : ''}`} style={{ borderColor: `rgb(var(${k.color}) / 0.55)` }}>
      <I className="h-4 w-4 shrink-0" style={{ color: `rgb(var(${k.color}))` }} aria-hidden="true" />
      <span className="mono truncate">{data.label}</span>
    </button>
  );
});

const FlowView = lazy(async () => {
  const [{ default: ReactFlow, Background, BackgroundVariant, Handle, Position }] = await Promise.all([import('reactflow'), import('reactflow/dist/style.css')]);
  const Node = (props) => (
    <div>
      <Handle type="target" position={Position.Top} className="!pointer-events-none !h-1 !w-1 !border-0 !bg-transparent" />
      <RelationNode {...props} />
      <Handle type="source" position={Position.Bottom} className="!pointer-events-none !h-1 !w-1 !border-0 !bg-transparent" />
    </div>
  );
  const nodeTypes = { rel: Node };
  function View({ graph, selectedId, onSelect }) {
    const { nodes, edges } = useMemo(() => {
      const pos = radialLayout(graph.nodes);
      return {
        nodes: graph.nodes.map((n) => ({ id: n.id, type: 'rel', position: pos[n.id], data: { ...n, selected: n.id === selectedId, onSelect } })),
        edges: graph.edges.map((e, i) => ({ id: `e${i}`, source: e.source, target: e.target, label: e.label, type: 'default', labelStyle: { fontSize: 10, fill: '#8a90a8' }, labelBgStyle: { fill: 'transparent' }, style: { stroke: 'rgb(var(--accent) / 0.55)', strokeWidth: 1.6 } })),
      };
    }, [graph, selectedId, onSelect]);
    return (
      <div style={{ height: 420 }} role="group" aria-label="Domain relationship graph. Tab between nodes and press Enter to inspect.">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.15 }} minZoom={0.4} maxZoom={1.3} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false} zoomOnScroll={false} preventScrolling={false}>
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#8a90a8" style={{ opacity: 0.2 }} />
        </ReactFlow>
      </div>
    );
  }
  return { default: View };
});

function GroupedList({ graph, selectedId, onSelect }) {
  const groups = Object.keys(KINDS).map((k) => [k, graph.nodes.filter((n) => n.kind === k)]).filter(([, a]) => a.length);
  return (
    <div className="space-y-4">
      {groups.map(([k, arr]) => (
        <section key={k} aria-label={KINDS[k].label}>
          <h3 className="mb-1.5 text-sm font-bold text-muted">{KINDS[k].label}</h3>
          <ul className="space-y-1.5">
            {arr.map((n) => { const I = KINDS[k].icon; return (
              <li key={n.id}><button type="button" onClick={() => onSelect(n.id)} aria-pressed={n.id === selectedId} className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border bg-raised/40 px-3 text-left hover:bg-raised/70 ${n.id === selectedId ? 'ring-2 ring-cyan' : ''}`} style={{ borderColor: `rgb(var(${KINDS[k].color}) / 0.4)` }}><I className="h-4 w-4 shrink-0" style={{ color: `rgb(var(${KINDS[k].color}))` }} aria-hidden="true" /><span className="mono min-w-0 break-all">{n.label}</span></button></li>
            ); })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function RelationGraph({ graph, selectedId, onSelect }) {
  const reduced = useReduced();
  const wide = useMediaQuery('(min-width: 768px)');
  if (!graph?.nodes?.length) return null;
  if (reduced || !wide || graph.nodes.length < 2) return <GroupedList graph={graph} selectedId={selectedId} onSelect={onSelect} />;
  return <Suspense fallback={<p className="p-6 text-sm text-muted">Loading graph…</p>}><FlowView graph={graph} selectedId={selectedId} onSelect={onSelect} /></Suspense>;
}
