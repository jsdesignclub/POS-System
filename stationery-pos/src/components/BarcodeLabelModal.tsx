import React, { useState, useMemo, useEffect } from 'react';
import { X, Printer, Search, CheckSquare, Square, Thermometer } from 'lucide-react';
import { generateLabelHtml } from '../utils/barcode';

interface Product {
  product_id: number;
  barcode: string;
  name: string;
  retail_price: number;
}

interface BarcodeLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
}

const getApi = () => (window as any).api;

export const BarcodeLabelModal: React.FC<BarcodeLabelModalProps> = ({ isOpen, onClose, products }) => {
  const [search, setSearch] = useState('');
  const [quantities, setQuantities] = useState<Map<number, number>>(new Map());
  const [printers, setPrinters] = useState<string[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState('');
  const [thermalStatus, setThermalStatus] = useState<'idle' | 'printing' | 'done' | 'error'>('idle');

  useEffect(() => {
    const api = getApi();
    if (api?.listPrinters) {
      api.listPrinters().then((list: any) => {
        const names = (Array.isArray(list) ? list : []).map((p: any) => p.name);
        setPrinters(names);
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (printers.length > 0 && !selectedPrinter) {
      setSelectedPrinter(printers[0]);
    }
  }, [printers, selectedPrinter]);

  const filtered = useMemo(
    () => products.filter(
      (p) => !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode.includes(search)
    ),
    [products, search]
  );

  const totalLabels = useMemo(
    () => Array.from(quantities.values()).reduce((sum, q) => sum + q, 0),
    [quantities]
  );

  const isSelected = (id: number) => quantities.has(id) && (quantities.get(id) ?? 0) > 0;

  const toggleAll = () => {
    if (filtered.every((p) => isSelected(p.product_id))) {
      const next = new Map(quantities);
      for (const p of filtered) next.delete(p.product_id);
      setQuantities(next);
    } else {
      const next = new Map(quantities);
      for (const p of filtered) {
        if (!isSelected(p.product_id)) next.set(p.product_id, 1);
      }
      setQuantities(next);
    }
  };

  const toggle = (id: number) => {
    const next = new Map(quantities);
    if (isSelected(id)) {
      next.delete(id);
    } else {
      next.set(id, 1);
    }
    setQuantities(next);
  };

  const setQty = (id: number, val: number) => {
    const next = new Map(quantities);
    if (val <= 0) {
      next.delete(id);
    } else {
      next.set(id, val);
    }
    setQuantities(next);
  };

  const expandQuantities = (): Product[] => {
    const result: Product[] = [];
    for (const p of products) {
      const qty = quantities.get(p.product_id) ?? 0;
      for (let i = 0; i < qty; i++) {
        result.push(p);
      }
    }
    return result;
  };

  const handleBrowserPrint = () => {
    if (totalLabels === 0) return;
    const toPrint = expandQuantities();
    const html = generateLabelHtml(
      toPrint.map((p) => ({ barcode: p.barcode, name: p.name, price: p.retail_price }))
    );
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(html);
    w.document.close();
  };

  const toEscPosLabelBuffer = (products: Product[]): number[] => {
    const buf: number[] = [];
    const esc = 0x1B;
    const gs = 0x1D;
    const lf = 0x0A;

    const text = (s: string) => { for (const c of s) buf.push(c.charCodeAt(0)); buf.push(lf); };

    for (const p of products) {
      buf.push(esc, 0x40);
      buf.push(gs, 0x21, 0x01);
      buf.push(esc, 0x61, 0x01);
      text(p.name);
      buf.push(gs, 0x21, 0x00);
      buf.push(esc, 0x61, 0x00);
      text('Barcode: ' + p.barcode);
      text('Price: Rs ' + p.retail_price.toFixed(2));
      buf.push(gs, 0x6B, 0x02, ...Array.from(Buffer.from(p.barcode, 'ascii')), 0x00);
      buf.push(esc, 0x64, 0x03);
      buf.push(gs, 0x56, 0x00);
    }

    return buf;
  };

  const handleThermalPrint = async () => {
    if (!selectedPrinter || totalLabels === 0) return;
    setThermalStatus('printing');
    try {
      const api = getApi();
      const buffer = toEscPosLabelBuffer(expandQuantities());
      const result = await api.printRaw({ printerName: selectedPrinter, buffer });
      if (result.success) {
        setThermalStatus('done');
        setTimeout(() => setThermalStatus('idle'), 2000);
      } else {
        setThermalStatus('error');
        setTimeout(() => setThermalStatus('idle'), 3000);
      }
    } catch {
      setThermalStatus('error');
      setTimeout(() => setThermalStatus('idle'), 3000);
    }
  };

  const allSelected = filtered.length > 0 && filtered.every((p) => isSelected(p.product_id));

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
          borderRadius: '14px', padding: '1.5rem', width: '560px', maxWidth: '95vw',
          maxHeight: '85vh', display: 'flex', flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
            Print Barcode Labels
          </h2>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.4rem', display: 'flex' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
          <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#888' }} />
          <input
            type="text"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.75rem 0.5rem 2rem',
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
              borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none',
            }}
          />
        </div>

        <div
          style={{
            flex: 1, overflowY: 'auto', marginBottom: '0.75rem',
            border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px',
            background: 'rgba(255,255,255,0.02)',
          }}
        >
          <div
            onClick={toggleAll}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 0.75rem',
              borderBottom: '1px solid rgba(255,255,255,0.06)', cursor: 'pointer',
              color: '#c4b5fd', fontWeight: 600, fontSize: '0.82rem',
              background: 'rgba(167,139,250,0.06)',
            }}
          >
            {allSelected ? <CheckSquare size={16} /> : <Square size={16} />}
            {allSelected ? 'Deselect All' : 'Select All'}
            <span style={{ marginLeft: 'auto', color: 'var(--color-text-muted)', fontWeight: 400 }}>
              {totalLabels} label{totalLabels !== 1 ? 's' : ''}
            </span>
          </div>
          {filtered.length === 0 ? (
            <p style={{ padding: '2rem', textAlign: 'center', color: '#666', margin: 0 }}>No products found.</p>
          ) : (
            filtered.map((p) => {
              const checked = isSelected(p.product_id);
              const qty = quantities.get(p.product_id) ?? 1;
              return (
                <div
                  key={p.product_id}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.75rem',
                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                    color: 'var(--color-text-heading)', fontSize: '0.85rem', transition: 'background 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <div onClick={() => toggle(p.product_id)} style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                    {checked ? <CheckSquare size={16} color="#14b8a6" /> : <Square size={16} color="#666" />}
                  </div>
                  <span style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem', minWidth: '70px' }}>{p.barcode}</span>
                  <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                  <span style={{ color: '#14b8a6', fontWeight: 600, fontSize: '0.8rem', marginRight: '0.5rem' }}>Rs {p.retail_price.toFixed(2)}</span>
                  {checked && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <button
                        onClick={(e) => { e.stopPropagation(); setQty(p.product_id, qty - 1); }}
                        style={{
                          width: '22px', height: '22px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.15)',
                          background: 'rgba(255,255,255,0.06)', color: 'var(--color-text-heading)', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', padding: 0,
                        }}
                      >−</button>
                      <input
                        type="number"
                        min="1"
                        value={qty}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => { const v = parseInt(e.target.value) || 0; setQty(p.product_id, v); }}
                        style={{
                          width: '36px', textAlign: 'center', padding: '0.2rem 0',
                          background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '4px', color: 'var(--color-text-heading)', fontSize: '0.8rem',
                          fontFamily: 'inherit', outline: 'none',
                        }}
                      />
                      <button
                        onClick={(e) => { e.stopPropagation(); setQty(p.product_id, qty + 1); }}
                        style={{
                          width: '22px', height: '22px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.15)',
                          background: 'rgba(255,255,255,0.06)', color: 'var(--color-text-heading)', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', padding: 0,
                        }}
                      >+</button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Printer selector for thermal */}
        {printers.length > 0 && (
          <div style={{ marginBottom: '0.75rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <select
              value={selectedPrinter}
              onChange={(e) => setSelectedPrinter(e.target.value)}
              style={{
                flex: 1, padding: '0.45rem 0.6rem', borderRadius: '6px',
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                color: 'var(--color-text-heading)', fontSize: '0.8rem', outline: 'none',
              }}
            >
              {printers.map((name) => (
                <option key={name} value={name} style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>
                  {name}
                </option>
              ))}
            </select>
            <button
              onClick={handleThermalPrint}
              disabled={totalLabels === 0 || thermalStatus === 'printing'}
              style={{
                padding: '0.45rem 0.75rem', borderRadius: '6px', cursor: totalLabels === 0 ? 'not-allowed' : 'pointer', fontWeight: 600,
                background: thermalStatus === 'error' ? 'rgba(239,68,68,0.2)' : 'rgba(20,184,166,0.2)',
                border: `1px solid ${thermalStatus === 'error' ? 'rgba(239,68,68,0.4)' : 'rgba(20,184,166,0.4)'}`,
                color: thermalStatus === 'error' ? '#f87171' : thermalStatus === 'done' ? '#14b8a6' : '#14b8a6',
                fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.35rem',
              }}
            >
              <Thermometer size={14} />
              {thermalStatus === 'printing' ? 'Printing...' : thermalStatus === 'done' ? 'Printed!' : thermalStatus === 'error' ? 'Failed' : 'Thermal'}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={onClose} style={{
            flex: 1, padding: '0.6rem', borderRadius: '8px', cursor: 'pointer',
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa', fontWeight: 600,
          }}>
            Cancel
          </button>
          <button
            onClick={handleBrowserPrint}
            disabled={totalLabels === 0}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              padding: '0.6rem', borderRadius: '8px', cursor: totalLabels === 0 ? 'not-allowed' : 'pointer', fontWeight: 600,
              background: totalLabels === 0 ? 'rgba(20,184,166,0.1)' : 'rgba(20,184,166,0.25)',
              border: `1px solid ${totalLabels === 0 ? 'rgba(20,184,166,0.2)' : 'rgba(20,184,166,0.4)'}`,
              color: totalLabels === 0 ? '#555' : 'var(--color-accent, #14b8a6)',
              fontSize: '0.85rem',
            }}
          >
            <Printer size={16} /> Print Labels ({totalLabels})
          </button>
        </div>
      </div>
    </div>
  );
};
