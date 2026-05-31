import React from 'react';
import { DollarSign, Circle } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';

interface Props {
  onOpenShift: () => void;
  onCloseShift: () => void;
}

export const SessionBar: React.FC<Props> = ({ onOpenShift, onCloseShift }) => {
  const { session, loading } = useSession();
  const { hasPermission } = useAuth();

  if (loading) {
    return <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>Loading...</span>;
  }

  return session ? (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
      <Circle size={8} color="#4ade80" fill="#4ade80" />
      <span style={{ color: 'var(--color-success)', fontSize: '0.8rem', fontWeight: 600 }}>
        Session #{session.session_id}
      </span>
      {hasPermission('sessions') && (
        <button onClick={onCloseShift} style={{
          padding: '4px 10px', borderRadius: '6px', cursor: 'pointer',
          background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.3)',
          color: '#fbbf24', fontSize: '0.75rem', fontWeight: 600,
        }}>
          Close Shift
        </button>
      )}
    </div>
  ) : (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
      <Circle size={8} color="#f87171" fill="#f87171" />
      <span style={{ color: '#f87171', fontSize: '0.8rem', fontWeight: 600 }}>
        No Active Shift
      </span>
      {hasPermission('sessions') && (
        <button onClick={onOpenShift} style={{
          padding: '4px 10px', borderRadius: '6px', cursor: 'pointer',
          background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.3)',
          color: 'var(--color-success)', fontSize: '0.75rem', fontWeight: 600,
          display: 'flex', alignItems: 'center', gap: '4px',
        }}>
          <DollarSign size={13} /> Open Shift
        </button>
      )}
    </div>
  );
};
