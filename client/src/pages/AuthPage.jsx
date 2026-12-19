import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Link2, Mail, Globe2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { toApiError } from '../services/http.js';
import { ErrorState, Field, Spinner } from '../components/ui/primitives.jsx';
import AmbientBackground from '../components/layout/AmbientBackground.jsx';

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const loc = useLocation();
  if (user) return <Navigate to={loc.state?.from || '/'} replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setErr(null); setBusy(true);
    try { await (mode === 'login' ? login({ email: f.email, password: f.password }) : register(f)); } catch (x) { setErr(toApiError(x)); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-8 px-4 py-10 lg:grid-cols-[1.1fr,1fr]">
      <AmbientBackground />
      <div className="max-w-md">
        <svg viewBox="0 0 32 32" className="mb-5 h-12 w-12" aria-hidden="true"><circle cx="14" cy="14" r="7.5" fill="none" stroke="rgb(var(--accent))" strokeWidth="2.6" /><path d="M19.8 19.8 26 26" stroke="rgb(var(--cyan))" strokeWidth="2.6" strokeLinecap="round" /><circle cx="14" cy="14" r="2.2" fill="rgb(var(--violet))" /></svg>
        <h1 className="text-4xl font-bold leading-tight md:text-5xl">Follow the link before it follows you.</h1>
        <p className="mt-4 text-muted">LinkLens breaks a suspicious URL, email or domain into evidence you can inspect, and tells you plainly what it did not check.</p>
        <ul className="mt-6 space-y-3 text-sm">
          {[[Link2, 'Links are analysed, never opened for you.'], [Mail, 'Emails are parsed as text, never rendered as HTML.'], [Globe2, 'Missing intelligence is shown as unavailable.']].map(([I, t]) => <li key={t} className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-accent"><I className="h-4 w-4" aria-hidden="true" /></span>{t}</li>)}
        </ul>
      </div>
      <form onSubmit={submit} className="panel panel-raised space-y-4 p-6 md:p-8" aria-labelledby="auth-title">
        <h2 id="auth-title" className="text-2xl font-bold">{mode === 'login' ? 'Sign in' : 'Create your account'}</h2>
        {mode === 'register' && <Field id="name" label="Name"><input id="name" className="w-full" value={f.name} onChange={set('name')} autoComplete="name" required maxLength={80} /></Field>}
        <Field id="email" label="Email"><input id="email" type="email" className="w-full" value={f.email} onChange={set('email')} autoComplete="email" required /></Field>
        <Field id="password" label="Password" hint={mode === 'register' ? 'At least 10 characters.' : undefined}><input id="password" type="password" className="w-full" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 10 : 1} /></Field>
        <ErrorState error={err} />
        <button className="btn btn-primary w-full" disabled={busy} type="submit">{busy ? <Spinner label={mode === 'login' ? 'Signing in' : 'Creating account'} className="text-white" /> : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="text-center text-sm text-muted">{mode === 'login' ? 'New to LinkLens?' : 'Already have an account?'} <button type="button" className="font-semibold text-accent underline-offset-2 hover:underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(null); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
      </form>
    </div>
  );
}
