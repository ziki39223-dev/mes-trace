import React, { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import MesBoard from './pages/MesBoard';
import ErrorBoundary from './components/ErrorBoundary';

const AppContent: React.FC = () => {
  const [showRegister, setShowRegister] = useState(false);
  const [page, setPage] = useState<'tasks' | 'mes'>('tasks');
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return showRegister ? (
      <Register onLogin={() => setShowRegister(false)} />
    ) : (
      <Login onRegister={() => setShowRegister(true)} />
    );
  }

  return page === 'mes' ? (
    <MesBoard onBack={() => setPage('tasks')} />
  ) : (
    <Dashboard onOpenMES={() => setPage('mes')} />
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ErrorBoundary>
          <AppContent />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#363636',
                color: '#fff',
              },
              success: {
                style: {
                  background: '#10b981',
                },
              },
              error: {
                style: {
                  background: '#ef4444',
                },
              },
            }}
          />
        </ErrorBoundary>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
