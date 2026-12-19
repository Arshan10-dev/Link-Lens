import { useEffect, useRef, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Bell, Zap, Sun, Moon, LogOut, Settings, Link2, Mail, Globe2, FlaskConical, ShieldAlert } from 'lucide-react';
import Popover from '../ui/Popover.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../hooks/useMotion.js';
import { dashboardService } from '../../services/api.js';
import { onRefresh } from '../../lib/events.js';
import { LevelBadge } from '../ui/primitives.jsx';
import { timeAgo, truncate } from '../../lib/format.js';

function QuickUrl({ onDone, id }) {
  const [v, setV] = useState('');
  const nav = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    if (!v.trim()) return;
    nav('/url', { state: { url: v.trim(), autorun: true, nonce: Date.now() } });
    setV('');
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="flex gap-2" role="search" aria-label="Quick URL investigation">
      <label htmlFor={id} className="sr-only">URL to investigate</label>
      <input id={id} value={v} onChange={(e) => setV(e.target.value)} placeholder="Paste a suspicious link" className="min-w-0 flex-1" autoComplete="off" spellCheck="false" inputMode="url" />
      <button className="btn btn-primary" type="submit">Investigate</button>
    </form>
  );
}

function SearchBox({ close }) {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); nav(`/history?q=${encodeURIComponent(q.trim())}`); close(); }} className="space-y-2">
      <label htmlFor="cmd-search" className="text-sm font-semibold">Search investigations</label>
      <input id="cmd-search" ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Domain, URL or email subject" className="w-full" autoComplete="off" />
      <button className="btn btn-primary w-full" type="submit">Search history</button>
    </form>
  );
}

export default function CommandBar() {
  const { user, logout } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const nav = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const load = useCallback(() => dashboardService.get().then((d) => setAlerts(d.alerts || [])).catch(() => setAlerts([])), []);
  useEffect(() => { load(); return onRefresh(load); }, [load]);
  const searchBtn = useRef(null);

  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchBtn.current?.querySelector('button')?.click(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const actions = [
    { to: '/url', icon: Link2, label: 'Investigate a URL' },
    { to: '/email', icon: Mail, label: 'Analyze an email' },
    { to: '/domain', icon: Globe2, label: 'Look up a domain' },
    { to: '/lab', icon: FlaskConical, label: 'Start a lab mission' },
  ];
  return (
    <header className="fixed inset-x-0 top-3 z-40 px-3 md:pl-20">
      <div className="relative mx-auto max-w-6xl">
        <div aria-hidden="true" className="panel panel-raised absolute inset-0 rounded-2xl" />
        <div className="relative flex items-center gap-2 p-1.5 pl-3">
          <Link to="/" className="mr-1 flex items-center gap-2 rounded-lg font-display text-lg font-bold" aria-label="LinkLens home">
            <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true"><circle cx="14" cy="14" r="7.5" fill="none" stroke="rgb(var(--accent))" strokeWidth="3" /><path d="M19.8 19.8 26 26" stroke="rgb(var(--cyan))" strokeWidth="3" strokeLinecap="round" /><circle cx="14" cy="14" r="2.2" fill="rgb(var(--violet))" /></svg>
            <span className="hidden sm:inline">LinkLens</span>
          </Link>
          <div className="mx-2 hidden min-w-0 flex-1 lg:block"><QuickUrl id="quick-url-inline" /></div>
          <div className="flex-1 lg:hidden" />
          <div ref={searchBtn}><Popover label="Search investigations (Ctrl+K)" icon={Search}>{(close) => <SearchBox close={close} />}</Popover></div>
          <Popover label="Quick actions" icon={Zap}>
            {(close) => (
              <div className="space-y-3">
                <div className="lg:hidden"><QuickUrl id="quick-url-pop" onDone={close} /></div>
                <ul className="space-y-0.5">
                  {actions.map((a) => <li key={a.to}><button type="button" onClick={() => { nav(a.to); close(); }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold hover:bg-white/5"><a.icon className="h-4 w-4 text-accent" aria-hidden="true" />{a.label}</button></li>)}
                </ul>
              </div>
            )}
          </Popover>
          <Popover label={`Notifications${alerts.length ? `, ${alerts.length} need review` : ''}`} icon={Bell} badge={alerts.length}>
            {(close) => (
              <div>
                <h2 className="px-2 pb-2 font-display text-base font-bold">Needs your review</h2>
                {alerts.length === 0 ? <p className="px-2 pb-2 text-sm text-muted">No unreviewed high-risk findings.</p> : (
                  <ul className="space-y-1">
                    {alerts.map((a) => (
                      <li key={a.id}><button type="button" onClick={() => { nav(`/${a.type}?open=${a.id}`); close(); }} className="flex min-h-11 w-full items-start gap-3 rounded-xl p-2.5 text-left hover:bg-white/5">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                        <span className="min-w-0 flex-1"><span className="mono block truncate">{truncate(a.target, 44)}</span><span className="mt-0.5 flex items-center gap-2 text-xs text-muted"><LevelBadge level={a.level} />{timeAgo(a.createdAt)}</span></span>
                      </button></li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Popover>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
          <Popover label="Account menu" width="sm:w-64" trigger={<span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-violet text-sm font-bold text-white" aria-hidden="true">{user?.name?.[0]?.toUpperCase() || '?'}</span>}>
            {(close) => (
              <div>
                <div className="px-2 pb-2"><p className="truncate font-semibold">{user?.name}</p><p className="truncate text-sm text-muted">{user?.email}</p></div>
                <button type="button" onClick={() => { nav('/settings'); close(); }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-white/5"><Settings className="h-4 w-4" aria-hidden="true" />Settings</button>
                <button type="button" onClick={() => { close(); logout(); }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-white/5"><LogOut className="h-4 w-4" aria-hidden="true" />Sign out</button>
              </div>
            )}
          </Popover>
        </div>
      </div>
    </header>
  );
}
