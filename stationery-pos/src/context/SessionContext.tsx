import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const api = (window as any).api;

interface Session {
  session_id: number;
  user_id: number;
  opening_time: string;
  closing_time: string | null;
  opening_balance: number;
  expected_closing_balance: number | null;
  actual_closing_balance: number | null;
  discrepancy: number | null;
  status: 'open' | 'closed';
}

interface SessionContextType {
  session: Session | null;
  loading: boolean;
  openSession: (opening_balance: number) => Promise<string | null>;
  closeSession: (actual_closing_balance: number) => Promise<string | null>;
  refreshSession: () => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export const SessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const s = await api.getCurrentSession();
      setSession(s);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const openSession = async (opening_balance: number): Promise<string | null> => {
    try {
      const result = await api.openSession({ opening_balance });
      if (result.success) {
        setSession(result.session);
        return null;
      }
      return result.error || 'Failed to open session';
    } catch (e) {
      return e instanceof Error ? e.message : 'Failed to open session';
    }
  };

  const closeSessionFn = async (actual_closing_balance: number): Promise<string | null> => {
    if (!session) return 'No active session';
    try {
      const result = await api.closeSession({
        session_id: session.session_id,
        actual_closing_balance,
      });
      if (result.success) {
        setSession(null);
        return null;
      }
      return result.error || 'Failed to close session';
    } catch (e) {
      return e instanceof Error ? e.message : 'Failed to close session';
    }
  };

  return (
    <SessionContext.Provider value={{ session, loading, openSession, closeSession: closeSessionFn, refreshSession }}>
      {children}
    </SessionContext.Provider>
  );
};

export const useSession = () => {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used within SessionProvider');
  return context;
};
