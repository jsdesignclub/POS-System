import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PackagePlus, Plus, ChevronDown, ChevronUp, Building2, X, Minus, Truck } from 'lucide-react';
import { useSearch } from '../context/SearchContext';
import { useAuth } from '../context/AuthContext';
import { SuppliersModal } from '../components/SuppliersModal';
import { ProductSearchSelect } from '../components/ProductSearchSelect';

const api = (window as any).api;

interface Grn {
  grn_id: number;
  grn_number: string;
  supplier_id: number | null;
  supplier_name: string | null;
  invoice_ref: string | null;
  received_at: string;
  user_id: number;
  notes: string | null;
  item_count: number;
  total_cost: number;
}

interface Product {
  product_id: number;
  barcode: string;
  name: string;
  cost_price: number;
  retail_price: number;
  stock_qty: number;
}

interface GrnDraftItem {
  tempId: number;
  product_id: number;
  product_name: string;
  product_barcode: string;
  ordered_qty: number;
  received_qty: number;
  damaged_qty: number;
  unit_cost: number;
  selling_price: number;
}

export const GoodsReceipt: React.FC = () => {
  const queryClient = useQueryClient();
  const { query } = useSearch();
  const { hasPermission } = useAuth();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create GRN modal state
  const [showCreate, setShowCreate] = useState(false);
  const [showSuppliers, setShowSuppliers] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<{ supplier_id: number; name: string } | null>(null);
  const [invoiceRef, setInvoiceRef] = useState('');
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<GrnDraftItem[]>([]);
  const [creating, setCreating] = useState(false);

  const { data: grns = [], isLoading } = useQuery({
    queryKey: ['grns'],
    queryFn: async () => {
      const rows = await api.getGrns();
      return rows as Grn[];
    },
    refetchInterval: 30000,
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const rows = await api.getProducts();
      return rows as Product[];
    },
  });

  const filteredGrns = useMemo(
    () => grns.filter(
      (g) => !query ||
        g.grn_number.toLowerCase().includes(query.toLowerCase()) ||
        (g.supplier_name || '').toLowerCase().includes(query.toLowerCase())
    ),
    [grns, query]
  );

  const toggleDetail = async (grnId: number) => {
    if (expandedId === grnId) { setExpandedId(null); setDetail(null); setEditingItem(null); return; }
    setExpandedId(grnId);
    setDetailLoading(true);
    setEditingItem(null);
    try {
      const res = await api.getGrnDetail(grnId);
      if (res.success) setDetail(res);
    } catch (err) { console.error(err); }
    finally { setDetailLoading(false); }
  };

  const [editingItem, setEditingItem] = useState<{ grn_item_id: number; unit_cost: number; selling_price: number; saving: boolean } | null>(null);

  const handleEditItem = (item: any) => {
    setEditingItem({
      grn_item_id: item.grn_item_id,
      unit_cost: item.unit_cost,
      selling_price: item.selling_price || item.unit_cost,
      saving: false,
    });
  };

  const handleCancelEdit = () => setEditingItem(null);

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    setEditingItem(prev => prev ? { ...prev, saving: true } : null);
    try {
      const res = await api.updateGrnItemPrices({
        grn_item_id: editingItem.grn_item_id,
        unit_cost: editingItem.unit_cost,
        selling_price: editingItem.selling_price,
      });
      if (res.success) {
        if (expandedId) {
          const newDetail = await api.getGrnDetail(expandedId);
          if (newDetail.success) setDetail(newDetail);
        }
        queryClient.invalidateQueries({ queryKey: ['grns'] });
        setEditingItem(null);
      } else {
        alert(res.error || 'Failed to update prices');
        setEditingItem(prev => prev ? { ...prev, saving: false } : null);
      }
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Unknown'));
      setEditingItem(prev => prev ? { ...prev, saving: false } : null);
    }
  };

  const handleAddLine = () => {
    setDraftItems(prev => [...prev, {
      tempId: Date.now() + Math.random(),
      product_id: 0,
      product_name: '',
      product_barcode: '',
      ordered_qty: 1,
      received_qty: 1,
      damaged_qty: 0,
      unit_cost: 0,
      selling_price: 0,
    }]);
  };

  const handleRemoveLine = (tempId: number) => {
    setDraftItems(prev => prev.filter(i => i.tempId !== tempId));
  };

  const handleDraftChange = (tempId: number, field: keyof GrnDraftItem, value: any) => {
    setDraftItems(prev => prev.map(i =>
      i.tempId === tempId ? { ...i, [field]: value } : i
    ));
  };

  const handleSelectProductForLine = (tempId: number, productId: number) => {
    const prod = products.find(p => p.product_id === productId);
    if (!prod) return;
    setDraftItems(prev => prev.map(i =>
      i.tempId === tempId ? {
        ...i,
        product_id: prod.product_id,
        product_name: prod.name,
        product_barcode: prod.barcode,
        unit_cost: prod.cost_price,
        selling_price: prod.retail_price,
      } : i
    ));
  };

  const handleCreateGrn = async () => {
    if (draftItems.length === 0) { alert('Add at least one item'); return; }
    if (draftItems.some(i => !i.product_id)) { alert('All lines must have a product selected'); return; }

    setCreating(true);
    try {
      const res = await api.createGrn({
        supplier_id: selectedSupplier?.supplier_id || null,
        invoice_ref: invoiceRef || null,
        notes: notes || null,
        items: draftItems.map(i => ({
          product_id: i.product_id,
          ordered_qty: i.ordered_qty,
          received_qty: i.received_qty,
          damaged_qty: i.damaged_qty,
          unit_cost: i.unit_cost,
          selling_price: i.selling_price || i.unit_cost,
        })),
      });
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['grns'] });
        queryClient.invalidateQueries({ queryKey: ['products'] });
        setShowCreate(false);
        resetForm();
      } else {
        alert(res.error || 'Failed to create GRN');
      }
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Unknown'));
    } finally {
      setCreating(false);
    }
  };

  const resetForm = () => {
    setSelectedSupplier(null);
    setInvoiceRef('');
    setNotes('');
    setDraftItems([]);
  };

  const fmt = (n: number) => `Rs ${Number(n).toFixed(2)}`;
  const dt = (s: string) => new Date(s).toLocaleString();

  return (
    <div style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <Truck size={24} color="var(--accent, #a78bfa)" />
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>
          Goods Receipt Notes
        </h1>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem' }}>
        {hasPermission('grn') && (
          <button onClick={() => setShowCreate(true)} style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem',
            background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.4)',
            borderRadius: '8px', color: 'var(--color-text-heading)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500,
          }}>
            <PackagePlus size={16} /> New Goods Receipt
          </button>
        )}
        <button onClick={() => setShowSuppliers(true)} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem',
          background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.3)',
          borderRadius: '8px', color: '#fbbf24', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500,
        }}>
          <Building2 size={16} /> Manage Suppliers
        </button>
      </div>

      {isLoading ? (
        <p style={{ color: '#aaa' }}>Loading GRNs...</p>
      ) : filteredGrns.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#666', background: 'rgba(255,255,255,0.03)', borderRadius: '10px' }}>
          {query ? 'No GRNs match your search.' : 'No goods receipts yet. Click <strong>New Goods Receipt</strong> to create one.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {filteredGrns.map((grn) => {
            const isExpanded = expandedId === grn.grn_id;
            return (
              <div key={grn.grn_id} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div onClick={() => toggleDetail(grn.grn_id)} style={{
                  display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr 1fr 80px 36px',
                  gap: '0.5rem', padding: '0.7rem 1rem', cursor: 'pointer',
                  alignItems: 'center', fontSize: '0.85rem', color: 'var(--color-text-heading)',
                  transition: 'background 0.15s',
                }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <div style={{ fontWeight: 600, color: '#c4b5fd', fontSize: '0.82rem' }}>{grn.grn_number}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{dt(grn.received_at)}</div>
                  <div style={{ fontSize: '0.82rem', color: '#fbbf24' }}>{grn.supplier_name || '—'}</div>
                  <div style={{ fontSize: '0.82rem' }}>{grn.item_count} item(s)</div>
                  <div style={{ textAlign: 'right', fontWeight: 700, color: '#14b8a6', fontSize: '0.9rem' }}>{fmt(grn.total_cost)}</div>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>{isExpanded ? <ChevronUp size={16} color="var(--color-text-muted)" /> : <ChevronDown size={16} color="var(--color-text-muted)" />}</div>
                </div>

                {isExpanded && (
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '1rem' }}>
                    {detailLoading ? (
                      <p style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>Loading...</p>
                    ) : detail && detail.grn?.grn_id === grn.grn_id ? (
                      <div>
                        {detail.grn.notes && (
                          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem', marginBottom: '0.75rem' }}>
                            Notes: {detail.grn.notes}
                          </p>
                        )}
                        {detail.grn.invoice_ref && (
                          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem', marginBottom: '0.75rem' }}>
                            Supplier Invoice: {detail.grn.invoice_ref}
                          </p>
                        )}
                        <div style={{ overflowX: 'auto', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                            <thead>
                               <tr style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'left' }}>Product</th>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'center' }}>Ordered</th>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'center' }}>Received</th>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'center' }}>Damaged</th>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'right' }}>Unit Cost</th>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'right' }}>Sell Price</th>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'right' }}>Total</th>
                                 <th style={{ padding: '0.4rem 0.75rem', textAlign: 'center', width: '60px' }}></th>
                               </tr>
                             </thead>
                             <tbody>
                               {detail.items.map((item: any) => {
                                 const isEditing = editingItem?.grn_item_id === item.grn_item_id;
                                 return (
                                   <tr key={item.grn_item_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', color: 'var(--color-text-heading)' }}>
                                     <td style={{ padding: '0.4rem 0.75rem' }}>
                                       <span style={{ color: '#c4b5fd' }}>{item.product_name}</span>
                                       <span style={{ color: '#64748b', fontSize: '0.72rem', marginLeft: '0.5rem' }}>({item.product_barcode})</span>
                                     </td>
                                     <td style={{ padding: '0.4rem 0.75rem', textAlign: 'center' }}>{item.ordered_qty}</td>
                                     <td style={{ padding: '0.4rem 0.75rem', textAlign: 'center', color: 'var(--color-success)', fontWeight: 600 }}>{item.received_qty}</td>
                                     <td style={{ padding: '0.4rem 0.75rem', textAlign: 'center', color: item.damaged_qty > 0 ? '#f87171' : 'var(--color-text-muted)' }}>{item.damaged_qty || 0}</td>
                                     <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>
                                       {isEditing ? (
                                         <input type="number" step="0.01" min="0"
                                           value={editingItem.unit_cost}
                                           onChange={(e) => setEditingItem(prev => prev ? { ...prev, unit_cost: Number(e.target.value) } : null)}
                                           style={{ width: '80px', padding: '0.25rem 0.4rem', textAlign: 'right', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '4px', color: 'var(--color-text-heading)', fontSize: '0.8rem', outline: 'none' }} />
                                       ) : (
                                         fmt(item.unit_cost)
                                       )}
                                     </td>
                                     <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right', color: '#14b8a6', fontWeight: 600 }}>
                                       {isEditing ? (
                                         <input type="number" step="0.01" min="0"
                                           value={editingItem.selling_price}
                                           onChange={(e) => setEditingItem(prev => prev ? { ...prev, selling_price: Number(e.target.value) } : null)}
                                           style={{ width: '80px', padding: '0.25rem 0.4rem', textAlign: 'right', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(20,184,166,0.3)', borderRadius: '4px', color: '#14b8a6', fontSize: '0.8rem', outline: 'none' }} />
                                       ) : (
                                         item.selling_price ? fmt(item.selling_price) : '—'
                                       )}
                                     </td>
                                     <td style={{ padding: '0.4rem 0.75rem', textAlign: 'right', fontWeight: 600 }}>{fmt(item.received_qty * item.unit_cost)}</td>
                                      <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center' }}>
                                        {hasPermission('grn') && (
                                          isEditing ? (
                                            <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'center' }}>
                                              <button onClick={handleSaveEdit} disabled={editingItem?.saving}
                                                style={{ padding: '2px 6px', borderRadius: '4px', cursor: 'pointer', background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.3)', color: '#14b8a6', fontSize: '0.7rem', fontWeight: 600 }}>
                                                {editingItem?.saving ? '...' : 'Save'}
                                              </button>
                                              <button onClick={handleCancelEdit}
                                                style={{ padding: '2px 6px', borderRadius: '4px', cursor: 'pointer', background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171', fontSize: '0.7rem', fontWeight: 600 }}>
                                                X
                                              </button>
                                            </div>
                                          ) : (
                                            <button onClick={() => handleEditItem(item)}
                                              style={{ padding: '2px 6px', borderRadius: '4px', cursor: 'pointer', background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)', color: '#c4b5fd', fontSize: '0.7rem' }}>
                                              Edit
                                            </button>
                                          )
                                        )}
                                      </td>
                                   </tr>
                                 );
                               })}
                             </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <p style={{ color: '#f87171', textAlign: 'center' }}>Failed to load detail.</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Create GRN Modal ─── */}
      {showCreate && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1100, backdropFilter: 'blur(4px)', padding: '1rem',
        }} onClick={() => { if (!creating) setShowCreate(false); }}>
          <div style={{
            background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
            borderRadius: '14px', padding: '1.5rem', width: '800px', maxWidth: '100%',
            maxHeight: '90vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <PackagePlus size={22} color="#a78bfa" />
                <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
                  New Goods Receipt Note
                </h2>
              </div>
              <button onClick={() => { if (!creating) setShowCreate(false); }}
                style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.4rem', display: 'flex' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {/* Supplier & Invoice Ref */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>Supplier</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <div style={{
                      flex: 1, padding: '0.5rem 0.75rem', background: 'rgba(255,255,255,0.06)',
                      border: '1px solid rgba(167,139,250,0.3)', borderRadius: '7px',
                      color: selectedSupplier ? 'var(--color-text-heading)' : '#64748b', fontSize: '0.85rem',
                    }}>
                      {selectedSupplier ? selectedSupplier.name : 'No supplier selected'}
                    </div>
                    <button onClick={() => setShowSuppliers(true)}
                      style={{ padding: '0.5rem 0.75rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.4)', color: '#c4b5fd', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                      {selectedSupplier ? 'Change' : 'Select'}
                    </button>
                    {selectedSupplier && (
                      <button onClick={() => setSelectedSupplier(null)}
                        style={{ padding: '0.5rem 0.6rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171', fontSize: '0.78rem' }}>
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>Supplier Invoice Ref</label>
                  <input type="text" value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)}
                    placeholder="e.g. INV-789"
                    style={{
                      width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.75rem',
                      background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
                      borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none',
                    }} />
                </div>
              </div>

              {/* Notes */}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>Notes</label>
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes about this receipt"
                  style={{
                    width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.75rem',
                    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
                    borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none',
                  }} />
              </div>

              {/* Line Items */}
              <div style={{ marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ color: '#c4b5fd', fontSize: '0.85rem', fontWeight: 600 }}>Items</span>
                  <button onClick={handleAddLine}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.75rem', borderRadius: '6px', cursor: 'pointer', background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.3)', color: '#14b8a6', fontSize: '0.78rem', fontWeight: 600 }}>
                    <Plus size={14} /> Add Item
                  </button>
                </div>

                {draftItems.length === 0 ? (
                  <p style={{ color: '#64748b', fontSize: '0.82rem', fontStyle: 'italic', padding: '1rem 0', textAlign: 'center' }}>
                    No items yet. Click "Add Item" to start.
                  </p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                      <thead>
                        <tr style={{ color: 'var(--color-text-muted)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                          <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>Product</th>
                          <th style={{ padding: '0.4rem 0.5rem', textAlign: 'center', width: '70px' }}>Ordered</th>
                          <th style={{ padding: '0.4rem 0.5rem', textAlign: 'center', width: '70px' }}>Received</th>
                          <th style={{ padding: '0.4rem 0.5rem', textAlign: 'center', width: '70px' }}>Damaged</th>
                          <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right', width: '90px' }}>Unit Cost</th>
                          <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right', width: '90px' }}>Sell Price</th>
                          <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right', width: '80px' }}>Total</th>
                          <th style={{ padding: '0.4rem 0.5rem', width: '40px' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {draftItems.map((item) => {
                          const lineTotal = item.received_qty * item.unit_cost;
                          return (
                            <tr key={item.tempId} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', color: 'var(--color-text-heading)' }}>
                              <td style={{ padding: '0.3rem 0.5rem', minWidth: '220px' }}>
                                <ProductSearchSelect
                                  products={products}
                                  value={item.product_id}
                                  onChange={(productId) => handleSelectProductForLine(item.tempId, productId)}
                                />
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', textAlign: 'center' }}>
                                <input type="number" min="0" value={item.ordered_qty} onChange={(e) => handleDraftChange(item.tempId, 'ordered_qty', Math.max(0, Number(e.target.value)))}
                                  style={{ width: '55px', padding: '0.3rem', textAlign: 'center', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '5px', color: 'var(--color-text-heading)', fontSize: '0.8rem', outline: 'none' }} />
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', textAlign: 'center' }}>
                                <input type="number" min="0" value={item.received_qty} onChange={(e) => handleDraftChange(item.tempId, 'received_qty', Math.max(0, Number(e.target.value)))}
                                  style={{ width: '55px', padding: '0.3rem', textAlign: 'center', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '5px', color: 'var(--color-text-heading)', fontSize: '0.8rem', outline: 'none' }} />
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', textAlign: 'center' }}>
                                <input type="number" min="0" value={item.damaged_qty} onChange={(e) => handleDraftChange(item.tempId, 'damaged_qty', Math.max(0, Number(e.target.value)))}
                                  style={{ width: '55px', padding: '0.3rem', textAlign: 'center', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '5px', color: 'var(--color-text-heading)', fontSize: '0.8rem', outline: 'none' }} />
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', textAlign: 'right' }}>
                                <input type="number" min="0" step="0.01" value={item.unit_cost} onChange={(e) => handleDraftChange(item.tempId, 'unit_cost', Number(e.target.value))}
                                  style={{ width: '80px', padding: '0.3rem', textAlign: 'right', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '5px', color: 'var(--color-text-heading)', fontSize: '0.8rem', outline: 'none' }} />
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', textAlign: 'right' }}>
                                <input type="number" min="0" step="0.01" value={item.selling_price} onChange={(e) => handleDraftChange(item.tempId, 'selling_price', Number(e.target.value))}
                                  style={{ width: '80px', padding: '0.3rem', textAlign: 'right', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(20,184,166,0.3)', borderRadius: '5px', color: '#14b8a6', fontSize: '0.8rem', outline: 'none' }}
                                  placeholder="Label price" />
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', textAlign: 'right', fontWeight: 600, color: '#14b8a6' }}>
                                {fmt(lineTotal)}
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', textAlign: 'center' }}>
                                <button onClick={() => handleRemoveLine(item.tempId)}
                                  style={{ background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '4px', color: '#f87171', cursor: 'pointer', padding: '2px 6px', display: 'flex' }}>
                                  <Minus size={12} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1rem', marginTop: '0.5rem' }}>
              <div style={{ color: '#14b8a6', fontWeight: 700, fontSize: '1rem' }}>
                Total: {fmt(draftItems.reduce((s, i) => s + i.received_qty * i.unit_cost, 0))}
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button onClick={() => { if (!creating) { setShowCreate(false); resetForm(); } }}
                  style={{ padding: '0.5rem 1.25rem', borderRadius: '8px', cursor: 'pointer', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa', fontWeight: 600 }}>
                  Cancel
                </button>
                <button onClick={handleCreateGrn} disabled={creating || draftItems.length === 0}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    padding: '0.5rem 1.5rem', borderRadius: '8px', cursor: (creating || draftItems.length === 0) ? 'not-allowed' : 'pointer',
                    background: 'rgba(20,184,166,0.2)', border: '1px solid rgba(20,184,166,0.4)',
                    color: (creating || draftItems.length === 0) ? '#555' : '#14b8a6', fontWeight: 600, opacity: creating ? 0.6 : 1,
                  }}>
                  {creating ? 'Creating...' : 'Create GRN'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Suppliers Modal */}
      <SuppliersModal
        isOpen={showSuppliers}
        onClose={() => setShowSuppliers(false)}
        onSelect={showCreate ? (s) => setSelectedSupplier(s) : undefined}
      />
    </div>
  );
};