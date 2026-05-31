import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Package, Link2, Unlink, Layers, Search } from 'lucide-react';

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

const selectStyle: React.CSSProperties = {
  width: '100%', padding: '0.5rem 0.6rem', boxSizing: 'border-box',
  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
  borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none',
};

interface SearchSelectProps {
  value: number | '';
  onChange: (id: number | '') => void;
  products: Product[];
  placeholder: string;
  label: string;
}

const SearchSelect: React.FC<SearchSelectProps> = ({ value, onChange, products, placeholder, label }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = products.find(p => p.product_id === value);

  const filtered = useMemo(() => {
    if (!query) return products;
    const q = query.toLowerCase();
    return products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q)
    );
  }, [query, products]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const displayItems = filtered.slice(0, 50);
  const moreCount = filtered.length - 50;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>{label}</label>
      {value && selected ? (
        <div
          style={{ ...selectStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', paddingRight: '0.4rem' }}
          onClick={() => { setOpen(true); setQuery(''); }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
            {selected.name} <span style={{ color: '#14b8a6', fontSize: '0.7rem' }}>(Stock: {selected.stock_qty})</span>
          </span>
          <button
            onClick={(e) => { e.stopPropagation(); onChange(''); setQuery(''); }}
            style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px 4px', fontSize: '0.85rem', flexShrink: 0 }}
          >✕</button>
        </div>
      ) : (
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: '#888', pointerEvents: 'none' }} />
          <input
            placeholder={placeholder}
            value={query}
            onChange={e => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            style={{ ...selectStyle, paddingLeft: '1.8rem' }}
          />
        </div>
      )}
      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 1200,
          maxHeight: '220px', overflowY: 'auto',
          background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
          borderRadius: '7px', marginTop: '4px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '0.5rem', color: '#888', fontSize: '0.8rem', textAlign: 'center' }}>No products found</div>
          ) : (
            <>
              {displayItems.map(p => (
                <div
                  key={p.product_id}
                  onClick={() => { onChange(p.product_id); setOpen(false); setQuery(''); }}
                  style={{
                    padding: '0.45rem 0.6rem', cursor: 'pointer', fontSize: '0.82rem',
                    color: 'var(--color-text-heading)',
                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(167,139,250,0.15)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  <span style={{ color: '#14b8a6', fontSize: '0.7rem', flexShrink: 0, marginLeft: '0.5rem', fontFamily: 'monospace' }}>{p.barcode}</span>
                </div>
              ))}
              {moreCount > 0 && (
                <div style={{ padding: '0.4rem 0.6rem', color: '#888', fontSize: '0.75rem', textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                  … and {moreCount} more. Type to narrow results.
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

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
            <SearchSelect
              value={parentId}
              onChange={setParentId}
              products={products}
              placeholder="Search by name or barcode…"
              label="Parent (Bulk Pack)"
            />
            <SearchSelect
              value={childId}
              onChange={setChildId}
              products={products}
              placeholder="Search by name or barcode…"
              label="Child (Single Unit)"
            />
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
