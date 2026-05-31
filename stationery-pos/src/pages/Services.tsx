import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Trash2, Wrench, ToggleLeft, ToggleRight } from 'lucide-react';
import { useSearch } from '../context/SearchContext';
import { useAuth } from '../context/AuthContext';

const api = (window as any).api;

interface ShopService {
  service_id: number;
  service_name: string;
  base_price: number;
  is_variable_price: boolean;
}

type ServiceDraft = Omit<ShopService, 'service_id'>;

export const Services: React.FC = () => {
  const queryClient = useQueryClient();
  const { query } = useSearch();
  const { hasPermission } = useAuth();

  const { data: services = [], isLoading } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const rows = await api.getServices();
      return rows as ShopService[];
    },
  });

  const addMutation = useMutation({
    mutationFn: (s: ServiceDraft) => api.addService(s),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['services'] }),
  });

  const updateMutation = useMutation({
    mutationFn: (s: ShopService) => api.updateService(s),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['services'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteService(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['services'] }),
  });

  const filteredServices = useMemo(
    () => services.filter(
      (s) => !query || s.service_name.toLowerCase().includes(query.toLowerCase())
    ),
    [services, query]
  );

  const [showForm, setShowForm] = useState(false);
  const [editService, setEditService] = useState<Partial<ShopService>>({});

  const openForm = (svc?: ShopService) => { setEditService(svc ?? {}); setShowForm(true); };
  const closeForm = () => { setEditService({}); setShowForm(false); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const draft: ServiceDraft = {
      service_name: fd.get('service_name') as string,
      base_price: Number(fd.get('base_price')),
      is_variable_price: fd.get('is_variable_price') === 'true',
    };
    if (editService.service_id) {
      updateMutation.mutate({ ...draft, service_id: editService.service_id });
    } else {
      addMutation.mutate(draft);
    }
    closeForm();
  };

  const thStyle: React.CSSProperties = {
    padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 600,
    color: '#c4b5fd', fontSize: '0.8rem', textTransform: 'uppercase',
    letterSpacing: '0.5px', borderBottom: '1px solid rgba(255,255,255,0.08)',
    background: 'rgba(167,139,250,0.06)',
  };
  const tdStyle: React.CSSProperties = {
    padding: '0.7rem 1rem', color: 'var(--color-text-heading)', fontSize: '0.85rem',
    borderBottom: '1px solid rgba(255,255,255,0.04)',
  };
  const actionBtnBase: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '4px',
    padding: '4px 10px', borderRadius: '6px', cursor: 'pointer',
    fontSize: '0.78rem', fontWeight: 600, border: 'none', fontFamily: 'inherit',
    transition: 'all 0.15s',
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <Wrench size={24} color="var(--accent, #a78bfa)" />
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>
          Shop Services
        </h1>
      </div>

      {hasPermission('services') && (
        <button onClick={() => openForm()} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.5rem 1.25rem', marginBottom: '1.25rem',
          background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.4)',
          borderRadius: '8px', color: 'var(--color-text-heading)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500,
        }}>
          <Plus size={16} /> Add Service
        </button>
      )}

      {isLoading ? (
        <p style={{ color: '#aaa' }}>Loading services…</p>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr>
                <th style={thStyle}>Name</th>
                <th style={{ ...thStyle, width: '20%', textAlign: 'right' }}>Price (Rs)</th>
                <th style={{ ...thStyle, width: '18%', textAlign: 'center' }}>Type</th>
                <th style={{ ...thStyle, width: '18%', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: '#666' }}>
                    {query ? 'No services match your search.' : 'No services yet. Click <strong>Add Service</strong> to get started.'}
                  </td>
                </tr>
              ) : (
                filteredServices.map((svc) => (
                  <tr key={svc.service_id}
                    style={{ transition: 'background 0.15s' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td style={tdStyle}>{svc.service_name}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: '#a78bfa' }}>
                      Rs {Number(svc.base_price).toFixed(2)}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <span style={{
                        padding: '2px 10px', borderRadius: '10px', fontSize: '0.72rem', fontWeight: 600,
                        background: svc.is_variable_price ? 'rgba(251,191,36,0.15)' : 'rgba(74,222,128,0.12)',
                        color: svc.is_variable_price ? '#fbbf24' : 'var(--color-success)',
                        border: `1px solid ${svc.is_variable_price ? 'rgba(251,191,36,0.35)' : 'rgba(74,222,128,0.3)'}`,
                      }}>
                        {svc.is_variable_price ? 'Variable' : 'Fixed'}
                      </span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                        {hasPermission('services') && (
                          <button onClick={() => openForm(svc)} style={{ ...actionBtnBase, background: 'rgba(167,139,250,0.15)', color: '#c4b5fd' }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(167,139,250,0.25)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'rgba(167,139,250,0.15)'}
                          >
                            <Edit size={13} /> Edit
                          </button>
                        )}
                        {hasPermission('services') && (
                          <button onClick={() => { if (confirm(`Delete "${svc.service_name}"?`)) deleteMutation.mutate(svc.service_id); }}
                            style={{ ...actionBtnBase, background: 'rgba(248,113,113,0.12)', color: '#f87171' }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(248,113,113,0.2)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'rgba(248,113,113,0.12)'}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Modal ── */}
      {showForm && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, backdropFilter: 'blur(4px)',
        }}>
          <div style={{
            background: '#1e1b2e', border: '1px solid rgba(167,139,250,0.3)',
            borderRadius: '14px', padding: '2rem', width: '420px', maxWidth: '95vw',
            boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
          }}>
            <h2 style={{ color: 'var(--color-text-heading)', marginBottom: '1.25rem', fontSize: '1.15rem', fontWeight: 700 }}>
              {editService.service_id ? '✏️ Edit Service' : '➕ Add New Service'}
            </h2>

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '0.85rem' }}>
                <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 500 }}>Service Name</label>
                <input name="service_name" defaultValue={editService.service_name ?? ''} required style={{
                  width: '100%', padding: '0.5rem 0.75rem', boxSizing: 'border-box',
                  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
                  borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.875rem', outline: 'none',
                }} placeholder="e.g. A4 Lamination" />
              </div>

              <div style={{ marginBottom: '0.85rem' }}>
                <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 500 }}>Base Price (Rs)</label>
                <input name="base_price" type="number" step="0.01" min="0" defaultValue={editService.base_price ?? ''} required style={{
                  width: '100%', padding: '0.5rem 0.75rem', boxSizing: 'border-box',
                  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)',
                  borderRadius: '7px', color: 'var(--color-text-heading)', fontSize: '0.875rem', outline: 'none',
                }} />
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', color: '#c4b5fd', marginBottom: '4px', fontSize: '0.8rem', fontWeight: 500 }}>Pricing Type</label>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  {[
                    { value: 'false', label: 'Fixed Price', icon: <ToggleLeft size={14} /> },
                    { value: 'true',  label: 'Variable Price', icon: <ToggleRight size={14} /> },
                  ].map(opt => {
                    const isSelected = String(editService.is_variable_price ?? false) === opt.value;
                    return (
                      <label key={opt.value} style={{
                        display: 'flex', alignItems: 'center', gap: '6px',
                        padding: '0.45rem 1rem', borderRadius: '8px', cursor: 'pointer',
                        background: isSelected ? 'rgba(167,139,250,0.2)' : 'rgba(255,255,255,0.05)',
                        border: `1px solid ${isSelected ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,0.1)'}`,
                        color: isSelected ? '#c4b5fd' : '#888', fontSize: '0.82rem', transition: 'all 0.2s',
                      }}>
                        <input type="radio" name="is_variable_price" value={opt.value}
                          defaultChecked={String(editService.is_variable_price ?? false) === opt.value}
                          style={{ display: 'none' }} />
                        {opt.icon} {opt.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={closeForm} style={{
                  padding: '0.5rem 1.25rem', borderRadius: '8px', cursor: 'pointer',
                  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa',
                }}>Cancel</button>
                <button type="submit" style={{
                  padding: '0.5rem 1.5rem', borderRadius: '8px', cursor: 'pointer',
                  background: 'rgba(167,139,250,0.25)', border: '1px solid rgba(167,139,250,0.5)',
                  color: 'var(--color-text-heading)', fontWeight: 600,
                }}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
