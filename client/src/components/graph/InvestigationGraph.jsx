import { useMemo, useRef } from 'react';
import ReactFlow, { Background, BackgroundVariant } from 'reactflow';
import 'reactflow/dist/style.css';
import StageNode from './StageNode.jsx';
import { buildFlow, nextStageId } from './graphUtils.js';

const nodeTypes = { stage: StageNode };

export default function InvestigationGraph({ stages, selectedId, onSelect, height = 330 }) {
  const ref = useRef(null);
  const { nodes, edges } = useMemo(() => buildFlow(stages, selectedId, onSelect), [stages, selectedId, onSelect]);
  const onKeyDown = (e) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const n = nextStageId(stages, selectedId || stages[0].id, dir);
    onSelect(n);
    requestAnimationFrame(() => ref.current?.querySelector(`[data-stage="${n}"]`)?.focus());
  };
  return (
    <div ref={ref} onKeyDown={onKeyDown} style={{ height }} role="group" aria-label="Investigation map. Use the arrow keys to move between stages and Enter to inspect one.">
      <ReactFlow
        nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.12 }} minZoom={0.4} maxZoom={1.2}
        nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false}
        panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#8a90a8" style={{ opacity: 0.22 }} />
      </ReactFlow>
    </div>
  );
}
