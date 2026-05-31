import React, { useState, useEffect } from 'react';
import { X, Plus, Edit, Trash2, Building2 } from 'lucide-react';

const api = (window as any).api;

interface Supplier {
  supplier_id: number;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
}

interface SuppliersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect?: (supplier: Supplier) => void;
}

export const SuppliersModal: React.FC<SuppliersModalProps> = ({ isOpen, onClose, onSelect }) => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editSupplier, setEditSupplier] = useState<Partial<Supplier>>({});

  useEffect(() => {
    if (!isOpen) return;
    loadSuppliers();
  }, [isOpen]);

  const loadSuppliers = async () => {
    setLoading(true);
    const rows = await api.getSuppliers();
    setSuppliers(rows);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const data = {
      name: fd.get('name') as string,
      contact_person: fd.get('contact_person') as string,
      phone: fd.get('phone') as string,
      email: fd.get('email') as string,
      address: fd.get('address') as string,
    };

    if (editSupplier.supplier_id) {
      await api.updateSupplier({ ...data, supplier_id: editSupplier.supplier_id });
    } else {
      await api.addSupplier(data);
    }
    setShowForm(false);
    setEditSupplier({});
    loadSuppliers();
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete supplier "${name}"?`)) return;
    await api.deleteSupplier(id);
    loadSuppliers();
  };

  if (!isOpen) return null;

  const inputS: React.CSSProperties = {
    width: '100%', padding: '0.5rem 0.75rem', boxSizing: 'border-box',
    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
    borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.875rem', outline: 'none',
    marginBottom: '0.75rem',
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1200, backdropFilter: 'blur(4px)',
    }} onClick={onClose}>
      <div style={{
        background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
        borderRadius: '14px', padding: '1.5rem', width: '600px', maxWidth: '95vw',
        maxHeight: '85vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
      }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Building2 size={22} color="#a78bfa" />
            <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
              Suppliers
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.4rem', display: 'flex' }}>
            <X size={18} />
          </button>
        </div>

        <button onClick={() => { setEditSupplier({}); setShowForm(true); }} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 1rem',
          marginBottom: '0.75rem', background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.4)',
          borderRadius: '8px', color: '#c4b5fd', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 500,
        }}>
          <Plus size={14} /> Add Supplier
        </button>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {loading ? (
            <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '2rem' }}>Loading...</p>
          ) : suppliers.length === 0 ? (
            <p style={{ color: '#64748b', textAlign: 'center', padding: '2rem', fontStyle: 'italic' }}>No suppliers yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {suppliers.map((s) => (
                <div key={s.supplier_id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '0.65rem 0.75rem', background: 'rgba(255,255,255,0.04)',
                  borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)',
                  cursor: onSelect ? 'pointer' : 'default',
                }} onClick={() => { if (onSelect) { onSelect(s); onClose(); } }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '0.88rem', fontWeight: 600 }}>{s.name}</p>
                    <p style={{ color: 'var(--color-text-muted)', margin: '0.15rem 0 0', fontSize: '0.75rem' }}>
                      {[s.contact_person, s.phone, s.email].filter(Boolean).join(' · ') || 'No contact info'}
                    </p>
                  </div>
                  {!onSelect && (
                    <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0, marginLeft: '0.5rem' }}>
                      <button onClick={(e) => { e.stopPropagation(); setEditSupplier(s); setShowForm(true); }}
                        style={{ background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#c4b5fd' }}>
                        <Edit size={13} />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(s.supplier_id, s.name); }}
                        style={{ background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', color: '#f87171' }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                  {onSelect && (
                    <span style={{ color: '#14b8a6', fontSize: '0.75rem', fontWeight: 600, flexShrink: 0 }}>Select →</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {showForm && (
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1300,
          }} onClick={() => setShowForm(false)}>
            <div style={{
              background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
              borderRadius: '14px', padding: '1.5rem', width: '420px', maxWidth: '95vw',
            }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ color: 'var(--color-text-heading)', marginBottom: '1rem', fontSize: '1rem', fontWeight: 700 }}>
                {editSupplier.supplier_id ? 'Edit Supplier' : 'Add Supplier'}
              </h3>
              <form onSubmit={handleSubmit}>
                <input name="name" defaultValue={editSupplier.name ?? ''} placeholder="Supplier name *" required style={inputS} />
                <input name="contact_person" defaultValue={editSupplier.contact_person ?? ''} placeholder="Contact person" style={inputS} />
                <input name="phone" defaultValue={editSupplier.phone ?? ''} placeholder="Phone" style={inputS} />
                <input name="email" defaultValue={editSupplier.email ?? ''} placeholder="Email" style={inputS} />
                <textarea name="address" defaultValue={editSupplier.address ?? ''} placeholder="Address" rows={2} style={{ ...inputS, resize: 'vertical' }} />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button type="button" onClick={() => { setShowForm(false); setEditSupplier({}); }}
                    style={{ padding: '0.45rem 1.25rem', borderRadius: '8px', cursor: 'pointer', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa' }}>
                    Cancel
                  </button>
                  <button type="submit"
                    style={{ padding: '0.45rem 1.5rem', borderRadius: '8px', cursor: 'pointer', background: 'rgba(167,139,250,0.25)', border: '1px solid rgba(167,139,250,0.5)', color: '#c4b5fd', fontWeight: 600 }}>
                    Save
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};