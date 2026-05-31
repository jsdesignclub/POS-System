import React, { useState, useEffect } from 'react';
import { X, Package, Link2, Unlink, Layers } from 'lucide-react';

const api = (window as any).api;

interface Product {
  product_id: number;
  barcode: string;
  name: string;
  cost_price: number;
  retail_price: number;
  stock_qty: number;
  min_stock_level: number;
}

interface ProductUnit {
  unit_id: number;
  parent_product_id: number;
  child_product_id: number;
  conversion_factor: number;
  parent_name: string;
  parent_barcode: string;
  child_name: string;
  child_barcode: string;
}

interface PackBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged: () => void;
  products: Product[];
}

export const PackBreakdownModal: React.FC<PackBreakdownModalProps> = ({ isOpen, onClose, onChanged, products }) => {
  const [units, setUnits] = useState<ProductUnit[]>([]);
  const [parentId, setParentId] = useState<number | ''>('');
  const [childId, setChildId] = useState<number | ''>('');
  const [conversion, setConversion] = useState<number | ''>('');
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      const u = await api.getProductUnits();
      setUnits(u);
    })();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLinkDirect = async () => {
    console.log('handleLinkDirect called', { parentId, childId, conversion });
    if (!parentId || !childId || !conversion) {
      alert('Missing fields: ' + JSON.stringify({ parentId, childId, conversion }));
      return;
    }
    setLinking(true);
    try {
      const payload = {
        parent_product_id: parentId,
        child_product_id: childId,
        conversion_factor: Number(conversion),
      };
      console.log('Calling api.linkProductUnit with', payload);
      const result = await api.linkProductUnit(payload);
      if (result.success) {
        setParentId('');
        setChildId('');
        setConversion('');
        const u = await api.getProductUnits();
        setUnits(u);
        onChanged();
      } else {
        alert(result.error || 'Failed to link');
      }
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setLinking(false);
    }
  };

  const handleUnlink = async (unitId: number) => {
    if (!confirm('Remove this pack breakdown link?')) return;
    await api.unlinkProductUnit(unitId);
    const u = await api.getProductUnits();
    setUnits(u);
    onChanged();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1100, backdropFilter: 'blur(4px)',
    }} onClick={onClose}>
      <div style={{
        background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
        borderRadius: '14px', padding: '2rem', width: '640px', maxWidth: '95vw',
        maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
      }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Layers size={22} color="#a78bfa" />
            <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
              Pack Breakdown Links
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.5rem' }}>
            <X size={20} />
          </button>
        </div>

        {/* Existing Links */}
        {units.length > 0 && (
          <div style={{ marginBottom: '1.5rem' }}>
            <p style={{ color: '#c4b5fd', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.75rem' }}>
              Existing Links
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {units.map((u) => (
                <div key={u.unit_id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '8px', padding: '0.7rem 1rem',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                    <Package size={16} color="#f59e0b" />
                    <span style={{ color: 'var(--color-text-heading)', fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {u.parent_name}
                    </span>
                    <Layers size={14} color="var(--color-text-muted)" />
                    <span style={{ color: '#14b8a6', fontWeight: 700, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                      1 → {u.conversion_factor}
                    </span>
                    <Layers size={14} color="var(--color-text-muted)" />
                    <span style={{ color: 'var(--color-text-heading)', fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {u.child_name}
                    </span>
                  </div>
                  <button onClick={() => handleUnlink(u.unit_id)} style={{
                    background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)',
                    borderRadius: '6px', color: '#f87171', cursor: 'pointer', padding: '4px 8px',
                    display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', fontWeight: 600,
                    flexShrink: 0,
                  }}>
                    <Unlink size={13} /> Unlink
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* New Link Form */}
        <div>
          <p style={{ color: '#c4b5fd', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.75rem' }}>
            Add New Link
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 80px', gap: '0.75rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>Parent (Bulk Pack)</label>
              <select value={parentId} onChange={(e) => setParentId(Number(e.target.value) || '')} style={selectStyle}>
                <option value="">-- Select --</option>
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.name} (Stock: {p.stock_qty})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>Child (Single Unit)</label>
              <select value={childId} onChange={(e) => setChildId(Number(e.target.value) || '')} style={selectStyle}>
                <option value="">-- Select --</option>
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.name} (Stock: {p.stock_qty})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>Per Pack</label>
              <input type="number" min="1" value={conversion} onChange={(e) => setConversion(Number(e.target.value) || '')} style={{ ...selectStyle, textAlign: 'center' }} placeholder="Qty" />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" onClick={handleLinkDirect} disabled={linking} style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.5rem 1.25rem', borderRadius: '8px', cursor: linking ? 'not-allowed' : 'pointer', fontWeight: 600,
              background: linking ? 'rgba(167,139,250,0.1)' : 'rgba(167,139,250,0.2)',
              border: '1px solid rgba(167,139,250,0.4)', opacity: linking ? 0.6 : 1,
              color: '#c4b5fd', fontSize: '0.85rem',
            }}>
              <Link2 size={15} /> {linking ? 'Linking...' : 'Create Link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const selectStyle: React.CSSProperties = {
  width: '100%', padding: '0.5rem 0.6rem', boxSizing: 'border-box',
  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
  borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none',
};
