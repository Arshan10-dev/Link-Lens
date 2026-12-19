import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import SpatialShell from './components/layout/SpatialShell.jsx';
import { LoadingPanel } from './components/ui/primitives.jsx';

const page = (f) => lazy(f);
const Overview = page(() => import('./pages/OverviewPage.jsx'));
const Url = page(() => import('./pages/UrlInvestigationPage.jsx'));
const Email = page(() => import('./pages/EmailInvestigationPage.jsx'));
const Domain = page(() => import('./pages/DomainPage.jsx'));
const Lab = page(() => import('./pages/LabPage.jsx'));
const History = page(() => import('./pages/HistoryPage.jsx'));
const Reports = page(() => import('./pages/ReportsPage.jsx'));
const Settings = page(() => import('./pages/SettingsPage.jsx'));
const Auth = page(() => import('./pages/AuthPage.jsx'));

function Protected() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="mx-auto max-w-sm pt-32"><LoadingPanel label="Restoring your session" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <SpatialShell />;
}

export default function App() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-sm pt-32"><LoadingPanel label="Loading" /></div>}>
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route element={<Protected />}>
          <Route index element={<Overview />} />
          <Route path="url" element={<Url />} />
          <Route path="email" element={<Email />} />
          <Route path="domain" element={<Domain />} />
          <Route path="lab" element={<Lab />} />
          <Route path="history" element={<History />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
