import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { CallProvider } from './context/CallContext';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import LegalPage from './pages/LegalPage';

function getLegalRouteFromPath() {
  if (window.location.pathname === '/terms') return 'terms';
  if (window.location.pathname === '/privacy') return 'privacy';
  return null;
}

function AppShell() {
  const { user, loading } = useAuth();
  const [legalView, setLegalView] = useState(getLegalRouteFromPath);

  useEffect(() => {
    const onPop = () => setLegalView(getLegalRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function openLegal(type) {
    window.history.pushState({}, '', `/${type}`);
    setLegalView(type);
  }

  function closeLegal() {
    window.history.pushState({}, '', '/');
    setLegalView(null);
  }

  if (legalView) {
    return <LegalPage type={legalView} onBack={closeLegal} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-sm">
        Loading Chapsta...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onOpenLegal={openLegal} />;
  }

  return (
    <SocketProvider>
      <CallProvider>
        <HomePage onOpenLegal={openLegal} />
      </CallProvider>
    </SocketProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
