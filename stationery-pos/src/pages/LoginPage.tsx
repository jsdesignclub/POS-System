import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Lock, User, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const err = await login(username, password);
      if (err) {
        setError(err);
      } else {
        navigate('/', { replace: true });
      }
    } catch {
      setError('An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', width: '100%',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #1e293b, #0f172a)',
      padding: '1rem',
    }}>
      <div style={{
        width: '400px', maxWidth: '100%',
        background: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '16px',
        padding: '2.5rem',
        boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: '64px', height: '64px',
            background: 'rgba(20,184,166,0.15)',
            borderRadius: '16px',
            marginBottom: '1rem',
          }}>
            <Store size={32} color="#14b8a6" />
          </div>
          <h1 style={{ color: 'var(--color-text-heading)', fontSize: '1.5rem', fontWeight: 700, margin: '0 0 0.25rem' }}>
            Dewmiros Book Shop
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', margin: 0 }}>
            Stationery POS System
          </p>
        </div>

        {error && (
          <div style={{
            padding: '0.75rem 1rem', marginBottom: '1rem',
            background: 'rgba(248,113,113,0.1)',
            border: '1px solid rgba(248,113,113,0.3)',
            borderRadius: '8px',
            color: '#f87171', fontSize: '0.85rem', fontWeight: 500,
            textAlign: 'center',
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', color: '#c4b5fd', fontSize: '0.8rem', fontWeight: 500, marginBottom: '0.35rem' }}>
              <User size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              autoFocus
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '0.7rem 0.9rem',
                background: 'rgba(0,0,0,0.25)',
                border: '1px solid rgba(167,139,250,0.3)',
                borderRadius: '8px',
                color: 'var(--color-text-heading)', fontSize: '0.9rem',
                outline: 'none',
                transition: 'border-color 0.2s',
              }}
              onFocus={(e) => e.target.style.borderColor = 'rgba(20,184,166,0.5)'}
              onBlur={(e) => e.target.style.borderColor = 'rgba(167,139,250,0.3)'}
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', color: '#c4b5fd', fontSize: '0.8rem', fontWeight: 500, marginBottom: '0.35rem' }}>
              <Lock size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '0.7rem 0.9rem',
                background: 'rgba(0,0,0,0.25)',
                border: '1px solid rgba(167,139,250,0.3)',
                borderRadius: '8px',
                color: 'var(--color-text-heading)', fontSize: '0.9rem',
                outline: 'none',
                transition: 'border-color 0.2s',
              }}
              onFocus={(e) => e.target.style.borderColor = 'rgba(20,184,166,0.5)'}
              onBlur={(e) => e.target.style.borderColor = 'rgba(167,139,250,0.3)'}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              padding: '0.75rem',
              background: loading ? 'rgba(20,184,166,0.3)' : 'rgba(20,184,166,0.2)',
              border: loading ? '1px solid rgba(20,184,166,0.2)' : '1px solid rgba(20,184,166,0.4)',
              borderRadius: '8px',
              color: loading ? 'var(--color-text-muted)' : '#14b8a6',
              fontWeight: 600, fontSize: '0.95rem',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
              fontFamily: 'inherit',
            }}
            onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = 'rgba(20,184,166,0.3)'; }}
            onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = 'rgba(20,184,166,0.2)'; }}
          >
            {loading ? (
              <>
                <div style={{ width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.2)', borderTopColor: '#14b8a6', borderRadius: '50%', animation: 'spin 0.6s linear infinite' }} />
                Signing in...
              </>
            ) : (
              <>
                <LogIn size={18} /> Sign In
              </>
            )}
          </button>
        </form>


      </div>
    </div>
  );
};
