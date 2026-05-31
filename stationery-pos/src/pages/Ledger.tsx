import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wallet, ChevronDown, ChevronUp, ShoppingCart, Receipt, Plus, Edit, Trash2, TrendingUp, TrendingDown, FileText, X } from 'lucide-react';
import { Chart, registerables } from 'chart.js';
import { useAuth } from '../context/AuthContext';

Chart.register(...registerables);

const api = (window as any).api;

interface Session {
  session_id: number;
  opening_time: string;
  closing_time: string | null;
  opening_balance: number;
  expected_closing_balance: number | null;
  actual_closing_balance: number | null;
  discrepancy: number | null;
  status: 'open' | 'closed';
  cash_sales: number;
  expenses: number;
}

interface Expense {
  expense_id: number;
  title: string;
  category: string;
  amount: number;
  logged_at: string;
  session_id: number | null;
  user_id: number;
}

// ─── Tab Button ───────────────────────────────────────────────────────────────
const tabStyle = (active: boolean): React.CSSProperties => ({
  padding: '0.5rem 1.25rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 600,
  fontSize: '0.85rem', border: 'none', fontFamily: 'inherit',
  background: active ? 'rgba(20,184,166,0.2)' : 'transparent',
  color: active ? '#14b8a6' : 'var(--color-text-muted)',
  transition: 'all 0.15s',
});

const fmt = (n: number) => `Rs ${Number(n).toFixed(2)}`;

export const Ledger: React.FC = () => {
  const [tab, setTab] = useState<'sessions' | 'expenses' | 'pl'>('sessions');

  return (
    <div style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <Wallet size={24} color="var(--accent, #a78bfa)" />
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>
          Ledger & P&L
        </h1>
      </div>

      <div style={{ display: 'inline-flex', gap: '0.25rem', marginBottom: '1.25rem', padding: '0.25rem', background: 'rgba(255,255,255,0.04)', borderRadius: '10px' }}>
        <button onClick={() => setTab('sessions')} style={tabStyle(tab === 'sessions')}>Sessions</button>
        <button onClick={() => setTab('expenses')} style={tabStyle(tab === 'expenses')}>Expenses</button>
        <button onClick={() => setTab('pl')} style={tabStyle(tab === 'pl')}>P&L Report</button>
      </div>

      {tab === 'sessions' && <SessionsView />}
      {tab === 'expenses' && <ExpensesView />}
      {tab === 'pl' && <PLView />}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// SESSIONS TAB
// ═══════════════════════════════════════════════════════════════════════════════
const SessionsView: React.FC = () => {
  const { hasPermission } = useAuth();
  const [expandedSession, setExpandedSession] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: async () => await api.getAllSessions() as Session[],
  });

  const toggleSession = async (sessionId: number) => {
    if (expandedSession === sessionId) { setExpandedSession(null); setDetail(null); return; }
    setExpandedSession(sessionId);
    setDetailLoading(true);
    try {
      const res = await api.getSessionDetail(sessionId);
      if (res.success) setDetail(res);
    } catch (err) { console.error(err); }
    finally { setDetailLoading(false); }
  };

  const dt = (s: string) => new Date(s).toLocaleString();

  if (isLoading) return <p style={{ color: '#aaa' }}>Loading sessions...</p>;
  if (sessions.length === 0) return <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>No sessions yet.</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {sessions.map((s) => {
        const isOpen = s.status === 'open';
        const discrepancy = s.discrepancy ?? 0;
        const isExpanded = expandedSession === s.session_id;
        return (
          <div key={s.session_id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '10px', border: `1px solid ${isOpen ? 'rgba(74,222,128,0.3)' : 'rgba(255,255,255,0.08)'}` }}>
            <div
              onClick={() => toggleSession(s.session_id)}
              style={{ display: 'grid', gridTemplateColumns: '60px 1fr 1fr 1fr 1fr 80px 40px', gap: '0.5rem', padding: '0.75rem 1rem', cursor: 'pointer', alignItems: 'center', fontSize: '0.85rem', color: 'var(--color-text-heading)', transition: 'background 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
            >
              <div style={{ fontWeight: 700, color: '#c4b5fd' }}>#{s.session_id}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{dt(s.opening_time)}</div>
              <div style={{ fontSize: '0.78rem', color: s.closing_time ? 'var(--color-text-muted)' : '#666' }}>{s.closing_time ? dt(s.closing_time) : '—'}</div>
              <div style={{ textAlign: 'right' }}>{fmt(s.cash_sales)}</div>
              <div style={{ textAlign: 'right' }}>{fmt(s.expenses)}</div>
              <div style={{ textAlign: 'right' }}>
                {isOpen ? <span style={{ color: 'var(--color-success)', fontSize: '0.75rem', fontWeight: 600 }}>● Open</span> :
                  <span style={{ color: discrepancy === 0 ? 'var(--color-success)' : '#f87171', fontWeight: 600 }}>{discrepancy === 0 ? '✓ OK' : `Rs ${discrepancy.toFixed(0)}`}</span>}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center' }}>{isExpanded ? <ChevronUp size={16} color="var(--color-text-muted)" /> : <ChevronDown size={16} color="var(--color-text-muted)" />}</div>
            </div>
            {isExpanded && (
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '1rem' }}>
                {detailLoading ? <p style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>Loading...</p> :
                detail ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.75rem' }}>
                      <SummaryCard label="Opening Balance" value={fmt(s.opening_balance)} />
                      <SummaryCard label="Cash Sales" value={fmt(s.cash_sales)} color="#4ade80" />
                      <SummaryCard label="Expenses" value={fmt(s.expenses)} color="#f87171" />
                      <SummaryCard label="Expected Closing" value={s.expected_closing_balance !== null ? fmt(s.expected_closing_balance) : '—'} color="#c4b5fd" />
                    </div>
                    {s.actual_closing_balance !== null && (
                      <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', fontSize: '0.85rem' }}>
                        <span style={{ color: 'var(--color-text-muted)' }}>Actual: <strong style={{ color: 'var(--color-text-heading)' }}>{fmt(s.actual_closing_balance)}</strong></span>
                        <span style={{ color: 'var(--color-text-muted)' }}>Discrepancy: <strong style={{ color: discrepancy === 0 ? 'var(--color-success)' : '#f87171' }}>{discrepancy === 0 ? 'None' : fmt(discrepancy)}</strong></span>
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div>
                        <h4 style={{ color: 'var(--color-text-heading)', fontSize: '0.9rem', margin: '0 0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <ShoppingCart size={16} color="#14b8a6" /> Invoices ({detail.invoices.length})
                        </h4>
                        {detail.invoices.length === 0 ? <p style={{ color: '#666', fontSize: '0.85rem' }}>No invoices.</p> : (
                          <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                              <thead><tr style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>#</th>
                                <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>Time</th>
                                <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>Total</th>
                                <th style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>Payment</th>
                              </tr></thead>
                              <tbody>{detail.invoices.map((inv: any) => (
                                <tr key={inv.invoice_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', color: 'var(--color-text-heading)' }}>
                                  <td style={{ padding: '0.35rem 0.5rem', color: '#c4b5fd' }}>{inv.invoice_number}</td>
                                  <td style={{ padding: '0.35rem 0.5rem', fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>{new Date(inv.created_at).toLocaleTimeString()}</td>
                                  <td style={{ padding: '0.35rem 0.5rem', textAlign: 'right', fontWeight: 600 }}>{fmt(inv.total_amount)}</td>
                                  <td style={{ padding: '0.35rem 0.5rem', textAlign: 'center' }}>
                                    <PaymentBadge type={inv.payment_type} />
                                  </td>
                                </tr>
                              ))}</tbody>
                            </table>
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 style={{ color: 'var(--color-text-heading)', fontSize: '0.9rem', margin: '0 0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Receipt size={16} color="#f87171" /> Expenses ({detail.expenses.length})
                        </h4>
                        {detail.expenses.length === 0 ? <p style={{ color: '#666', fontSize: '0.85rem' }}>No expenses.</p> : (
                          <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                              <thead><tr style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>Title</th>
                                <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>Category</th>
                                <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>Amount</th>
                              </tr></thead>
                              <tbody>{detail.expenses.map((exp: any) => (
                                <tr key={exp.expense_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', color: 'var(--color-text-heading)' }}>
                                  <td style={{ padding: '0.35rem 0.5rem' }}>{exp.title}</td>
                                  <td style={{ padding: '0.35rem 0.5rem', fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{exp.category}</td>
                                  <td style={{ padding: '0.35rem 0.5rem', textAlign: 'right', color: '#f87171', fontWeight: 600 }}>{fmt(exp.amount)}</td>
                                </tr>
                              ))}</tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : <p style={{ color: '#f87171', textAlign: 'center' }}>Failed to load details.</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const SummaryCard: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color }) => (
  <div style={{ padding: '0.75rem', textAlign: 'center', background: 'rgba(255,255,255,0.04)', borderRadius: '8px' }}>
    <p style={{ color: 'var(--color-text-muted)', fontSize: '0.72rem', margin: '0 0 4px' }}>{label}</p>
    <p style={{ color: color || 'var(--color-text-heading)', fontWeight: 700, margin: 0 }}>{value}</p>
  </div>
);

const PaymentBadge: React.FC<{ type: string }> = ({ type }) => {
  const map: Record<string, { bg: string; color: string }> = {
    cash: { bg: 'rgba(74,222,128,0.15)', color: 'var(--color-success)' },
    card: { bg: 'rgba(59,130,246,0.15)', color: '#3b82f6' },
    split: { bg: 'rgba(251,191,36,0.15)', color: '#fbbf24' },
  };
  const s = map[type] || { bg: 'rgba(255,255,255,0.1)', color: 'var(--color-text-muted)' };
  return <span style={{ padding: '1px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600, background: s.bg, color: s.color }}>{type.toUpperCase()}</span>;
};

// ═══════════════════════════════════════════════════════════════════════════════
// EXPENSES TAB
// ═══════════════════════════════════════════════════════════════════════════════
const categories = ['utilities', 'supplies', 'rent', 'salaries', 'other'];

const ExpensesView: React.FC = () => {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editExpense, setEditExpense] = useState<Partial<Expense>>({});
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['expenses', fromDate, toDate],
    queryFn: async () => await api.getExpenses({ fromDate: fromDate || null, toDate: toDate || null }) as Expense[],
  });

  const addMutation = useMutation({
    mutationFn: async (e: { title: string; category: string; amount: number }) => {
      const session = await api.getCurrentSession();
      return api.addExpense({ ...e, session_id: session?.session_id || null });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['expenses'] }),
  });

  const updateMutation = useMutation({
    mutationFn: (e: Expense) => api.updateExpense(e),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['expenses'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteExpense(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['expenses'] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const data = {
      title: fd.get('title') as string,
      category: fd.get('category') as string,
      amount: Number(fd.get('amount')),
    };

    if (editExpense.expense_id) {
      updateMutation.mutate({ ...data, expense_id: editExpense.expense_id, logged_at: '', session_id: null, user_id: 1 });
    } else {
      addMutation.mutate(data);
    }
    setShowForm(false);
    setEditExpense({});
  };

  const openForm = (exp?: Expense) => {
    setEditExpense(exp ?? {});
    setShowForm(true);
  };

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
            style={{ padding: '0.35rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
          <span style={{ color: '#666' }}>—</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
            style={{ padding: '0.35rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
          {(fromDate || toDate) && (
            <button onClick={() => { setFromDate(''); setToDate(''); }}
              style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', cursor: 'pointer', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171', fontSize: '0.75rem' }}>
              Clear
            </button>
          )}
        </div>
        {hasPermission('expenses') && (
          <button onClick={() => openForm()} style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem',
            background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.4)',
            borderRadius: '8px', color: '#14b8a6', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600,
          }}>
            <Plus size={16} /> Add Expense
          </button>
        )}
      </div>

      {totalExpenses > 0 && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', background: 'rgba(248,113,113,0.06)', borderRadius: '8px', border: '1px solid rgba(248,113,113,0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: '#f87171', fontWeight: 600, fontSize: '0.85rem' }}>Total Expenses</span>
          <span style={{ color: '#f87171', fontWeight: 700, fontSize: '1.1rem' }}>{fmt(totalExpenses)}</span>
        </div>
      )}

      {isLoading ? (
        <p style={{ color: '#aaa' }}>Loading expenses...</p>
      ) : expenses.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#666', background: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
          No expenses recorded. Click <strong>Add Expense</strong> to get started.
        </div>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', color: 'var(--color-text-heading)' }}>
            <thead>
              <tr style={{ background: 'rgba(248,113,113,0.06)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                {['Title', 'Category', 'Amount', 'Date', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '0.7rem 1rem', textAlign: 'left', fontWeight: 600, color: '#f87171' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {expenses.map((exp) => (
                <tr key={exp.expense_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <td style={{ padding: '0.6rem 1rem', fontWeight: 500 }}>{exp.title}</td>
                  <td style={{ padding: '0.6rem 1rem' }}>
                    <span style={{ padding: '2px 8px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 600, background: 'rgba(148,163,184,0.12)', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>{exp.category}</span>
                  </td>
                  <td style={{ padding: '0.6rem 1rem', fontWeight: 700, color: '#f87171' }}>{fmt(exp.amount)}</td>
                  <td style={{ padding: '0.6rem 1rem', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{new Date(exp.logged_at).toLocaleString()}</td>
                  <td style={{ padding: '0.6rem 1rem', display: 'flex', gap: '0.5rem' }}>
                    {hasPermission('expenses') && (
                      <button onClick={() => openForm(exp)} title="Edit"
                        style={{ background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#c4b5fd' }}>
                        <Edit size={14} />
                      </button>
                    )}
                    {hasPermission('expenses') && (
                      <button onClick={() => { if (confirm(`Delete "${exp.title}"?`)) deleteMutation.mutate(exp.expense_id); }} title="Delete"
                        style={{ background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#f87171' }}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <ExpenseFormModal
          expense={editExpense}
          onClose={() => { setShowForm(false); setEditExpense({}); }}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
};

const ExpenseFormModal: React.FC<{
  expense: Partial<Expense>;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}> = ({ expense, onClose, onSubmit }) => (
  <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }} onClick={onClose}>
    <div style={{ background: '#1e1b2e', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '14px', padding: '2rem', width: '400px', maxWidth: '95vw', boxShadow: '0 25px 60px rgba(0,0,0,0.5)' }} onClick={(e) => e.stopPropagation()}>
      <h2 style={{ color: 'var(--color-text-heading)', marginBottom: '1.25rem', fontSize: '1.15rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Receipt size={18} color="#f87171" /> {expense.expense_id ? 'Edit Expense' : 'Add Expense'}
      </h2>
      <form onSubmit={onSubmit}>
        <div style={{ marginBottom: '0.85rem' }}>
          <label style={{ display: 'block', color: '#f87171', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 500 }}>Title</label>
          <input name="title" defaultValue={expense.title ?? ''} required
            style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.75rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.875rem', outline: 'none' }}
            placeholder="e.g. Electricity bill" />
        </div>
        <div style={{ marginBottom: '0.85rem' }}>
          <label style={{ display: 'block', color: '#f87171', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 500 }}>Category</label>
          <select name="category" defaultValue={expense.category || 'supplies'} required
            style={{ width: '100%', padding: '0.5rem 0.75rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.875rem', outline: 'none' }}>
            {categories.map(c => <option key={c} value={c} style={{ textTransform: 'capitalize', background: '#1e1b2e', color: 'var(--color-text-heading)' }}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
          </select>
        </div>
        <div style={{ marginBottom: '1.25rem' }}>
          <label style={{ display: 'block', color: '#f87171', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 500 }}>Amount (Rs)</label>
          <input name="amount" type="number" step="0.01" min="0" defaultValue={expense.amount ?? ''} required
            style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.75rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.875rem', outline: 'none' }}
            placeholder="0.00" />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" onClick={onClose}
            style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', cursor: 'pointer', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa' }}>
            Cancel
          </button>
          <button type="submit"
            style={{ padding: '0.5rem 1.5rem', borderRadius: '8px', cursor: 'pointer', background: 'rgba(248,113,113,0.2)', border: '1px solid rgba(248,113,113,0.4)', color: '#f87171', fontWeight: 600 }}>
            {expense.expense_id ? 'Update' : 'Add Expense'}
          </button>
        </div>
      </form>
    </div>
  </div>
);

// ═══════════════════════════════════════════════════════════════════════════════
// P&L TAB
// ═══════════════════════════════════════════════════════════════════════════════
const catLabel: Record<string, string> = { utilities: 'Utilities', supplies: 'Supplies', rent: 'Rent', salaries: 'Salaries', other: 'Other' };
const catOrder = ['utilities', 'supplies', 'rent', 'salaries', 'other'];

type CardKey = 'revenue' | 'cogs' | 'expenses' | null;

const PLView: React.FC = () => {
  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstance = useRef<Chart | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showPLAccount, setShowPLAccount] = useState(false);
  const [expandedCard, setExpandedCard] = useState<CardKey>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['pl-report', fromDate, toDate],
    queryFn: async () => {
      const res = await api.getPlReport({ fromDate: fromDate || null, toDate: toDate || null });
      return res;
    },
  });

  const { data: expensesData } = useQuery({
    queryKey: ['pl-expenses', fromDate, toDate],
    queryFn: async () => {
      const res = await api.getExpenses({ fromDate: fromDate || null, toDate: toDate || null });
      return res as Expense[];
    },
  });

  const { data: cogsDetail } = useQuery({
    queryKey: ['cogs-detail', fromDate, toDate, expandedCard],
    queryFn: async () => {
      const res = await api.getCogsDetail({ fromDate: fromDate || null, toDate: toDate || null });
      return res as { success: boolean; items: Array<{ name: string; qty: number; cost_price: number; total_cost: number }> };
    },
    enabled: expandedCard === 'cogs',
  });

  const { data: revenueInvoices } = useQuery({
    queryKey: ['pl-revenue-invoices', fromDate, toDate, expandedCard],
    queryFn: async () => {
      const res = await api.searchInvoices({ fromDate: fromDate || null, toDate: toDate || null, limit: 99999 }) as { invoices: Array<{ invoice_number: string; total_amount: number; payment_type: string; created_at: string }> };
      return res.invoices;
    },
    enabled: expandedCard === 'revenue',
  });

  useEffect(() => {
    if (!chartRef.current || !data?.success) return;
    if (chartInstance.current) chartInstance.current.destroy();

    const days = [...new Set([
      ...(data.dailyRevenue || []).map((d: any) => d.day),
      ...(data.dailyExpenses || []).map((d: any) => d.day),
    ])].sort();

    const revenueMap: Record<string, number> = {};
    for (const d of (data.dailyRevenue || [])) revenueMap[d.day] = Number(d.amount);
    const expenseMap: Record<string, number> = {};
    for (const d of (data.dailyExpenses || [])) expenseMap[d.day] = Number(d.amount);

    const revenueData = days.map(day => revenueMap[day] || 0);
    const expenseData = days.map(day => expenseMap[day] || 0);
    const profitData = days.map((_day, i) => revenueData[i] - expenseData[i]);

    chartInstance.current = new Chart(chartRef.current, {
      type: 'bar',
      data: {
        labels: days,
        datasets: [
          { label: 'Revenue', data: revenueData, backgroundColor: 'rgba(20,184,166,0.6)', borderColor: '#14b8a6', borderWidth: 1 },
          { label: 'Expenses', data: expenseData, backgroundColor: 'rgba(248,113,113,0.6)', borderColor: '#f87171', borderWidth: 1 },
          { label: 'Net Profit', data: profitData, backgroundColor: profitData.map(v => v >= 0 ? 'rgba(74,222,128,0.6)' : 'rgba(248,113,113,0.6)'), borderColor: profitData.map(v => v >= 0 ? '#4ade80' : '#f87171'), borderWidth: 1 },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { labels: { color: 'var(--color-text-muted)', font: { size: 12 } } },
        },
        scales: {
          x: { ticks: { color: 'var(--color-text-muted)' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: 'var(--color-text-muted)', callback: (v) => 'Rs ' + Number(v).toLocaleString() }, grid: { color: 'rgba(255,255,255,0.05)' } },
        },
      },
    });

    return () => { if (chartInstance.current) chartInstance.current.destroy(); };
  }, [data]);

  const isLoadingState = isLoading || !data;
  const pl = data?.success ? data : null;

  const expensesByCategory = (expensesData || []).reduce<Record<string, number>>((acc, e) => {
    const cat = e.category || 'Other';
    acc[cat] = (acc[cat] || 0) + Number(e.amount);
    return acc;
  }, {});

  const periodLabel = fromDate || toDate
    ? `${fromDate || '...'} to ${toDate || '...'}`
    : 'All Time';

  const toggleCard = (key: CardKey) => {
    setExpandedCard(prev => prev === key ? null : key);
  };

  const isExp = (key: CardKey) => expandedCard === key;

  const bd = (label: string, value: string, color: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
      <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>{label}</span>
      <span style={{ color, fontWeight: 600, fontSize: '0.82rem' }}>{value}</span>
    </div>
  );

  return (
    <div>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
          style={{ padding: '0.35rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
        <span style={{ color: '#666' }}>—</span>
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
          style={{ padding: '0.35rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
        {(fromDate || toDate) && (
          <button onClick={() => { setFromDate(''); setToDate(''); }}
            style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', cursor: 'pointer', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171', fontSize: '0.75rem' }}>
            Clear
          </button>
        )}
        <div style={{ flex: 1 }} />
        <button onClick={() => setShowPLAccount(true)}
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.9rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.35)', color: '#a78bfa', fontSize: '0.82rem', fontWeight: 600 }}>
          <FileText size={15} /> P&L Account
        </button>
      </div>

      {isLoadingState ? (
        <p style={{ color: '#aaa' }}>Loading report...</p>
      ) : pl ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
            <div onClick={() => toggleCard('revenue')} style={{ cursor: 'pointer', padding: '1rem', background: isExp('revenue') ? 'rgba(20,184,166,0.08)' : 'rgba(255,255,255,0.04)', borderRadius: '10px', border: `1px solid ${isExp('revenue') ? 'rgba(20,184,166,0.4)' : 'rgba(20,184,166,0.12)'}`, transition: 'all 0.15s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <TrendingUp size={20} color="#14b8a6" />
                <ChevronDown size={16} color="var(--color-text-muted)" style={{ transform: isExp('revenue') ? 'rotate(180deg)' : '', transition: 'transform 0.2s' }} />
              </div>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: '0.5rem 0 4px' }}>Total Revenue</p>
              <p style={{ color: '#14b8a6', fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>{fmt(pl.revenue)}</p>
              {isExp('revenue') && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(20,184,166,0.2)', maxHeight: '200px', overflowY: 'auto' }}>
                  {revenueInvoices ? revenueInvoices.map((inv, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0', borderBottom: '1px solid rgba(255,255,255,0.03)', fontSize: '0.78rem' }}>
                      <span style={{ color: '#c4b5fd', fontWeight: 500 }}>{inv.invoice_number}</span>
                      <span style={{ color: inv.total_amount >= 0 ? '#14b8a6' : '#f87171', fontWeight: 600 }}>{fmt(inv.total_amount)}</span>
                    </div>
                  )) : (
                    <p style={{ color: '#64748b', fontSize: '0.78rem', fontStyle: 'italic' }}>Loading...</p>
                  )}
                </div>
              )}
            </div>

            <div onClick={() => toggleCard('cogs')} style={{ cursor: 'pointer', padding: '1rem', background: isExp('cogs') ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.04)', borderRadius: '10px', border: `1px solid ${isExp('cogs') ? 'rgba(245,158,11,0.4)' : 'rgba(245,158,11,0.12)'}`, transition: 'all 0.15s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <TrendingDown size={20} color="#f59e0b" />
                <ChevronDown size={16} color="var(--color-text-muted)" style={{ transform: isExp('cogs') ? 'rotate(180deg)' : '', transition: 'transform 0.2s' }} />
              </div>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: '0.5rem 0 4px' }}>COGS</p>
              <p style={{ color: '#f59e0b', fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>{fmt(pl.cogs)}</p>
              {isExp('cogs') && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(245,158,11,0.2)' }}>
                  {cogsDetail?.success && cogsDetail.items.length > 0 ? cogsDetail.items.map((item, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0', borderBottom: '1px solid rgba(255,255,255,0.03)', fontSize: '0.78rem' }}>
                      <span style={{ color: 'var(--color-text-muted)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</span>
                      <span style={{ color: '#64748b', margin: '0 0.5rem', whiteSpace: 'nowrap' }}>×{item.qty}</span>
                      <span style={{ color: '#f59e0b', fontWeight: 600, whiteSpace: 'nowrap' }}>{fmt(item.total_cost)}</span>
                    </div>
                  )) : (
                    <p style={{ color: '#64748b', fontSize: '0.78rem', fontStyle: 'italic' }}>No product cost data.</p>
                  )}
                </div>
              )}
            </div>

            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.04)', borderRadius: '10px', border: `1px solid ${pl.grossProfit >= 0 ? 'rgba(74,222,128,0.12)' : 'rgba(248,113,113,0.12)'}` }}>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: '0 0 4px' }}>Gross Profit</p>
              <p style={{ color: pl.grossProfit >= 0 ? 'var(--color-success)' : '#f87171', fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>{fmt(pl.grossProfit)}</p>
            </div>

            <div onClick={() => toggleCard('expenses')} style={{ cursor: 'pointer', padding: '1rem', background: isExp('expenses') ? 'rgba(248,113,113,0.08)' : 'rgba(255,255,255,0.04)', borderRadius: '10px', border: `1px solid ${isExp('expenses') ? 'rgba(248,113,113,0.4)' : 'rgba(248,113,113,0.12)'}`, transition: 'all 0.15s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Receipt size={20} color="#f87171" />
                <ChevronDown size={16} color="var(--color-text-muted)" style={{ transform: isExp('expenses') ? 'rotate(180deg)' : '', transition: 'transform 0.2s' }} />
              </div>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: '0.5rem 0 4px' }}>Expenses</p>
              <p style={{ color: '#f87171', fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>{fmt(pl.expenses)}</p>
              <p style={{ color: '#64748b', fontSize: '0.7rem', margin: '2px 0 0' }}>{pl.expenseCount} expense(s)</p>
              {isExp('expenses') && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(248,113,113,0.2)' }}>
                  {catOrder.map((cat) => {
                    const amt = expensesByCategory[cat] || 0;
                    if (amt === 0) return null;
                    return bd(catLabel[cat] || cat, fmt(amt), '#f87171');
                  })}
                  {Object.keys(expensesByCategory).length === 0 && (
                    <p style={{ color: '#64748b', fontSize: '0.78rem', fontStyle: 'italic' }}>No expenses recorded.</p>
                  )}
                </div>
              )}
            </div>

            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.04)', borderRadius: '10px', border: `1px solid ${pl.netProfit >= 0 ? 'rgba(74,222,128,0.12)' : 'rgba(248,113,113,0.12)'}` }}>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: '0 0 4px' }}>Net Profit</p>
              <p style={{ color: pl.netProfit >= 0 ? 'var(--color-success)' : '#f87171', fontWeight: 700, fontSize: '1.2rem', margin: 0 }}>{fmt(pl.netProfit)}</p>
              <p style={{ color: '#64748b', fontSize: '0.7rem', margin: '2px 0 0' }}>{pl.invoiceCount} invoice(s)</p>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', padding: '1rem', border: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 style={{ color: 'var(--color-text-heading)', fontSize: '0.95rem', margin: '0 0 1rem', fontWeight: 600 }}>Daily Revenue vs Expenses</h3>
            <canvas ref={chartRef} style={{ maxHeight: '300px' }} />
          </div>
        </div>
      ) : (
        <p style={{ color: '#f87171' }}>Failed to load P&L report.</p>
      )}

      {showPLAccount && pl && (
        <PLAccountModal
          pl={pl}
          expensesByCategory={expensesByCategory}
          periodLabel={periodLabel}
          onClose={() => setShowPLAccount(false)}
        />
      )}
    </div>
  );
};

const PLAccountModal: React.FC<{
  pl: any;
  expensesByCategory: Record<string, number>;
  periodLabel: string;
  onClose: () => void;
}> = ({ pl, expensesByCategory, periodLabel, onClose }) => {
  const catOrder = ['utilities', 'supplies', 'rent', 'salaries', 'other'];
  const categoryLabel: Record<string, string> = { utilities: 'Utilities', supplies: 'Supplies', rent: 'Rent', salaries: 'Salaries', other: 'Other' };

  const renderLine = (label: string, amount: number, indent = false) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid rgba(255,255,255,0.04)', marginLeft: indent ? '1.5rem' : 0 }}>
      <span style={{ color: '#cbd5e1', fontSize: '0.85rem' }}>{label}</span>
      <span style={{ color: 'var(--color-text-heading)', fontWeight: amount >= 0 ? 600 : 700, fontFamily: "'Courier New', monospace", fontSize: '0.85rem' }}>
        Rs {Math.abs(amount).toFixed(2)}
      </span>
    </div>
  );

  const renderTotal = (label: string, amount: number, color: string, double = false) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: `${double ? '0.5rem' : '0.4rem'} 0`, borderTop: double ? '3px double rgba(255,255,255,0.15)' : '1px solid rgba(255,255,255,0.1)', marginTop: double ? '0.25rem' : 0 }}>
      <span style={{ color, fontSize: '0.88rem', fontWeight: 700 }}>{label}</span>
      <span style={{ color, fontWeight: 700, fontFamily: "'Courier New', monospace", fontSize: '0.88rem' }}>
        Rs {Math.abs(amount).toFixed(2)}
      </span>
    </div>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#1e1b2e', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', maxWidth: '520px', width: '100%', maxHeight: '90vh', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <h2 style={{ color: 'var(--color-text-heading)', fontSize: '1rem', margin: 0, fontWeight: 700 }}>Profit & Loss Account</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px', display: 'flex' }}><X size={18} /></button>
        </div>

        <div style={{ padding: '1.25rem' }}>
          <h3 style={{ color: '#a78bfa', fontSize: '0.82rem', margin: '0 0 0.25rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Dewmiros Book Shop</h3>
          <p style={{ color: '#64748b', fontSize: '0.75rem', margin: '0 0 1rem' }}>For the period: {periodLabel}</p>

          {renderLine('Sales Revenue', Number(pl.revenue))}
          {renderLine('  Cash', Number(pl.cashRevenue), true)}
          {renderLine('  Card', Number(pl.cardRevenue), true)}
          {renderTotal('Total Revenue', Number(pl.revenue), '#14b8a6')}

          <div style={{ height: '0.5rem' }} />

          {renderLine('Cost of Goods Sold', Number(pl.cogs))}
          {renderTotal('Gross Profit', Number(pl.grossProfit), pl.grossProfit >= 0 ? 'var(--color-success)' : '#f87171', true)}

          <div style={{ height: '0.75rem' }} />

          <p style={{ color: '#64748b', fontSize: '0.72rem', margin: '0 0 0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Expenses</p>
          {catOrder.map((cat) => {
            const amt = expensesByCategory[cat] || 0;
            if (amt === 0) return null;
            return renderLine(categoryLabel[cat] || cat, amt);
          })}
          {Object.keys(expensesByCategory).length === 0 && (
            <p style={{ color: '#64748b', fontSize: '0.8rem', fontStyle: 'italic' }}>No expenses recorded.</p>
          )}
          {renderTotal('Total Expenses', Number(pl.expenses), '#f87171')}

          <div style={{ height: '0.5rem' }} />

          {renderTotal('Net Profit / (Loss)', Number(pl.netProfit), pl.netProfit >= 0 ? 'var(--color-success)' : '#f87171', true)}

          <p style={{ color: '#64748b', fontSize: '0.65rem', marginTop: '1.25rem', textAlign: 'center' }}>
            Generated on {new Date().toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
};


