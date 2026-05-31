import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Receipt, PackageOpen, AlertTriangle, Wallet, CreditCard, SplitSquareVertical, Calendar, ArrowRight } from 'lucide-react';
import { useSearch } from '../context/SearchContext';

const api = (window as any).api;

interface LowStockProduct {
  product_id: number;
  barcode: string;
  name: string;
  stock_qty: number;
  min_stock_level: number;
}

interface TransactionItem {
  invoice_item_id: number;
  quantity: number;
  total_price: number;
  product_name: string | null;
  service_name: string | null;
}

interface Transaction {
  invoice_id: number;
  invoice_number: string;
  created_at: string;
  total_amount: number;
  payment_type: string;
  items: TransactionItem[];
}

function getDateRange(preset: string): { fromDate: string; toDate: string } {
  const now = new Date();
  const toDate = now.toISOString().slice(0, 10);
  if (preset === 'today') return { fromDate: toDate, toDate };
  if (preset === 'week') {
    const start = new Date(now);
    start.setDate(start.getDate() - start.getDay());
    return { fromDate: start.toISOString().slice(0, 10), toDate };
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { fromDate: start.toISOString().slice(0, 10), toDate };
  }
  return { fromDate: '', toDate: '' };
}

export const Dashboard: React.FC = () => {
  const { query } = useSearch();
  const navigate = useNavigate();
  const [datePreset, setDatePreset] = useState('today');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const range = datePreset === 'custom'
    ? { fromDate: customFrom || null, toDate: customTo || null }
    : getDateRange(datePreset);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => await api.getDashboardStats(),
    refetchInterval: 30000,
  });

  const { data: sales } = useQuery({
    queryKey: ['sales-summary', range.fromDate, range.toDate],
    queryFn: async () => await api.getSalesSummary(range),
    refetchInterval: 30000,
  });

  const { data: lowStock = [] } = useQuery({
    queryKey: ['low-stock-products'],
    queryFn: async () => await api.getLowStockProducts() as LowStockProduct[],
    refetchInterval: 30000,
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ['recent-transactions'],
    queryFn: async () => await api.getRecentTransactions() as Transaction[],
    refetchInterval: 30000,
  });

  const filteredAlerts = useMemo(
    () => lowStock.filter((a) => !query || a.name.toLowerCase().includes(query.toLowerCase())),
    [lowStock, query]
  );

  const fmtRs = (n: number) => `Rs ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtCompact = (n: number) => {
    const v = Number(n);
    if (v >= 1000000) return `Rs ${(v / 1000000).toFixed(2)}M`;
    if (v >= 1000) return `Rs ${(v / 1000).toFixed(1)}K`;
    return `Rs ${v.toFixed(2)}`;
  };

  const kpis = [
    {
      label: "Today's Revenue",
      value: stats ? fmtRs(stats.todayRevenue) : '—',
      sub: stats ? `${stats.totalInvoices} invoice(s)` : '',
      icon: TrendingUp,
      color: '#14b8a6',
    },
    {
      label: 'Total Invoices',
      value: stats ? String(stats.totalInvoices) : '—',
      sub: 'All time',
      icon: Receipt,
      color: '#3b82f6',
    },
    {
      label: 'Inventory Valuation',
      value: stats ? fmtCompact(stats.inventoryValuation) : '—',
      sub: 'At cost price',
      icon: PackageOpen,
      color: '#f59e0b',
    },
    {
      label: 'Low Stock Items',
      value: stats ? String(stats.lowStockCount) : '—',
      sub: stats && stats.lowStockCount > 0 ? 'Action needed' : 'All stocked',
      icon: AlertTriangle,
      color: '#ef4444',
    },
  ];

  const presetBtn = (key: string, label: string) => (
    <button onClick={() => { setDatePreset(key); setCustomFrom(''); setCustomTo(''); }}
      style={{
        padding: '0.35rem 0.85rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '0.78rem',
        background: datePreset === key ? 'rgba(20,184,166,0.2)' : 'rgba(255,255,255,0.05)',
        border: `1px solid ${datePreset === key ? 'rgba(20,184,166,0.4)' : 'rgba(255,255,255,0.1)'}`,
        color: datePreset === key ? '#14b8a6' : 'var(--color-text-muted)',
      }}>
      {label}
    </button>
  );

  const paymentBadge = (type: string) => {
    const map: Record<string, { bg: string; color: string }> = {
      cash: { bg: 'rgba(74,222,128,0.15)', color: 'var(--color-success)' },
      card: { bg: 'rgba(59,130,246,0.15)', color: '#3b82f6' },
      split: { bg: 'rgba(251,191,36,0.15)', color: '#fbbf24' },
    };
    const s = map[type] || { bg: 'rgba(255,255,255,0.1)', color: 'var(--color-text-muted)' };
    return <span style={{ padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600, background: s.bg, color: s.color }}>{type.toUpperCase()}</span>;
  };

  return (
    <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.4rem', fontWeight: 700 }}>Store Overview</h2>
        <p style={{ color: 'var(--color-text-muted)', margin: '0.25rem 0 0', fontSize: '0.85rem' }}>
          Real-time metrics for Dewmiros Book Shop & Ice Cream Bar
        </p>
      </div>

      {/* KPI Cards */}
      {statsLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
          {[1, 2, 3, 4].map(i => (
            <div key={i} style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.04)', borderRadius: '12px', height: '80px' }} />
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
          {kpis.map((kpi, i) => {
            const Icon = kpi.icon;
            return (
              <div key={i} style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.04)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <div style={{ background: `${kpi.color}20`, padding: '0.65rem', borderRadius: '10px', color: kpi.color }}>
                    <Icon size={22} />
                  </div>
                </div>
                <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', margin: 0 }}>{kpi.label}</p>
                <h3 style={{ color: 'var(--color-text-heading)', margin: '0.25rem 0', fontSize: '1.35rem', fontWeight: 700 }}>{kpi.value}</h3>
                <p style={{ color: '#64748b', fontSize: '0.75rem', margin: 0 }}>{kpi.sub}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Sales Summary */}
      <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calendar size={18} color="#14b8a6" />
            <h3 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1rem', fontWeight: 600 }}>Sales Summary</h3>
          </div>
          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {presetBtn('today', 'Today')}
            {presetBtn('week', 'This Week')}
            {presetBtn('month', 'This Month')}
            {presetBtn('custom', 'Custom')}
          </div>
        </div>

        {datePreset === 'custom' && (
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1rem' }}>
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)}
              style={{ padding: '0.35rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
            <span style={{ color: '#666' }}>—</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)}
              style={{ padding: '0.35rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
          </div>
        )}

        {sales ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
            <SalesCard icon={<TrendingUp size={18} />} label="Total Sales" value={fmtRs(sales.total)} sub={`${sales.count} invoice(s)`} color="#14b8a6" onClick={() => navigate('/invoices?from=dashboard')} />
            <SalesCard icon={<Wallet size={18} />} label="Cash" value={fmtRs(sales.cash_received)} color="#4ade80" onClick={() => navigate('/invoices?type=cash')} />
            <SalesCard icon={<CreditCard size={18} />} label="Card" value={fmtRs(sales.card_received)} color="#3b82f6" onClick={() => navigate('/invoices?type=card')} />
            <SalesCard icon={<SplitSquareVertical size={18} />} label="Split" value={fmtRs(sales.split_total)} color="#fbbf24" onClick={() => navigate('/invoices?type=split')} />
          </div>
        ) : (
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>Loading...</p>
        )}
      </div>

      {/* Recent Transactions + Low Stock Alerts */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.25rem' }}>
        <div style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1rem', fontWeight: 600 }}>Recent Transactions</h3>
            <button onClick={() => navigate('/invoices')} style={{
              display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.75rem',
              borderRadius: '6px', cursor: 'pointer', fontWeight: 500, fontSize: '0.78rem',
              background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)', color: '#c4b5fd',
            }}>
              View All <ArrowRight size={14} />
            </button>
          </div>
          {transactions.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '0.85rem', fontStyle: 'italic' }}>No transactions yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {transactions.slice(0, 5).map((t) => (
                <div key={t.invoice_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', background: 'rgba(255,255,255,0.04)', borderRadius: '8px' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ color: '#c4b5fd', fontWeight: 600, fontSize: '0.82rem' }}>{t.invoice_number}</span>
                      {paymentBadge(t.payment_type)}
                    </div>
                    <p style={{ color: '#64748b', fontSize: '0.72rem', margin: '0.15rem 0 0' }}>
                      {new Date(t.created_at).toLocaleString()}
                      {t.items.length > 0 && ` • ${t.items.map(i => i.product_name || i.service_name).filter(Boolean).slice(0, 2).join(', ')}${t.items.length > 2 ? '...' : ''}`}
                    </p>
                  </div>
                  <span style={{ color: '#14b8a6', fontWeight: 700, fontSize: '0.9rem', whiteSpace: 'nowrap', marginLeft: '0.75rem' }}>
                    {fmtRs(t.total_amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1rem', fontWeight: 600 }}>Low Stock Alerts</h3>
            <button onClick={() => navigate('/inventory?filter=lowstock')} style={{
              display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.75rem',
              borderRadius: '6px', cursor: 'pointer', fontWeight: 500, fontSize: '0.78rem',
              background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)', color: '#c4b5fd',
            }}>
              View All <ArrowRight size={14} />
            </button>
          </div>
          {filteredAlerts.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '0.85rem', fontStyle: 'italic' }}>
              {query ? 'No alerts match your search.' : 'All products are well stocked.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {filteredAlerts.slice(0, 5).map((p) => (
                <div key={p.product_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', background: 'rgba(248,113,113,0.06)', borderRadius: '8px', border: '1px solid rgba(248,113,113,0.15)' }}>
                  <div>
                    <p style={{ color: '#f87171', fontWeight: 600, margin: 0, fontSize: '0.85rem' }}>{p.name}</p>
                    <p style={{ color: 'var(--color-text-muted)', fontSize: '0.72rem', margin: '0.1rem 0 0' }}>
                      Barcode: {p.barcode} • Min: {p.min_stock_level}
                    </p>
                  </div>
                  <span style={{ color: '#f87171', fontWeight: 700, fontSize: '0.9rem' }}>{p.stock_qty}</span>
                </div>
              ))}
              {filteredAlerts.length > 5 && (
                <p style={{ color: '#64748b', fontSize: '0.75rem', textAlign: 'center', margin: '0.25rem 0 0' }}>
                  +{filteredAlerts.length - 5} more item(s)
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SalesCard: React.FC<{ icon?: React.ReactNode; label: string; value: string; color: string; sub?: string; onClick?: () => void }> = ({ icon, label, value, color, sub, onClick }) => (
  <div onClick={onClick} style={{ padding: '0.85rem', background: 'rgba(255,255,255,0.04)', borderRadius: '8px', border: `1px solid ${color}15`, cursor: onClick ? 'pointer' : 'default', transition: 'background 0.15s' }}
    onMouseEnter={e => { if (onClick) e.currentTarget.style.background = 'rgba(255,255,255,0.07)'; }}
    onMouseLeave={e => { if (onClick) e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
  >
    {icon && <div style={{ color, marginBottom: '0.35rem' }}>{icon}</div>}
    <p style={{ color: 'var(--color-text-muted)', fontSize: '0.72rem', margin: 0 }}>{label}</p>
    <p style={{ color, fontWeight: 700, fontSize: '1rem', margin: '0.15rem 0' }}>{value}</p>
    {sub && <p style={{ color: '#64748b', fontSize: '0.68rem', margin: 0 }}>{sub}</p>}
    {onClick && <p style={{ color: '#64748b', fontSize: '0.65rem', margin: '0.25rem 0 0' }}>Click for details →</p>}
  </div>
);
