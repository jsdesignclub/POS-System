import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download } from 'lucide-react';

const api = (window as any).api;

const fmt = (n: number) => `Rs ${Number(n).toFixed(2)}`;

interface StockItem {
  product_id: number;
  barcode: string;
  name: string;
  available: number;
  cost_price: number;
  retail_price: number;
  opening: number;
  received: number;
  sold: number;
  returned: number;
  other: number;
}

export const StockReport: React.FC = () => {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['stock-summary-report', fromDate, toDate],
    queryFn: async () => {
      const res = await api.getStockSummaryReport({ fromDate: fromDate || null, toDate: toDate || null });
      return res as { success: boolean; items: StockItem[] };
    },
  });

  const items = data?.success ? data.items : [];
  const totOpening = items.reduce((s, i) => s + i.opening, 0);
  const totReceived = items.reduce((s, i) => s + i.received, 0);
  const totSold = items.reduce((s, i) => s + i.sold, 0);
  const totReturned = items.reduce((s, i) => s + i.returned, 0);
  const totOther = items.reduce((s, i) => s + i.other, 0);
  const totAvailable = items.reduce((s, i) => s + i.available, 0);

  const valOpening = items.reduce((s, i) => s + i.opening * i.cost_price, 0);
  const valReceived = items.reduce((s, i) => s + i.received * i.cost_price, 0);
  const valSold = items.reduce((s, i) => s + i.sold * i.cost_price, 0);
  const valAvailable = items.reduce((s, i) => s + i.available * i.cost_price, 0);

  const exportCsv = () => {
    const header = 'Barcode,Product,Opening Qty,Received,Sold,Returned,Other,Available,Cost Price,Opening Value,Received Value,Sold Value,Available Value';
    const rows = items.map(i =>
      `${i.barcode},"${i.name}",${i.opening},${i.received},${i.sold},${i.returned},${i.other},${i.available},${i.cost_price},${(i.opening * i.cost_price).toFixed(2)},${(i.received * i.cost_price).toFixed(2)},${(i.sold * i.cost_price).toFixed(2)},${(i.available * i.cost_price).toFixed(2)}`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-report-${fromDate || 'all'}-${toDate || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <BarChart3 size={24} color="var(--accent, #a78bfa)" />
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>
          Stock Summary Report
        </h1>
      </div>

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
        <button onClick={exportCsv} disabled={items.length === 0}
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.9rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.35)', color: '#a78bfa', fontSize: '0.82rem', fontWeight: 600, opacity: items.length === 0 ? 0.5 : 1 }}>
          <Download size={15} /> Export CSV
        </button>
      </div>

      {isLoading ? (
        <p style={{ color: '#aaa' }}>Loading report...</p>
      ) : items.length > 0 ? (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <th style={thStyle}>Barcode</th>
                <th style={{ ...thStyle, textAlign: 'left' }}>Product</th>
                <th style={thStyle}>Opening</th>
                <th style={thStyle}>Received</th>
                <th style={thStyle}>Sold</th>
                <th style={thStyle}>Returned</th>
                <th style={thStyle}>Other</th>
                <th style={thStyle}>Available</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Cost</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Open Value</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Recv Value</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Sold Value</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Avail Value</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const rowRcvd = item.received * item.cost_price;
                const rowSold = item.sold * item.cost_price;
                const rowAvail = item.available * item.cost_price;
                const rowOpen = item.opening * item.cost_price;
                return (
                  <tr key={item.product_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={tdStyle}>{item.barcode}</td>
                    <td style={{ ...tdStyle, textAlign: 'left', color: 'var(--color-text-heading)', fontWeight: 500 }}>{item.name}</td>
                    <td style={tdStyle}>{item.opening}</td>
                    <td style={tdStyle}>{item.received}</td>
                    <td style={tdStyle}>{item.sold}</td>
                    <td style={tdStyle}>{item.returned}</td>
                    <td style={tdStyle}>{item.other}</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: '#14b8a6' }}>{item.available}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: 'var(--color-text-muted)' }}>{fmt(item.cost_price)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>{fmt(rowOpen)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>{fmt(rowRcvd)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: item.sold > 0 ? '#f59e0b' : '#64748b' }}>{fmt(rowSold)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#14b8a6', fontWeight: 600 }}>{fmt(rowAvail)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid rgba(255,255,255,0.15)', fontWeight: 700 }}>
                <td colSpan={2} style={{ ...tdStyle, color: 'var(--color-text-heading)', fontSize: '0.85rem' }}>TOTAL</td>
                <td style={tdStyle}>{totOpening}</td>
                <td style={tdStyle}>{totReceived}</td>
                <td style={tdStyle}>{totSold}</td>
                <td style={tdStyle}>{totReturned}</td>
                <td style={tdStyle}>{totOther}</td>
                <td style={{ ...tdStyle, color: '#14b8a6' }}>{totAvailable}</td>
                <td style={tdStyle}></td>
                <td style={{ ...tdStyle, textAlign: 'right' }}>{fmt(valOpening)}</td>
                <td style={{ ...tdStyle, textAlign: 'right' }}>{fmt(valReceived)}</td>
                <td style={{ ...tdStyle, textAlign: 'right', color: '#f59e0b' }}>{fmt(valSold)}</td>
                <td style={{ ...tdStyle, textAlign: 'right', color: '#14b8a6' }}>{fmt(valAvailable)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <p style={{ color: 'var(--color-text-muted)' }}>No stock movement data for the selected period.</p>
      )}

      {items.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', marginTop: '1.25rem' }}>
          <SummaryCard label="Opening Stock Value" value={fmt(valOpening)} color="var(--color-text-muted)" />
          <SummaryCard label="Received Stock Value" value={fmt(valReceived)} color="#a78bfa" />
          <SummaryCard label="Sold (COGS) Value" value={fmt(valSold)} color="#f59e0b" />
          <SummaryCard label="Available Stock Value" value={fmt(valAvailable)} color="#14b8a6" />
        </div>
      )}
    </div>
  );
};

const thStyle: React.CSSProperties = {
  padding: '0.6rem 0.5rem', color: 'var(--color-text-muted)', fontWeight: 600, fontSize: '0.75rem',
  textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center', whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.5rem', color: '#c4b5fd', textAlign: 'center', whiteSpace: 'nowrap',
};

const SummaryCard: React.FC<{ label: string; value: string; color: string }> = ({ label, value, color }) => (
  <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.04)', borderRadius: '10px', border: `1px solid ${color}22`, textAlign: 'center' }}>
    <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: '0 0 4px' }}>{label}</p>
    <p style={{ color, fontWeight: 700, fontSize: '1.1rem', margin: 0 }}>{value}</p>
  </div>
);
