import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { CallProvider } from './context/CallContext';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import LegalPage from './pages/LegalPage';
import MediaViewerPage from './pages/MediaViewerPage';

function getLegalRouteFromPath() {
  if (window.location.pathname === '/terms') return 'terms';
  if (window.location.pathname === '/privacy') return 'privacy';
  return null;
}

function AppShell() {
  const { user, loading } = useAuth();
  const [legalView, setLegalView] = useState(getLegalRouteFromPath);
  const [mediaPage, setMediaPage] = useState(null);

  useEffect(() => {
    const onPop = () => {
      setLegalView(getLegalRouteFromPath());
      if (window.location.pathname !== '/media') {
        setMediaPage(null);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function openMedia(media) {
    window.history.pushState({}, '', '/media');
    setMediaPage(media);
  }

  function closeMedia() {
    window.history.back();
    setMediaPage(null);
  }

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

  if (mediaPage) {
    return <MediaViewerPage media={mediaPage} onBack={closeMedia} />;
  }

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] wash-glow px-4">
        <div className="animate-chapsta-in flex flex-col items-center gap-4">
          <div className="h-20 w-20 rounded-2xl border border-[var(--line-card)] bg-[var(--bg-card)] flex items-center justify-center shadow-2xl">
            <img src="/icon.svg" alt="Chapsta" className="h-16 w-16 rounded-xl" />
          </div>
          <div className="text-center space-y-1">
            <h1 className="text-xl font-bold tracking-tight">Chapsta</h1>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Ephemeral social &amp; live calls
            </p>
          </div>
          <div className="w-36 h-1 rounded-full bg-[var(--bg-card)] border border-[var(--line-subtle)] overflow-hidden">
            <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[var(--wash-blue)] to-[var(--butter)] animate-chapsta-bar" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onOpenLegal={openLegal} />;
  }

  return (
    <SocketProvider>
      <CallProvider>
        <HomePage onOpenLegal={openLegal} onOpenMedia={openMedia} />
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
