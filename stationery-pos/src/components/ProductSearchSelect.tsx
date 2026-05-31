import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface Product {
  product_id: number;
  barcode: string;
  name: string;
  cost_price: number;
  retail_price: number;
  stock_qty: number;
}

interface Props {
  products: Product[];
  value: number;
  onChange: (productId: number) => void;
  placeholder?: string;
}

export const ProductSearchSelect: React.FC<Props> = ({ products, value, onChange, placeholder = 'Search by name or scan barcode...' }) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => products.find(p => p.product_id === value), [products, value]);

  const filtered = useMemo(
    () => {
      if (!search.trim()) return products.slice(0, 50);
      const q = search.toLowerCase();
      return products.filter(
        p => p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q)
      ).slice(0, 100);
    },
    [products, search]
  );

  const updatePosition = useCallback(() => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 2, left: rect.left, width: rect.width });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScroll = () => { updatePosition(); };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        const dropdown = document.getElementById('product-search-dropdown');
        if (dropdown && dropdown.contains(e.target as Node)) return;
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (val: string) => {
    setSearch(val);
    if (!open) { setOpen(true); updatePosition(); }

    const exactBarcode = products.find(p => p.barcode === val);
    if (exactBarcode) {
      onChange(exactBarcode.product_id);
      setSearch('');
      setOpen(false);
    }
  };

  const handleSelect = (productId: number) => {
    onChange(productId);
    setSearch('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleClear = () => {
    onChange(0);
    setSearch('');
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ display: 'flex', gap: '0.25rem' }}>
        <input
          ref={inputRef}
          type="text"
          value={selected && !open ? '' : search}
          placeholder={selected ? selected.name : placeholder}
          onFocus={() => { setOpen(true); setSearch(''); updatePosition(); }}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur(); }
            if (e.key === 'Enter' && filtered.length === 1) {
              handleSelect(filtered[0].product_id);
            }
          }}
          style={{
            width: '100%', boxSizing: 'border-box', padding: '0.35rem 0.5rem',
            background: 'rgba(255,255,255,0.06)',
            border: selected
              ? '1px solid rgba(20,184,166,0.5)'
              : '1px solid rgba(167,139,250,0.3)',
            borderRadius: '5px', color: selected ? '#14b8a6' : 'var(--color-text-heading)',
            fontSize: '0.8rem', outline: 'none',
          }}
        />
        {selected && (
          <button onClick={handleClear}
            style={{
              padding: '0.35rem 0.5rem', borderRadius: '5px', cursor: 'pointer',
              background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)',
              color: '#f87171', fontSize: '0.7rem', whiteSpace: 'nowrap',
            }}>
            X
          </button>
        )}
      </div>

      {open && createPortal(
        <div id="product-search-dropdown" style={{
          position: 'fixed', top: pos.top, left: pos.left, width: pos.width,
          zIndex: 99999, maxHeight: '250px', overflowY: 'auto',
          background: '#2a2640', border: '1px solid rgba(167,139,250,0.3)',
          borderRadius: '6px', boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '0.6rem', color: '#64748b', fontSize: '0.78rem', textAlign: 'center' }}>
              No products found
            </div>
          ) : (
            filtered.map((p) => (
              <div
                key={p.product_id}
                onClick={() => handleSelect(p.product_id)}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(167,139,250,0.15)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                style={{
                  padding: '0.4rem 0.6rem', cursor: 'pointer',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                  background: p.product_id === value ? 'rgba(20,184,166,0.1)' : 'transparent',
                }}>
                <div style={{ color: p.product_id === value ? '#14b8a6' : 'var(--color-text-heading)', fontSize: '0.82rem', fontWeight: 500 }}>
                  {p.name}
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', color: 'var(--color-text-muted)', fontSize: '0.7rem', marginTop: '1px' }}>
                  <span>Rs{Number(p.retail_price).toFixed(2)}</span>
                  <span>Stock: {p.stock_qty}</span>
                  <span style={{ color: '#64748b' }}>({p.barcode})</span>
                </div>
              </div>
            ))
          )}
        </div>,
        document.body
      )}
    </div>
  );
};
