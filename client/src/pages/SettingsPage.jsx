import { useEffect, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { authService, investigationService, systemService } from '../services/api.js';
import { toApiError } from '../services/http.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMotionSetting, useTheme } from '../hooks/useMotion.js';
import { emitRefresh } from '../lib/events.js';
import { Panel, ErrorState, Field, PageHeader } from '../components/ui/primitives.jsx';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const [reduce, setReduce] = useMotionSetting();
  const [name, setName] = useState(user?.name || '');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [integ, setInteg] = useState(null);
  const [msg, setMsg] = useState({});
  const [err, setErr] = useState({});
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { systemService.integrations().then(setInteg).catch(() => setInteg(false)); }, []);
  const run = async (k, fn, ok) => { setErr((e) => ({ ...e, [k]: null })); setMsg((m) => ({ ...m, [k]: '' })); try { await fn(); setMsg((m) => ({ ...m, [k]: ok })); } catch (e) { setErr((x) => ({ ...x, [k]: toApiError(e) })); } };

  return (
    <div>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="space-y-4 p-5">
          <h2 className="text-lg font-bold">Profile</h2>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run('profile', async () => { const d = await authService.updateProfile(name); setUser((u) => ({ ...u, ...d.user })); }, 'Profile saved'); }}>
            <Field id="s-name" label="Name"><input id="s-name" className="w-full" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required /></Field>
            <p className="text-sm text-muted">Signed in as {user?.email}</p>
            <ErrorState error={err.profile} /><div className="flex items-center gap-3"><button className="btn btn-primary" type="submit">Save profile</button><span role="status" className="text-sm text-ok">{msg.profile}</span></div>
          </form>
        </Panel>
        <Panel className="space-y-4 p-5">
          <h2 className="text-lg font-bold">Change password</h2>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run('pw', async () => { await authService.changePassword(pw); setPw({ currentPassword: '', newPassword: '' }); }, 'Password changed'); }}>
            <Field id="s-cur" label="Current password"><input id="s-cur" type="password" className="w-full" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></Field>
            <Field id="s-new" label="New password" hint="At least 10 characters."><input id="s-new" type="password" className="w-full" autoComplete="new-password" minLength={10} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required /></Field>
            <ErrorState error={err.pw} /><div className="flex items-center gap-3"><button className="btn btn-primary" type="submit">Change password</button><span role="status" className="text-sm text-ok">{msg.pw}</span></div>
          </form>
        </Panel>
        <Panel className="space-y-3 p-5">
          <h2 className="text-lg font-bold">Appearance and motion</h2>
          <div className="flex items-center justify-between gap-3"><span id="theme-l">Theme: {theme}</span><button type="button" className="btn btn-ghost" onClick={toggleTheme} aria-labelledby="theme-l">Switch to {theme === 'dark' ? 'light' : 'dark'}</button></div>
          <label className="flex min-h-11 items-center gap-3 font-normal"><input type="checkbox" className="!min-h-0 h-5 w-5 accent-[rgb(var(--accent))]" checked={reduce} onChange={(e) => setReduce(e.target.checked)} />Reduce motion. Your system setting is always respected too.</label>
        </Panel>
        <Panel className="space-y-3 p-5">
          <h2 className="text-lg font-bold">Detection coverage</h2>
          {integ === null && <p className="text-sm text-muted">Loading…</p>}
          {integ === false && <p className="text-sm text-muted">Could not load integration status.</p>}
          {integ && (<>
            <ul className="space-y-1.5 text-sm">
              {integ.providers.map((p) => <li key={p.id} className="flex items-center gap-2">{p.configured ? <Check className="h-4 w-4 text-ok" aria-hidden="true" /> : <Minus className="h-4 w-4 text-muted" aria-hidden="true" />}{p.label}<span className="ml-auto text-muted">{p.configured ? 'configured' : 'not configured'}</span></li>)}
              <li className="flex items-center gap-2">{integ.rdap ? <Check className="h-4 w-4 text-ok" aria-hidden="true" /> : <Minus className="h-4 w-4 text-muted" aria-hidden="true" />}Registration lookups (RDAP)<span className="ml-auto text-muted">{integ.rdap ? 'enabled' : 'disabled'}</span></li>
              <li className="flex items-center gap-2">{integ.activeChecksAllowed ? <Check className="h-4 w-4 text-ok" aria-hidden="true" /> : <Minus className="h-4 w-4 text-muted" aria-hidden="true" />}Live checks<span className="ml-auto text-muted">{integ.activeChecksAllowed ? 'allowed' : 'disabled by server'}</span></li>
            </ul>
            <p className="text-xs text-muted">Providers without keys are never counted as a clean result. Their checks are listed as not run.</p>
          </>)}
        </Panel>
        <Panel className="space-y-3 p-5 lg:col-span-2">
          <h2 className="text-lg font-bold">Your data</h2>
          <p className="text-sm text-muted">Delete every saved investigation in your account. This cannot be undone.</p>
          <ErrorState error={err.del} />
          {!confirm ? <button type="button" className="btn btn-danger" onClick={() => setConfirm(true)}>Delete all investigations</button> : (
            <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold">Delete everything?</span><button type="button" className="btn btn-danger" onClick={() => run('del', async () => { const r = await investigationService.removeAll(); emitRefresh(); setConfirm(false); setMsg((m) => ({ ...m, del: `Deleted ${r.deleted}` })); }, '')}>Yes, delete all</button><button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>Cancel</button></div>
          )}
          <p role="status" className="text-sm text-ok">{msg.del}</p>
        </Panel>
      </div>
    </div>
  );
}
