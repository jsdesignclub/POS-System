import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface Props {
  children: React.ReactNode;
  require?: string;
  requireAny?: string[];
}

export const ProtectedRoute: React.FC<Props> = ({ children, require, requireAny }) => {
  const { user, loading, hasPermission, hasAnyPermission } = useAuth();

  if (loading) {
    return (
      <div style={{
        height: '100%', width: '100%', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
      }}>
        <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (require && !hasPermission(require)) {
    return <Navigate to="/" replace />;
  }

  if (requireAny && !hasAnyPermission(requireAny)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
