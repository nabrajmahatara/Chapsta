import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { CallProvider } from './context/CallContext';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import AdminSetupPage from './pages/AdminSetupPage';

function AppShell() {
  const { user, loading } = useAuth();
  const [isAdminSetup, setIsAdminSetup] = useState(
    () => window.location.pathname === '/admin-setup'
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-sm">
        Loading Chapsta...
      </div>
    );
  }

  if (isAdminSetup) {
    return (
      <AdminSetupPage
        onBack={() => {
          window.history.replaceState({}, '', '/');
          setIsAdminSetup(false);
        }}
      />
    );
  }

  if (!user) {
    return (
      <AuthPage
        onOpenAdminSetup={() => {
          window.history.pushState({}, '', '/admin-setup');
          setIsAdminSetup(true);
        }}
      />
    );
  }

  return (
    <SocketProvider>
      <CallProvider>
        <HomePage />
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
