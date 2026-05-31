import React from 'react';

interface BatchInfo {
  batch_id: number;
  selling_price: number;
  current_qty: number;
  cost_price: number;
  created_at: string;
}

interface BatchPriceSelectModalProps {
  productName: string;
  barcode: string;
  batches: BatchInfo[];
  onSelect: (batchId: number, price: number) => void;
  onClose: () => void;
}

export const BatchPriceSelectModal: React.FC<BatchPriceSelectModalProps> = ({
  productName,
  barcode,
  batches,
  onSelect,
  onClose,
}) => {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1200, backdropFilter: 'blur(6px)', padding: '1rem',
    }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
        borderRadius: '16px', padding: '1.5rem', width: '480px', maxWidth: '100%',
        boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.35rem 1rem', borderRadius: '20px',
            background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.3)',
            color: '#fbbf24', fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.75rem',
          }}>
            Multiple Prices Detected
          </div>
          <h3 style={{ color: 'var(--color-text-heading)', margin: '0 0 0.25rem', fontSize: '1.15rem', fontWeight: 700 }}>
            {productName}
          </h3>
          <p style={{ color: 'var(--color-text-muted)', margin: 0, fontSize: '0.8rem' }}>
            Barcode: {barcode}
          </p>
          <p style={{ color: 'var(--color-text-muted)', margin: '0.5rem 0 0', fontSize: '0.82rem' }}>
            This item has batches with different prices. Select the price printed on the item:
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {batches.map((batch) => (
            <button
              key={batch.batch_id}
              onClick={() => onSelect(batch.batch_id, batch.selling_price)}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '1rem 1.25rem',
                background: 'rgba(255,255,255,0.04)',
                border: `1px solid rgba(20,184,166,0.25)`,
                borderRadius: '12px', cursor: 'pointer',
                transition: 'all 0.15s', textAlign: 'left', width: '100%',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,184,166,0.1)'; e.currentTarget.style.borderColor = 'rgba(20,184,166,0.5)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.borderColor = 'rgba(20,184,166,0.25)'; }}
            >
              <div>
                <span style={{
                  display: 'inline-block', padding: '2px 8px', borderRadius: '6px',
                  background: 'rgba(167,139,250,0.15)', color: '#c4b5fd',
                  fontSize: '0.7rem', fontWeight: 600, marginBottom: '4px',
                }}>
                  Batch #{batch.batch_id}
                </span>
                <p style={{ color: '#64748b', fontSize: '0.78rem', margin: '2px 0 0' }}>
                  Available: {batch.current_qty} copy/-ies
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ color: '#14b8a6', fontWeight: 700, fontSize: '1.25rem' }}>
                  Rs {Number(batch.selling_price).toFixed(2)}
                </span>
              </div>
            </button>
          ))}
        </div>

        <button onClick={onClose} style={{
          width: '100%', marginTop: '1rem', padding: '0.6rem',
          borderRadius: '10px', cursor: 'pointer',
          background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
          color: 'var(--color-text-muted)', fontSize: '0.85rem', fontWeight: 500,
        }}>
          Cancel
        </button>
      </div>
    </div>
  );
};
