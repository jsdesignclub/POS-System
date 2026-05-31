import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Edit, Trash2, X, Save, Shield } from 'lucide-react';

const api = (window as any).api;

const ALL_PERMISSIONS = ['pos','pos:return','inventory','grn','services','invoices','reports','expenses','sessions','users','settings'];

const PERM_LABELS: Record<string, string> = {
  pos: 'Point of Sale',
  'pos:return': 'Returns',
  inventory: 'Inventory',
  grn: 'Goods Receipt',
  services: 'Services',
  invoices: 'Invoices',
  reports: 'Reports',
  expenses: 'Expenses',
  sessions: 'Cash Sessions',
  users: 'User Management',
  settings: 'Settings',
};

interface UserData {
  user_id: number;
  username: string;
  role: string;
  permissions: string[];
}

export const UsersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  const [form, setForm] = useState({ username: '', password: '', role: 'cashier', permissions: [...ALL_PERMISSIONS] as string[] });

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await api.getAllUsers();
      return res as UserData[];
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => api.createUser(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['users'] }); setShowModal(false); },
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => api.updateUser(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['users'] }); setShowModal(false); },
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: number) => api.deleteUser(userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  const openCreate = () => {
    setEditingUser(null);
    setForm({ username: '', password: '', role: 'cashier', permissions: ['pos', 'invoices'] });
    setShowModal(true);
  };

  const openEdit = (u: UserData) => {
    setEditingUser(u);
    setForm({ username: u.username, password: '', role: u.role, permissions: u.permissions || [] });
    setShowModal(true);
  };

  const togglePerm = (p: string) => {
    setForm(f => ({
      ...f,
      permissions: f.permissions.includes(p) ? f.permissions.filter(x => x !== p) : [...f.permissions, p],
    }));
  };

  const handleSave = async () => {
    if (editingUser) {
      updateMutation.mutate({ user_id: editingUser.user_id, role: form.role, permissions: form.permissions, newPassword: form.password || undefined });
    } else {
      createMutation.mutate({ username: form.username, password: form.password, role: form.role, permissions: form.permissions });
    }
  };

  return (
    <div style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <Users size={24} color="var(--accent, #a78bfa)" />
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-heading)', margin: 0 }}>Users</h1>
        <div style={{ flex: 1 }} />
        <button onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.9rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.35)', color: '#14b8a6', fontSize: '0.82rem', fontWeight: 600 }}>
          <Plus size={15} /> New User
        </button>
      </div>

      {isLoading ? (
        <p style={{ color: '#aaa' }}>Loading users...</p>
      ) : users.length === 0 ? (
        <p style={{ color: 'var(--color-text-muted)' }}>No users found.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <th style={{ padding: '0.6rem 0.5rem', color: 'var(--color-text-muted)', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left' }}>Username</th>
                <th style={{ padding: '0.6rem 0.5rem', color: 'var(--color-text-muted)', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Role</th>
                <th style={{ padding: '0.6rem 0.5rem', color: 'var(--color-text-muted)', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Permissions</th>
                <th style={{ padding: '0.6rem 0.5rem', color: 'var(--color-text-muted)', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.user_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <td style={{ padding: '0.5rem', color: 'var(--color-text-heading)', fontWeight: 500 }}>{u.username}</td>
                  <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                    <span style={{ padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, background: (u.permissions||[]).length === ALL_PERMISSIONS.length ? 'rgba(239,68,68,0.15)' : u.role === 'manager' ? 'rgba(245,158,11,0.15)' : 'rgba(100,116,139,0.15)', color: (u.permissions||[]).length === ALL_PERMISSIONS.length ? '#ef4444' : u.role === 'manager' ? '#f59e0b' : 'var(--color-text-muted)' }}>
                      {(u.permissions||[]).length === ALL_PERMISSIONS.length ? 'Admin' : u.role}
                    </span>
                  </td>
                  <td style={{ padding: '0.5rem', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>
                    {(u.permissions || []).length} / {ALL_PERMISSIONS.length}
                  </td>
                  <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                    <button onClick={() => openEdit(u)} style={{ padding: '0.25rem 0.4rem', borderRadius: '4px', cursor: 'pointer', background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', color: '#a78bfa', marginRight: '0.25rem' }}><Edit size={14} /></button>
                    <button onClick={() => { if (confirm('Delete user ' + u.username + '?')) deleteMutation.mutate(u.user_id); }} style={{ padding: '0.25rem 0.4rem', borderRadius: '4px', cursor: 'pointer', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.2)', color: '#f87171' }}><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: '#1e293b', borderRadius: '12px', padding: '1.5rem', width: '480px', maxHeight: '80vh', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h2 style={{ color: 'var(--color-text-heading)', fontSize: '1.1rem', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Shield size={18} /> {editingUser ? 'Edit User' : 'New User'}
              </h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '0.25rem' }}><X size={18} /></button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', display: 'block', marginBottom: '0.25rem' }}>Username</label>
                <input value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} disabled={!!editingUser} style={{ width: '100%', padding: '0.5rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', display: 'block', marginBottom: '0.25rem' }}>Password {editingUser && '(leave blank to keep current)'}</label>
                <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} style={{ width: '100%', padding: '0.5rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', display: 'block', marginBottom: '0.25rem' }}>Role</label>
                <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} style={{ width: '100%', padding: '0.5rem 0.6rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(167,139,250,0.3)', borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.82rem', outline: 'none' }}>
                  <option value="cashier" style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>Cashier</option>
                  <option value="manager" style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>Manager</option>
                </select>
              </div>
              <div>
                <label style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', display: 'block', marginBottom: '0.25rem' }}>Permissions</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {ALL_PERMISSIONS.map(p => (
                    <button key={p} onClick={() => togglePerm(p)} style={{ padding: '0.25rem 0.5rem', borderRadius: '5px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 500, background: form.permissions.includes(p) ? 'rgba(20,184,166,0.15)' : 'rgba(255,255,255,0.04)', border: `1px solid ${form.permissions.includes(p) ? 'rgba(20,184,166,0.4)' : 'rgba(255,255,255,0.1)'}`, color: form.permissions.includes(p) ? '#14b8a6' : '#64748b', transition: 'all 0.15s' }}>
                      {PERM_LABELS[p] || p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
              <button onClick={() => setShowModal(false)} style={{ padding: '0.4rem 0.9rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--color-text-muted)', fontSize: '0.82rem' }}>Cancel</button>
              <button onClick={handleSave} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.9rem', borderRadius: '7px', cursor: 'pointer', background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.35)', color: '#14b8a6', fontSize: '0.82rem', fontWeight: 600 }}>
                <Save size={15} /> {editingUser ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
