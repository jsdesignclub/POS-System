import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SearchProvider } from './context/SearchContext';
import { SessionProvider } from './context/SessionContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { PosTerminal } from './pages/PosTerminal';
import { Inventory } from './pages/Inventory';
import { Services } from './pages/Services';
import { Invoices } from './pages/Invoices';
import { Ledger } from './pages/Ledger';
import { GoodsReceipt } from './pages/GoodsReceipt';
import { StockReport } from './pages/StockReport';
import { UsersPage } from './pages/UsersPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient();

const ProtectedRouteWrapper: React.FC<{ children: React.ReactNode; require?: string; requireAny?: string[] }> = ({ children, require, requireAny }) => {
  const { user, loading, hasPermission, hasAnyPermission } = useAuth();
  if (loading) {
    return (
      <div style={{
        height: '100vh', width: '100%', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(135deg, #1e293b, #0f172a)',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '40px', height: '40px', margin: '0 auto 1rem',
            border: '3px solid rgba(255,255,255,0.1)',
            borderTopColor: '#14b8a6',
            borderRadius: '50%',
            animation: 'spin 0.6s linear infinite',
          }} />
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>Loading...</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (require && !hasPermission(require)) return <Navigate to="/" replace />;
  if (requireAny && !hasAnyPermission(requireAny)) return <Navigate to="/" replace />;
  return <>{children}</>;
};

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/" element={
        <ProtectedRouteWrapper>
          <Layout />
        </ProtectedRouteWrapper>
      }>
        <Route index element={<Dashboard />} />
        <Route path="pos" element={
          <ProtectedRouteWrapper require="pos">
            <PosTerminal />
          </ProtectedRouteWrapper>
        } />
        <Route path="inventory" element={
          <ProtectedRouteWrapper requireAny={['inventory']}>
            <Inventory />
          </ProtectedRouteWrapper>
        } />
        <Route path="services" element={
          <ProtectedRouteWrapper requireAny={['services', 'inventory']}>
            <Services />
          </ProtectedRouteWrapper>
        } />
        <Route path="invoices" element={
          <ProtectedRouteWrapper require="invoices">
            <Invoices />
          </ProtectedRouteWrapper>
        } />
        <Route path="ledger" element={
          <ProtectedRouteWrapper require="reports">
            <Ledger />
          </ProtectedRouteWrapper>
        } />
        <Route path="goods-receipt" element={
          <ProtectedRouteWrapper require="grn">
            <GoodsReceipt />
          </ProtectedRouteWrapper>
        } />
        <Route path="stock-report" element={
          <ProtectedRouteWrapper require="reports">
            <StockReport />
          </ProtectedRouteWrapper>
        } />
        <Route path="users" element={
          <ProtectedRouteWrapper require="users">
            <UsersPage />
          </ProtectedRouteWrapper>
        } />
        <Route path="settings" element={
          <ProtectedRouteWrapper requireAny={['settings']}>
            <SettingsPage />
          </ProtectedRouteWrapper>
        } />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SearchProvider>
            <SessionProvider>
              <Router>
                <AppRoutes />
              </Router>
            </SessionProvider>
          </SearchProvider>
        </AuthProvider>
      </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
