import { Check, Minus } from 'lucide-react';

export default function Coverage({ coverage, confidence, caveat, model }) {
  return (
    <div className="space-y-4 text-sm">
      {confidence && <p><span className="font-semibold">Coverage: {confidence}.</span> <span className="text-muted">Coverage describes how many independent checks ran, not how safe the target is.</span></p>}
      <div>
        <h4 className="mb-1.5 font-display text-sm font-bold">Checks that ran</h4>
        {coverage?.ran?.length ? <ul className="space-y-1">{coverage.ran.map((c) => <li key={c.id} className="flex items-center gap-2"><Check className="h-4 w-4 text-ok" aria-hidden="true" />{c.label}</li>)}</ul> : <p className="text-muted">None.</p>}
      </div>
      <div>
        <h4 className="mb-1.5 font-display text-sm font-bold">Checks that did not run</h4>
        {coverage?.notRun?.length ? <ul className="space-y-1.5">{coverage.notRun.map((c) => <li key={c.id} className="flex items-start gap-2"><Minus className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" /><span>{c.label}{c.reason && <span className="block text-xs text-muted">{c.reason}</span>}</span></li>)}</ul> : <p className="text-muted">Everything available ran.</p>}
      </div>
      {model && <p className="text-xs text-muted">Scoring: {model}</p>}
      {caveat && <p className="rounded-xl bg-white/5 p-3 text-xs text-muted">{caveat}</p>}
    </div>
  );
}
