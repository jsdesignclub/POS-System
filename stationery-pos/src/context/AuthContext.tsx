import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface User {
  user_id: number;
  username: string;
  role: 'cashier' | 'manager' | 'admin';
  permissions: string[];
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  isManager: boolean;
  hasPermission: (perm: string) => boolean;
  hasAnyPermission: (perms: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getApi() {
  const a = (window as any).api;
  if (!a) {
    console.warn('Electron API not available. Make sure you are running the app with Electron.');
  }
  return a;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const api = getApi();
        if (!api) {
          setLoading(false);
          return;
        }
        const u = await api.getCurrentUser();
        if (u) setUser(u);
      } catch (e) {
        console.error('Error loading current user:', e);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = useCallback(async (username: string, password: string): Promise<string | null> => {
    try {
      const api = getApi();
      if (!api) {
        return 'Electron API not available - ensure you are running this as an Electron app';
      }
      const result = await api.login({ username, password });
      if (result.success) {
        setUser(result.user);
        return null;
      }
      return result.error || 'Login failed';
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Login failed';
      return msg;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const api = getApi();
      if (api) {
        await api.logout();
      }
    } catch (e) {
      console.error('Logout error:', e);
    }
    setUser(null);
  }, []);

  const isManager = user?.role === 'manager' || user?.role === 'admin';
  const hasPermission = useCallback((perm: string) => {
    return user?.permissions?.includes(perm) ?? false;
  }, [user]);
  const hasAnyPermission = useCallback((perms: string[]) => {
    if (!user?.permissions) return false;
    return perms.some(p => user.permissions.includes(p));
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isManager, hasPermission, hasAnyPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
