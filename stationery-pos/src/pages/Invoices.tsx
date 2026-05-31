import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Receipt, ChevronDown, ChevronUp, Printer, Filter, RotateCcw, ArrowLeft, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { generateReceiptText } from '../utils/escpos';
import { getTaxRate } from '../utils/tax';
import type { ReceiptData } from '../utils/escpos';

import { ReturnModal } from '../components/ReturnModal';

const api = (window as any).api;

interface InvoiceItem {
  invoice_item_id: number;
  product_id: number | null;
  service_id: number | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  product_name: string | null;
  service_name: string | null;
}

interface Invoice {
  invoice_id: number;
  invoice_number: string;
  created_at: string;
  user_id: number;
  subtotal: number;
  discount_amount: number;
  total_amount: number;
  payment_type: string;
  cash_amount: number;
  card_amount: number;
  session_id: number | null;
  returns?: Array<{
    invoice_id: number;
    invoice_number: string;
    total_amount: number;
    created_at: string;
  }>;
}

export const Invoices: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [paymentType, setPaymentType] = useState(searchParams.get('type') || '');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [returnInvoiceId, setReturnInvoiceId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', search, paymentType, fromDate, toDate, page, pageSize],
    queryFn: async () => {
      const res = await api.searchInvoices({ search, paymentType: paymentType || null, fromDate: fromDate || null, toDate: toDate || null, page, limit: pageSize });
      return res as { invoices: Invoice[]; total: number };
    },
  });

  const invoices = data?.invoices || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  useEffect(() => { setPage(1); }, [search, paymentType, fromDate, toDate]);

  const displayedTotal = invoices.reduce((s, i) => s + Number(i.total_amount), 0);

  const handlePrintTable = () => {
    const w = window.open('', '_blank')!;
    if (!w) return;
    const rows = invoices.map((inv) => `
      <tr style="border-bottom:1px solid #ddd">
        <td style="padding:6px 8px">${inv.invoice_number}</td>
        <td style="padding:6px 8px">${new Date(inv.created_at).toLocaleDateString()}</td>
        <td style="padding:6px 8px;text-align:center">${inv.payment_type.toUpperCase()}</td>
        <td style="padding:6px 8px;text-align:right;font-weight:600">Rs ${Number(inv.total_amount).toFixed(2)}</td>
      </tr>`).join('');
    w.document.write(`
      <html><head><title>Invoices</title>
      <style>
        body { font-family:'Segoe UI',sans-serif; padding:20px; }
        h2 { margin-bottom:4px }
        .meta { color:#666; font-size:13px; margin-bottom:16px }
        table { width:100%; border-collapse:collapse; font-size:13px }
        th { background:#f5f5f5; text-align:left; padding:8px; border-bottom:2px solid #ddd }
        td { padding:6px 8px }
        .total-row td { font-weight:700; border-top:2px solid #333; font-size:14px }
        .footer { margin-top:20px; font-size:11px; color:#999; text-align:center }
      </style></head><body>
      <h2>Dewmiros Book Shop</h2>
      <div class="meta">Invoice History${search ? ` &mdash; search: "${search}"` : ''}${fromDate || toDate ? ` &mdash; ${fromDate||'...'} to ${toDate||'...'}` : ''}</div>
      <table>
        <thead><tr><th>Invoice #</th><th>Date</th><th style="text-align:center">Type</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr class="total-row"><td colspan="3" style="text-align:right">Total (${invoices.length} invoice${invoices.length!==1?'s':''}):</td>
          <td style="text-align:right">Rs ${displayedTotal.toFixed(2)}</td></tr>
        </tfoot>
      </table>
      <div class="footer">Generated on ${new Date().toLocaleString()}</div>
      <script>window.print();<\/script>
      </body></html>
    `);
    w.document.close();
  };

  const handlePrintReceipt = async (inv: Invoice) => {
    const res = await api.getInvoice(inv.invoice_id);
    if (!res.success) return;
    const items = res.items.map((i: InvoiceItem) => ({
      name: i.product_name || i.service_name || `Item #${i.invoice_item_id}`,
      quantity: i.quantity,
      unitPrice: i.unit_price,
      total: i.total_price,
    }));
    const created = new Date(inv.created_at);
    const receipt: ReceiptData = {
      storeName: 'Dewmiros Book Shop',
      storeAddress: 'Stationery & Ice Cream Bar',
      invoiceNumber: inv.invoice_number,
      date: created.toLocaleDateString(),
      time: created.toLocaleTimeString(),
      cashier: 'Cashier 1',
      items,
      subtotal: inv.subtotal,
      tax: inv.total_amount - inv.subtotal + (inv.discount_amount || 0),
      taxRate: getTaxRate(),
      discountPercent: inv.subtotal > 0 ? Math.round((inv.discount_amount / inv.subtotal) * 100) : 0,
      discountAmount: inv.discount_amount || 0,
      total: inv.total_amount,
      paymentType: inv.payment_type,
      cashAmount: inv.cash_amount,
      cardAmount: inv.card_amount,
    };
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`
      <html><head><title>Receipt - ${inv.invoice_number}</title>
      <style>
        body { font-family: 'Courier New', monospace; font-size: 12px; width: 80mm; margin: 0 auto; padding: 10px; }
        pre { font-family: 'Courier New', monospace; white-space: pre-wrap; }
      </style></head><body>
      <pre>${generateReceiptText(receipt)}</pre>
      <script>window.print();<\/script>
      </body></html>
    `);
    w.document.close();
  };

  const fmt = (n: number) => `Rs ${Number(n).toFixed(2)}`;
  const dt = (s: string) => new Date(s).toLocaleString();

  const paymentBadge = (type: string) => {
    const map: Record<string, { bg: string; color: string }> = {
      cash: { bg: 'rgba(74,222,128,0.2)', color: 'var(--color-success)' },
      card: { bg: 'rgba(59,130,246,0.2)', color: '#3b82f6' },
      split: { bg: 'rgba(251,191,36,0.2)', color: '#fbbf24' },
    };
    const s = map[type] || { bg: 'rgba(255,255,255,0.1)', color: 'var(--color-text-muted)' };
    return (
      <span style={{ padding: '2px 10px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 600, background: s.bg, color: s.color }}>
        {type.toUpperCase()}
      </span>
    );
  };

  return (
    <div style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        {searchParams.toString() && (
          <button onClick={() => navigate('/')} title="Back to Dashboard"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '0.4rem', display: 'flex' }}>
            <ArrowLeft size={18} />
          </button>
        )}
        <Receipt size={24} color="var(--accent, #a78bfa)" />
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>
          Invoice History
        </h1>
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>{total} total</span>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
          <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#888', pointerEvents: 'none' }} />
          <input
            type="text" placeholder="Search by invoice # or item name..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.75rem 0.5rem 2rem',
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
              borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none',
            }}
          />
        </div>
        <button onClick={() => setShowFilters(!showFilters)} style={{
          display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.75rem',
          borderRadius: '7px', cursor: 'pointer', background: 'rgba(167,139,250,0.12)',
          border: '1px solid rgba(167,139,250,0.3)', color: '#c4b5fd', fontSize: '0.82rem',
        }}>
          <Filter size={15} /> Filters
        </button>
        <button onClick={handlePrintTable} title="Print / Export PDF"
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.75rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)', color: '#c4b5fd', fontSize: '0.82rem' }}>
          <Printer size={15} /> Print
        </button>
        <button onClick={handlePrintTable} title="Export as PDF"
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.75rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(20,184,166,0.12)', border: '1px solid rgba(20,184,166,0.3)', color: '#14b8a6', fontSize: '0.82rem' }}>
          <Download size={15} /> PDF
        </button>
      </div>

      {showFilters && (
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', padding: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)', flexWrap: 'wrap' }}>
          <div>
            <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.72rem', marginBottom: '4px' }}>Payment Type</label>
            <select value={paymentType} onChange={(e) => setPaymentType(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }}>
              <option value="" style={{ background: '#1e1b2e', color: 'var(--color-text-muted)' }}>All</option>
              <option value="cash" style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>Cash</option>
              <option value="card" style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>Card</option>
              <option value="split" style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>Split</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.72rem', marginBottom: '4px' }}>From</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
          </div>
          <div>
            <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.72rem', marginBottom: '4px' }}>To</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }} />
          </div>
          <button onClick={() => { setSearch(''); setPaymentType(''); setFromDate(''); setToDate(''); }}
            style={{ alignSelf: 'flex-end', padding: '0.4rem 0.75rem', borderRadius: '6px', cursor: 'pointer', background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171', fontSize: '0.78rem' }}>
            Clear
          </button>
        </div>
      )}

      {isLoading ? (
        <p style={{ color: '#aaa' }}>Loading invoices...</p>
      ) : invoices.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#666', background: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
          No invoices found.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {/* Page size selector */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', alignItems: 'center' }}>
            <span style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem' }}>Rows:</span>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              style={{ padding: '0.3rem 0.5rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.8rem', outline: 'none' }}>
              <option value={20} style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>20</option>
              <option value={50} style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>50</option>
              <option value={100} style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>100</option>
              <option value={999999} style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>All</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 1rem', background: 'rgba(20,184,166,0.06)', borderRadius: '8px', border: '1px solid rgba(20,184,166,0.15)' }}>
            <span style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem' }}>Page {page} of {totalPages} &mdash; {invoices.length} invoice{invoices.length !== 1 ? 's' : ''}</span>
            <span style={{ color: '#14b8a6', fontWeight: 700, fontSize: '0.95rem' }}>Total: Rs {displayedTotal.toFixed(2)}</span>
          </div>
          {invoices.map((inv) => {
            const isExpanded = expandedId === inv.invoice_id;
            return (
              <div key={inv.invoice_id} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div
                  onClick={() => setExpandedId(isExpanded ? null : inv.invoice_id)}
                  style={{
                    display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr 80px 50px 50px 36px',
                    gap: '0.5rem', padding: '0.7rem 1rem', cursor: 'pointer',
                    alignItems: 'center', fontSize: '0.85rem', color: 'var(--color-text-heading)',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <div style={{ fontWeight: 600, color: '#c4b5fd', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    {inv.invoice_number}
                    {inv.returns && inv.returns.length > 0 && (
                      <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#fbbf24', background: 'rgba(251,191,36,0.15)', padding: '1px 6px', borderRadius: '4px', border: '1px solid rgba(251,191,36,0.25)', whiteSpace: 'nowrap' }}>
                        ↩ ×{inv.returns.length}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{dt(inv.created_at)}</div>
                  <div style={{ textAlign: 'center' }}>{paymentBadge(inv.payment_type)}</div>
                  <div style={{ textAlign: 'right', fontWeight: 700, color: '#14b8a6', fontSize: '0.9rem' }}>{fmt(inv.total_amount)}</div>
                  <div style={{ textAlign: 'center' }}>
                    {hasPermission('pos:return') && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setReturnInvoiceId(inv.invoice_id); }}
                        title="Return items"
                        style={{ background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: '5px', color: '#fbbf24', cursor: 'pointer', padding: '4px 6px', display: 'flex' }}
                      >
                        <RotateCcw size={13} />
                      </button>
                    )}
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <button
                      onClick={(e) => { e.stopPropagation(); handlePrintReceipt(inv); }}
                      title="Print receipt"
                      style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: '5px', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px 6px', display: 'flex' }}
                    >
                      <Printer size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    {isExpanded ? <ChevronUp size={16} color="var(--color-text-muted)" /> : <ChevronDown size={16} color="var(--color-text-muted)" />}
                  </div>
                </div>

                {isExpanded && (
                  <InvoiceDetail invoiceId={inv.invoice_id} />
                )}
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && !isLoading && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
          <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}
            style={{ padding: '0.4rem 0.9rem', borderRadius: '6px', cursor: page <= 1 ? 'default' : 'pointer', background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)', color: page <= 1 ? '#555' : '#c4b5fd', fontSize: '0.82rem', opacity: page <= 1 ? 0.4 : 1 }}>
            Prev
          </button>
          <span style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem' }}>{page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            style={{ padding: '0.4rem 0.9rem', borderRadius: '6px', cursor: page >= totalPages ? 'default' : 'pointer', background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)', color: page >= totalPages ? '#555' : '#c4b5fd', fontSize: '0.82rem', opacity: page >= totalPages ? 0.4 : 1 }}>
            Next
          </button>
        </div>
      )}

      {returnInvoiceId && (
        <ReturnModal
          invoiceId={returnInvoiceId}
          onClose={() => setReturnInvoiceId(null)}
        />
      )}
    </div>
  );
};

const InvoiceDetail: React.FC<{ invoiceId: number }> = ({ invoiceId }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['invoice-detail', invoiceId],
    queryFn: async () => {
      return await api.getInvoice(invoiceId) as {
        success: boolean;
        invoice: Invoice;
        items: InvoiceItem[];
        returns?: Array<{
          invoice_id: number;
          invoice_number: string;
          total_amount: number;
          created_at: string;
        }>;
      };
    },
  });

  if (isLoading) return <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--color-text-muted)', borderTop: '1px solid rgba(255,255,255,0.06)' }}>Loading...</div>;
  if (!data?.success) return <div style={{ padding: '1rem', textAlign: 'center', color: '#f87171', borderTop: '1px solid rgba(255,255,255,0.06)' }}>Failed to load details.</div>;

  const items = data.items || [];
  const totalQty = items.reduce((s, i) => s + i.quantity, 0);
  const returns = data.returns || [];

  return (
    <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '1rem 1rem 1rem 2rem' }}>
      {returns.length > 0 && (
        <div style={{ marginBottom: '0.75rem', padding: '0.5rem 0.75rem', background: 'rgba(251,191,36,0.08)', borderRadius: '8px', border: '1px solid rgba(251,191,36,0.2)', maxWidth: '600px' }}>
          <p style={{ color: '#fbbf24', fontSize: '0.78rem', fontWeight: 600, margin: '0 0 0.35rem' }}>
            <RotateCcw size={13} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
            Returns
          </p>
          {returns.map((r) => (
            <div key={r.invoice_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', padding: '0.15rem 0' }}>
              <span style={{ color: '#fbbf24' }}>{r.invoice_number}</span>
              <span style={{ color: '#f87171' }}>-{Number(r.total_amount).toFixed(2) > '0' ? `Rs ${Math.abs(Number(r.total_amount)).toFixed(2)}` : `Rs 0.00`}</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '0.75rem', maxWidth: '600px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
          <thead>
            <tr style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>Item</th>
              <th style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>Qty</th>
              <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>Price</th>
              <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.invoice_item_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', color: 'var(--color-text-heading)' }}>
                <td style={{ padding: '0.35rem 0.5rem' }}>{i.product_name || i.service_name || `Item #${i.invoice_item_id}`}</td>
                <td style={{ padding: '0.35rem 0.5rem', textAlign: 'center' }}>{i.quantity}</td>
                <td style={{ padding: '0.35rem 0.5rem', textAlign: 'right' }}>Rs {Number(i.unit_price).toFixed(2)}</td>
                <td style={{ padding: '0.35rem 0.5rem', textAlign: 'right', fontWeight: 600 }}>Rs {Number(i.total_price).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {data.invoice?.discount_amount ? (
              <tr style={{ color: '#f87171' }}>
                <td colSpan={3} style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>
                  Discount ({data.invoice.subtotal > 0 ? Math.round((data.invoice.discount_amount / data.invoice.subtotal) * 100) : 0}%):
                </td>
                <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>
                  -Rs {Number(data.invoice.discount_amount).toFixed(2)}
                </td>
              </tr>
            ) : null}
            <tr style={{ color: 'var(--color-text-muted)', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <td style={{ padding: '0.4rem 0.5rem' }}><strong>{items.length} item(s)</strong></td>
              <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>{totalQty}</td>
              <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>Total:</td>
              <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right', fontWeight: 700, color: '#14b8a6' }}>
                Rs {Number(data.invoice?.total_amount || 0).toFixed(2)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
