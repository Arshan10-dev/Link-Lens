import { useEffect, useState } from 'react';
import { investigationService } from '../../services/api.js';
import { toApiError } from '../../services/http.js';
import { emitRefresh } from '../../lib/events.js';
import { ErrorState } from '../ui/primitives.jsx';

const OPTIONS = [['unreviewed', 'Unreviewed'], ['reviewed', 'Reviewed'], ['escalated', 'Escalated'], ['dismissed', 'Dismissed as false alarm']];

export default function ReviewBar({ investigation }) {
  const [status, setStatus] = useState(investigation.reviewStatus || 'unreviewed');
  const [notes, setNotes] = useState(investigation.notes || '');
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => { setStatus(investigation.reviewStatus || 'unreviewed'); setNotes(investigation.notes || ''); setSaved(false); }, [investigation.id]);
  const save = async () => {
    setErr(null);
    try { await investigationService.update(investigation.id, { reviewStatus: status, notes }); setSaved(true); emitRefresh(); } catch (e) { setErr(toApiError(e)); }
  };
  return (
    <div className="space-y-3">
      <div className="space-y-1.5"><label htmlFor="rv-status">Review status</label>
        <select id="rv-status" className="w-full" value={status} onChange={(e) => { setStatus(e.target.value); setSaved(false); }}>{OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="space-y-1.5"><label htmlFor="rv-notes">Notes</label>
        <textarea id="rv-notes" className="w-full" rows={3} maxLength={4000} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false); }} placeholder="What did you decide, and why?" /></div>
      <ErrorState error={err} />
      <div className="flex items-center gap-3"><button type="button" className="btn btn-primary" onClick={save}>Save review</button><span role="status" className="text-sm text-ok">{saved ? 'Saved' : ''}</span></div>
    </div>
  );
}
