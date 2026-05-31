import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Package, ShoppingCart, FileText, Receipt, Wallet, Settings, Menu, X, LogOut, Store, Search, Truck, Users, BarChart3, Sun, Moon } from 'lucide-react';
import { useSearch } from '../context/SearchContext';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { SessionBar } from './SessionBar';
import { OpenSessionModal } from './OpenSessionModal';
import { CloseSessionModal } from './CloseSessionModal';
import './Layout.css';

export const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { query, setQuery } = useSearch();
  const { session, openSession, refreshSession } = useSession();
  const { user, logout, isManager, hasPermission } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const location = useLocation();
  const isPos = location.pathname === '/pos';

  useEffect(() => {
    setQuery('');
  }, [location.pathname]);

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, perm: undefined },
    { name: 'Point of Sale', path: '/pos', icon: ShoppingCart, perm: 'pos' },
    { name: 'Inventory', path: '/inventory', icon: Package, perm: 'inventory' },
    { name: 'Goods Receipt', path: '/goods-receipt', icon: Truck, perm: 'grn' },
    { name: 'Stock Report', path: '/stock-report', icon: BarChart3, perm: 'reports' },
    { name: 'Services', path: '/services', icon: FileText, perm: 'services' },
    { name: 'Invoices', path: '/invoices', icon: Receipt, perm: 'invoices' },
    { name: 'Ledger & P&L', path: '/ledger', icon: Wallet, perm: 'reports' },
    { name: 'Users', path: '/users', icon: Users, perm: 'users' },
  ].filter(item => !item.perm || hasPermission(item.perm));

  const pageHints: Record<string, string> = {
    '/': 'Search dashboard...',
    '/inventory': 'Search products by name or barcode...',
    '/services': 'Search services by name...',
    '/goods-receipt': 'Search GRNs by number or supplier...',
    '/stock-report': 'Search stock report...',
    '/ledger': 'Search expenses...',
    '/settings': 'Search settings...',
  };

  const initials = user?.username
    ? user.username.slice(0, 2).toUpperCase()
    : '??';

  const roleLabel = user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'User';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="layout-container" style={{ display: 'flex', width: '100%', height: '100%' }}>
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`} style={{ display: 'flex', flexDirection: 'column', width: sidebarOpen ? '260px' : '80px', height: '100%', padding: '1.5rem', background: 'var(--color-bg-glass)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderRight: '1px solid var(--color-border)', transition: 'width var(--transition-fast)', flexShrink: 0 }}>
        <div className="sidebar-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          {sidebarOpen && (
            <div className="brand" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-accent)', fontWeight: 700, fontSize: '1.25rem' }}>
              <Store className="brand-icon" size={24} />
              <span className="brand-text">Dewmiros</span>
            </div>
          )}
          <button className="btn btn-glass btn-icon menu-toggle" style={{ background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)', backdropFilter: 'blur(8px)', padding: '0.5rem', borderRadius: '9999px', cursor: 'pointer' }} onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="sidebar-nav" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto', marginTop: '1.25rem', gap: '0.25rem' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', color: 'var(--color-text-secondary)', textDecoration: 'none', transition: 'all var(--transition-fast)', border: '1px solid transparent', display: 'flex', alignItems: 'center', gap: '1rem' }}
                title={item.name}
              >
                <Icon size={20} />
                {sidebarOpen && <span className="nav-label" style={{ whiteSpace: 'nowrap' }}>{item.name}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: 'auto' }}>
          {hasPermission('settings') && (
            <NavLink
              to="/settings"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', color: 'var(--color-text-secondary)', textDecoration: 'none', transition: 'all var(--transition-fast)', border: '1px solid transparent', display: 'flex', alignItems: 'center', gap: '1rem' }}
              title="Settings"
            >
              <Settings size={20} />
              {sidebarOpen && <span className="nav-label">Settings</span>}
            </NavLink>
          )}
          <button
            onClick={handleLogout}
            className="nav-link"
            style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', color: '#ef4444', textDecoration: 'none', transition: 'all var(--transition-fast)', border: '1px solid transparent', display: 'flex', alignItems: 'center', gap: '1rem', background: 'transparent', width: '100%', cursor: 'pointer', textAlign: 'left', fontSize: 'inherit', fontFamily: 'inherit' }}
            title="Logout"
          >
            <LogOut size={20} />
            {sidebarOpen && <span className="nav-label">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, width: '100%', height: '100%', gap: '1rem', padding: '1rem', overflow: 'hidden' }}>
        {/* Header */}
        <header className="top-header glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '72px', padding: '0 2rem', flexShrink: 0, background: 'var(--color-bg-glass)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
          <div className="search-bar" style={{ width: '400px', visibility: isPos ? 'hidden' : 'visible' }}>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)', pointerEvents: 'none' }} />
              <input
                type="text"
                className="input-field"
                placeholder={pageHints[location.pathname] || 'Search...'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ paddingLeft: '2.25rem' }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <SessionBar onOpenShift={() => setShowOpenModal(true)} onCloseShift={() => setShowCloseModal(true)} />
            <button
              onClick={toggleTheme}
              className="btn btn-glass btn-icon"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              style={{ padding: '0.5rem', borderRadius: '9999px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <div className="user-profile" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div className="user-info">
                <p className="user-name" style={{ color: 'var(--color-text-primary)', fontWeight: 600, fontSize: '0.9rem', margin: 0 }}>{user?.username || 'User'}</p>
                <p className="user-role" style={{ fontSize: '0.75rem', color: 'var(--color-accent)', margin: 0 }}>{roleLabel}</p>
              </div>
              <div className="avatar" style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-full)', background: 'var(--color-bg-glass-hover)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, border: '2px solid var(--color-accent)' }}>{initials}</div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="page-wrapper" style={{ flex: 1, overflowY: 'auto', borderRadius: 'var(--radius-lg)' }}>
          <Outlet />
        </div>
      </main>

      {/* Session Modals */}
      <OpenSessionModal
        isOpen={showOpenModal}
        onClose={() => setShowOpenModal(false)}
        onOpen={async (balance) => {
          const err = await openSession(balance);
          if (!err) setShowOpenModal(false);
          return err;
        }}
      />
      {session && (
        <CloseSessionModal
          isOpen={showCloseModal}
          onClose={() => setShowCloseModal(false)}
          sessionId={session.session_id}
          onClosed={() => {
            setShowCloseModal(false);
            refreshSession();
          }}
        />
      )}
    </div>
  );
};
