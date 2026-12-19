import { Suspense, lazy, useCallback } from 'react';
import { useReduced, useMediaQuery } from '../../hooks/useMotion.js';
import StageList from './StageList.jsx';
import { Spinner } from '../ui/primitives.jsx';

const Graph = lazy(() => import('./InvestigationGraph.jsx'));

export default function InvestigationMap({ stages, selectedId, onSelect }) {
  const reduced = useReduced();
  const wide = useMediaQuery('(min-width: 768px)');
  const select = useCallback((id) => onSelect(id), [onSelect]);
  if (reduced || !wide) {
    return (
      <div>
        {reduced && <p className="mb-2 text-xs text-muted">Reduced motion is on, so the stages are shown as a list.</p>}
        <StageList stages={stages} selectedId={selectedId} onSelect={select} />
      </div>
    );
  }
  return (
    <Suspense fallback={<div className="flex h-[330px] items-center justify-center"><Spinner label="Loading map" /></div>}>
      <Graph stages={stages} selectedId={selectedId} onSelect={select} />
    </Suspense>
  );
}
