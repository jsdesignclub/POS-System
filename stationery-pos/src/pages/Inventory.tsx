import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Trash2, Package, Layers, Printer, Wand2, Upload, Download, AlertTriangle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useSearch } from '../context/SearchContext';
import { useAuth } from '../context/AuthContext';
import { PackBreakdownModal } from '../components/PackBreakdownModal';
import { BarcodeLabelModal } from '../components/BarcodeLabelModal';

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

type ProductDraft = Omit<Product, 'product_id'>;

export const Inventory: React.FC = () => {
  const queryClient = useQueryClient();
  const { query } = useSearch();
  const { hasPermission } = useAuth();
  const [searchParams] = useSearchParams();
  const lowStockOnly = searchParams.get('filter') === 'lowstock';

  // ── Data fetching ──────────────────────────────────────────────────────────
  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const rows = await api.getProducts();
      return rows as Product[];
    },
  });

  // ── Mutations ──────────────────────────────────────────────────────────────
  const addMutation = useMutation({
    mutationFn: async (newProd: ProductDraft) => {
      await api.addProduct(newProd);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });

  const updateMutation = useMutation({
    mutationFn: async (prod: Product) => {
      await api.updateProduct(prod);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (productId: number) => {
      await api.deleteProduct(productId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });

  const filteredProducts = useMemo(
    () => products.filter((p) => {
      if (lowStockOnly && p.stock_qty > p.min_stock_level) return false;
      return (
        !query ||
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.barcode.toLowerCase().includes(query.toLowerCase())
      );
    }),
    [products, query, lowStockOnly]
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  const goToPage = (n: number) => setCurrentPage(Math.max(1, Math.min(n, totalPages)));
  useEffect(() => { setCurrentPage(1); }, [query, pageSize]);

  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ count: number; error?: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showBarcodeLabels, setShowBarcodeLabels] = useState(false);
  const [editProduct, setEditProduct] = useState<Partial<Product>>({});

  const openForm = (product?: Product) => {
    setEditProduct(product ?? {});
    setShowForm(true);
  };

  const closeForm = () => {
    setEditProduct({});
    setShowForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);

    const prod: ProductDraft = {
      barcode: fd.get('barcode') as string,
      name: fd.get('name') as string,
      cost_price: Number(fd.get('cost_price')),
      retail_price: Number(fd.get('retail_price')),
      stock_qty: Number(fd.get('stock_qty')),
      min_stock_level: Number(fd.get('min_stock_level')),
    };

    if (editProduct.product_id) {
      updateMutation.mutate({ ...prod, product_id: editProduct.product_id });
    } else {
      addMutation.mutate(prod);
    }
    closeForm();
  };

  // ── CSV Import ──────────────────────────────────────────────────────────────
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) { setImportResult({ count: 0, error: 'CSV must have a header row and at least one data row.' }); return; }
      const header = lines[0].toLowerCase().split(',').map(h => h.trim());
      const bIdx = header.indexOf('barcode');
      const nIdx = header.indexOf('name');
      const cIdx = header.indexOf('cost_price');
      const rIdx = header.indexOf('retail_price');
      const sIdx = header.indexOf('stock_qty');
      const mIdx = header.indexOf('min_stock_level');
      if (bIdx === -1 || nIdx === -1 || cIdx === -1 || rIdx === -1) {
        setImportResult({ count: 0, error: 'CSV must have columns: barcode, name, cost_price, retail_price, stock_qty, min_stock_level' });
        return;
      }
      const products = [];
      const errors = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map(c => c.trim());
        const barcode = cols[bIdx];
        const name = cols[nIdx];
        const cost_price = parseFloat(cols[cIdx]);
        const retail_price = parseFloat(cols[rIdx]);
        const stock_qty = sIdx !== -1 ? parseInt(cols[sIdx], 10) || 0 : 0;
        const min_stock_level = mIdx !== -1 ? parseInt(cols[mIdx], 10) || 0 : 5;
        if (!barcode || !name) { errors.push(`Row ${i + 1}: missing barcode or name`); continue; }
        if (isNaN(cost_price) || isNaN(retail_price)) { errors.push(`Row ${i + 1}: invalid price`); continue; }
        products.push({ barcode, name, cost_price, retail_price, stock_qty, min_stock_level });
      }
      if (products.length === 0) { setImportResult({ count: 0, error: 'No valid rows found. ' + errors.join('; ') }); return; }
      const result = await api.bulkImportProducts(products);
      if (result.success) {
        queryClient.invalidateQueries({ queryKey: ['products'] });
        setImportResult({ count: result.count, error: errors.length > 0 ? 'Skipped ' + errors.length + ' row(s): ' + errors.join('; ') : undefined });
      } else {
        setImportResult({ count: 0, error: result.error || 'Import failed' });
      }
    } catch (err) {
      setImportResult({ count: 0, error: 'Failed to read file: ' + (err instanceof Error ? err.message : 'unknown error') });
    } finally {
      setImporting(false);
      if (e.target) e.target.value = '';
    }
  };

  // ── CSV Export ───────────────────────────────────────────────────────────────
  const handleExport = async () => {
    if (products.length === 0) return;
    setExporting(true);
    try {
      const header = 'barcode,name,cost_price,retail_price,stock_qty,min_stock_level';
      const rows = products.map(p =>
        `${p.barcode},${p.name},${p.cost_price},${p.retail_price},${p.stock_qty},${p.min_stock_level}`
      );
      const csv = [header, ...rows].join('\n');
      const filename = `inventory_${new Date().toISOString().slice(0, 10)}.csv`;
      const result = await api.exportCsv({ filename, content: csv });
      if (result.success) {
        setExportMsg(`Saved to: ${result.filePath}`);
      } else if (!result.canceled) {
        setExportMsg('Export failed.');
      }
    } catch {
      setExportMsg('Export failed.');
    } finally {
      setExporting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ padding: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <Package size={24} color="var(--accent, #a78bfa)" />
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>
          Inventory Management
        </h1>
        {lowStockOnly && (
          <span style={{
            display: 'flex', alignItems: 'center', gap: '0.35rem',
            padding: '0.25rem 0.75rem', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600,
            background: 'rgba(248,113,113,0.15)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171',
          }}>
            <AlertTriangle size={14} /> Low Stock Only
          </span>
        )}
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {hasPermission('inventory') && <button onClick={() => openForm()} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.5rem 1.25rem',
          background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.4)',
          borderRadius: '8px', color: 'var(--color-text-heading)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500,
        }}>
          <Plus size={16} /> Add Product
        </button>}
        <button onClick={() => setShowBreakdown(true)} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.5rem 1.25rem',
          background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.3)',
          borderRadius: '8px', color: '#fbbf24', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500,
        }}>
          <Layers size={16} /> Pack Breakdown
        </button>
        <button onClick={() => setShowBarcodeLabels(true)} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.5rem 1.25rem',
          background: 'rgba(20,184,166,0.12)', border: '1px solid rgba(20,184,166,0.3)',
          borderRadius: '8px', color: '#14b8a6', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500,
        }}>
          <Printer size={16} /> Print Labels
        </button>
        <span style={{ flex: 1 }} />
        {hasPermission('inventory') && <button onClick={() => fileInputRef.current?.click()} disabled={importing} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.5rem 1.25rem',
          background: 'rgba(74,222,128,0.12)', border: '1px solid rgba(74,222,128,0.3)',
          borderRadius: '8px', color: 'var(--color-success)', cursor: importing ? 'not-allowed' : 'pointer',
          fontSize: '0.9rem', fontWeight: 500, opacity: importing ? 0.6 : 1,
        }}>
          <Upload size={16} /> {importing ? 'Importing...' : 'Import CSV'}
        </button>}
        {hasPermission('inventory') && <button onClick={handleExport} disabled={products.length === 0 || exporting} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.5rem 1.25rem',
          background: 'rgba(96,165,250,0.12)', border: '1px solid rgba(96,165,250,0.3)',
          borderRadius: '8px', color: '#60a5fa', cursor: products.length === 0 || exporting ? 'not-allowed' : 'pointer',
          fontSize: '0.9rem', fontWeight: 500, opacity: products.length === 0 || exporting ? 0.5 : 1,
        }}>
          <Download size={16} /> {exporting ? 'Exporting...' : 'Export CSV'}
        </button>}
      </div>

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={handleFileSelect} />

      {/* Export result toast */}
      {exportMsg && (
        <div style={{
          padding: '0.75rem 1rem', marginBottom: '1rem', borderRadius: '8px', fontSize: '0.85rem',
          background: 'rgba(74,222,128,0.12)',
          border: '1px solid rgba(74,222,128,0.3)',
          color: 'var(--color-success)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>{exportMsg}</span>
          <button onClick={() => setExportMsg(null)} style={{
            background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1.1rem', padding: '0 0.25rem',
          }}>x</button>
        </div>
      )}

      {/* Import result toast */}
      {importResult && (
        <div style={{
          padding: '0.75rem 1rem', marginBottom: '1rem', borderRadius: '8px', fontSize: '0.85rem',
          background: importResult.error ? 'rgba(248,113,113,0.12)' : 'rgba(74,222,128,0.12)',
          border: `1px solid ${importResult.error ? 'rgba(248,113,113,0.3)' : 'rgba(74,222,128,0.3)'}`,
          color: importResult.error ? '#f87171' : 'var(--color-success)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span>{importResult.error || `Successfully imported ${importResult.count} product(s).`}</span>
          <button onClick={() => setImportResult(null)} style={{
            background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1.1rem', padding: '0 0.25rem',
          }}>x</button>
        </div>
      )}

      {/* Table */}
      {isLoading ? (
        <p style={{ color: '#aaa' }}>Loading products…</p>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem', color: 'var(--color-text-heading)' }}>
            <thead>
              <tr style={{ background: 'rgba(167,139,250,0.08)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                {['Barcode', 'Name', 'Cost (Rs)', 'Retail (Rs)', 'Stock', 'Min Stock', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 600, color: '#c4b5fd' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>
                    {query ? 'No products match your search.' : 'No products yet. Click <strong>Add Product</strong> to get started.'}
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((p) => (
                  <tr
                    key={p.product_id}
                    style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', transition: 'background 0.15s' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={{ padding: '0.7rem 1rem' }}>{p.barcode}</td>
                    <td style={{ padding: '0.7rem 1rem' }}>{p.name}</td>
                    <td style={{ padding: '0.7rem 1rem' }}>{Number(p.cost_price).toFixed(2)}</td>
                    <td style={{ padding: '0.7rem 1rem' }}>{Number(p.retail_price).toFixed(2)}</td>
                    <td style={{ padding: '0.7rem 1rem' }}>
                      <span style={{
                        color: p.stock_qty <= p.min_stock_level ? '#f87171' : 'var(--color-success)',
                        fontWeight: 600,
                      }}>
                        {p.stock_qty}
                      </span>
                    </td>
                    <td style={{ padding: '0.7rem 1rem' }}>{p.min_stock_level}</td>
                    <td style={{ padding: '0.7rem 1rem', display: 'flex', gap: '0.5rem' }}>
                      {hasPermission('inventory') && <button
                        onClick={() => openForm(p)}
                        title="Edit"
                        style={{ background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#c4b5fd' }}
                      >
                        <Edit size={14} />
                      </button>}
                      {hasPermission('inventory') && <button
                        onClick={() => { if (confirm(`Delete "${p.name}"?`)) deleteMutation.mutate(p.product_id); }}
                        title="Delete"
                        style={{ background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#f87171' }}
                      >
                        <Trash2 size={14} />
                      </button>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginTop: '1rem', gap: '1rem', flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#aaa', fontSize: '0.85rem' }}>
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={e => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
            style={{
              padding: '0.35rem 0.5rem', borderRadius: '6px', fontSize: '0.85rem',
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: 'var(--color-text-heading)',
              outline: 'none', cursor: 'pointer',
            }}
          >
            {[10, 20, 50, 100].map(n => <option key={n} value={n} style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>{n}</option>)}
          </select>
          <span style={{ marginLeft: '0.5rem' }}>
            {filteredProducts.length > 0
              ? `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filteredProducts.length)} of ${filteredProducts.length}`
              : '0 items'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <button onClick={() => goToPage(1)} disabled={currentPage === 1} style={pageBtnStyle}>{'<<'}</button>
          <button onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1} style={pageBtnStyle}>{'<'}</button>
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            let pageNum: number;
            if (totalPages <= 7) {
              pageNum = i + 1;
            } else if (currentPage <= 4) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 3) {
              pageNum = totalPages - 6 + i;
            } else {
              pageNum = currentPage - 3 + i;
            }
            return (
              <button
                key={pageNum}
                onClick={() => goToPage(pageNum)}
                style={{
                  ...pageBtnStyle,
                  background: pageNum === currentPage ? 'rgba(167,139,250,0.3)' : 'transparent',
                  borderColor: pageNum === currentPage ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,0.08)',
                  fontWeight: pageNum === currentPage ? 700 : 400,
                  color: pageNum === currentPage ? 'var(--color-text-heading)' : '#999',
                }}
              >
                {pageNum}
              </button>
            );
          })}
          <button onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages} style={pageBtnStyle}>{'>'}</button>
          <button onClick={() => goToPage(totalPages)} disabled={currentPage === totalPages} style={pageBtnStyle}>{'>>'}</button>
        </div>
      </div>

      {/* ── Modal ── */}
      {showForm && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
          backdropFilter: 'blur(4px)',
        }}>
          <div style={{
            background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
            borderRadius: '14px', padding: '2rem', width: '420px', maxWidth: '95vw',
            boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
          }}>
            <h2 style={{ color: 'var(--color-text-heading)', marginBottom: '1.25rem', fontSize: '1.15rem', fontWeight: 700 }}>
              {editProduct.product_id ? '✏️ Edit Product' : '➕ Add New Product'}
            </h2>

            <form onSubmit={handleSubmit}>
              {/* Barcode */}
              <div style={{ marginBottom: '0.85rem' }}>
                <label style={labelStyle}>Barcode</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input name="barcode" defaultValue={editProduct.barcode ?? ''} required style={{ ...inputStyle, flex: 1 }} />
                  {!editProduct.product_id && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await api.getNextBarcodeNumber();
                        if (res.success) {
                          const input = document.querySelector<HTMLInputElement>('input[name="barcode"]');
                          if (input) { input.value = res.barcode; }
                        }
                      }}
                      title="Generate barcode"
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.35rem', whiteSpace: 'nowrap',
                        padding: '0.5rem 0.75rem', borderRadius: '7px', cursor: 'pointer',
                        background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.4)',
                        color: '#c4b5fd', fontSize: '0.8rem', fontWeight: 500,
                      }}
                    >
                      <Wand2 size={14} /> Generate
                    </button>
                  )}
                </div>
              </div>
              {/* Name */}
              <div style={{ marginBottom: '0.85rem' }}>
                <label style={labelStyle}>Product Name</label>
                <input name="name" defaultValue={editProduct.name ?? ''} required style={inputStyle} />
              </div>
              {/* Prices */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.85rem' }}>
                <div>
                  <label style={labelStyle}>Cost Price (Rs)</label>
                  <input name="cost_price" type="number" step="0.01" min="0" defaultValue={editProduct.cost_price ?? ''} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Retail Price (Rs)</label>
                  <input name="retail_price" type="number" step="0.01" min="0" defaultValue={editProduct.retail_price ?? ''} required style={inputStyle} />
                </div>
              </div>
              {/* Stock */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={labelStyle}>Stock Qty</label>
                  <input name="stock_qty" type="number" min="0" defaultValue={editProduct.stock_qty ?? ''} required style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Min Stock Level</label>
                  <input name="min_stock_level" type="number" min="0" defaultValue={editProduct.min_stock_level ?? ''} required style={inputStyle} />
                </div>
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={closeForm} style={cancelBtnStyle}>Cancel</button>
                <button type="submit" style={saveBtnStyle}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pack Breakdown Modal */}
      <PackBreakdownModal
        isOpen={showBreakdown}
        onClose={() => setShowBreakdown(false)}
        onChanged={() => queryClient.invalidateQueries({ queryKey: ['products'] })}
        products={products}
      />

      {/* Barcode Label Print Modal */}
      <BarcodeLabelModal
        isOpen={showBarcodeLabels}
        onClose={() => setShowBarcodeLabels(false)}
        products={products}
      />
    </div>
  );
};

// ─── Style helpers ────────────────────────────────────────────────────────────
const labelStyle: React.CSSProperties = {
  display: 'block', color: '#c4b5fd', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 500,
};

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0.5rem 0.75rem',
  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
  borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.875rem', boxSizing: 'border-box',
  outline: 'none',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '0.5rem 1.25rem', borderRadius: '8px', cursor: 'pointer',
  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa',
};

const saveBtnStyle: React.CSSProperties = {
  padding: '0.5rem 1.5rem', borderRadius: '8px', cursor: 'pointer',
  background: 'rgba(167,139,250,0.25)', border: '1px solid rgba(167,139,250,0.5)', color: 'var(--color-text-heading)', fontWeight: 600,
};

const pageBtnStyle: React.CSSProperties = {
  padding: '0.35rem 0.65rem', borderRadius: '6px', cursor: 'pointer',
  background: 'transparent', border: '1px solid rgba(255,255,255,0.08)',
  color: '#999', fontSize: '0.8rem', minWidth: '32px', textAlign: 'center',
  transition: 'all 0.15s',
};
