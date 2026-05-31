import { Component, type ReactNode, type ErrorInfo } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('React Error Boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          height: '100vh', width: '100%', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, #1e293b, #0f172a)',
          color: 'var(--color-text-primary)', fontFamily: 'system-ui, sans-serif', padding: '2rem',
        }}>
          <div style={{ maxWidth: '500px', textAlign: 'center' }}>
            <div style={{
              width: '64px', height: '64px', margin: '0 auto 1.5rem',
              background: 'rgba(248,113,113,0.15)', borderRadius: '16px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              Something went wrong
            </h1>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Stationery POS encountered an error. Please restart the application.
            </p>
            <div style={{
              padding: '0.75rem 1rem', background: 'rgba(0,0,0,0.25)',
              borderRadius: '8px', fontSize: '0.8rem', color: '#64748b',
              textAlign: 'left', wordBreak: 'break-all', marginBottom: '1.5rem',
            }}>
              {this.state.error?.message}
            </div>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: '0.75rem 2rem', background: 'rgba(20,184,166,0.2)',
                border: '1px solid rgba(20,184,166,0.4)', borderRadius: '8px',
                color: '#14b8a6', fontWeight: 600, cursor: 'pointer',
                fontFamily: 'inherit', fontSize: '0.9rem',
              }}
            >
              Restart Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
