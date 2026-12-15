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
