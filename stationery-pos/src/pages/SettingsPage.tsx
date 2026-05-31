import React, { useState, useEffect } from 'react';
import { Printer, Thermometer, Check, X, RotateCw, Percent } from 'lucide-react';
import { getTaxRate, setTaxRate } from '../utils/tax';

const getApi = () => (window as any).api;

export const SettingsPage: React.FC = () => {
  const [printers, setPrinters] = useState<string[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState(() => localStorage.getItem('thermal_printer') || '');
  const [testStatus, setTestStatus] = useState<'idle' | 'printing' | 'done' | 'error'>('idle');
  const [drawerStatus, setDrawerStatus] = useState<'idle' | 'opening' | 'done' | 'error'>('idle');
  const [taxRate, setTaxRateState] = useState(() => getTaxRate());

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
    localStorage.setItem('thermal_printer', selectedPrinter);
  }, [selectedPrinter]);

  const handleTestPrint = async () => {
    if (!selectedPrinter) return;
    setTestStatus('printing');
    try {
      const api = getApi();
      const result = await api.printTestPage(selectedPrinter);
      if (result.success) {
        setTestStatus('done');
        setTimeout(() => setTestStatus('idle'), 2000);
      } else {
        setTestStatus('error');
        setTimeout(() => setTestStatus('idle'), 3000);
      }
    } catch {
      setTestStatus('error');
      setTimeout(() => setTestStatus('idle'), 3000);
    }
  };

  const handleRefreshPrinters = async () => {
    const api = getApi();
    if (api?.listPrinters) {
      const list = await api.listPrinters();
      const names = (Array.isArray(list) ? list : []).map((p: any) => p.name);
      setPrinters(names);
    }
  };

  return (
    <div style={{ padding: '1.5rem', maxWidth: '700px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-accent)' }} />
        <h1 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Settings</h1>
      </div>

      {/* Thermal Printer Section */}
      <div style={{
        background: 'rgba(30,29,46,0.95)', border: '1px solid rgba(20,184,166,0.3)',
        borderRadius: '14px', padding: '1.5rem', marginBottom: '1.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <Thermometer size={20} color="var(--color-accent)" />
          <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
            Thermal Printer
          </h2>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.82rem', marginBottom: '0.4rem' }}>
            Default Printer
          </label>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <select
              value={selectedPrinter}
              onChange={(e) => setSelectedPrinter(e.target.value)}
              style={{
                flex: 1, padding: '0.55rem 0.75rem', borderRadius: '8px',
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none',
              }}
            >
              <option value="" style={{ background: '#1e1b2e', color: 'var(--color-text-muted)' }}>
                -- Select a printer --
              </option>
              {printers.map((name) => (
                <option key={name} value={name} style={{ background: '#1e1b2e', color: 'var(--color-text-heading)' }}>
                  {name}
                </option>
              ))}
            </select>
            <button
              onClick={handleRefreshPrinters}
              style={{
                padding: '0.55rem 0.75rem', borderRadius: '8px', cursor: 'pointer',
                background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)',
                color: '#c4b5fd', display: 'flex', alignItems: 'center', gap: '0.35rem',
                fontSize: '0.82rem', fontWeight: 600,
              }}
            >
              <RotateCw size={14} /> Refresh
            </button>
          </div>
          {printers.length === 0 && (
            <p style={{ color: '#f87171', fontSize: '0.78rem', marginTop: '0.4rem' }}>
              No printers detected. Make sure a printer is installed in Windows.
            </p>
          )}
        </div>

        <button
          onClick={handleTestPrint}
          disabled={!selectedPrinter || testStatus === 'printing'}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.6rem 1.25rem', borderRadius: '8px', cursor: !selectedPrinter ? 'not-allowed' : 'pointer',
            fontWeight: 600, fontSize: '0.85rem',
            background: testStatus === 'error' ? 'rgba(239,68,68,0.15)' : 'rgba(20,184,166,0.15)',
            border: `1px solid ${testStatus === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(20,184,166,0.3)'}`,
            color: testStatus === 'error' ? '#f87171' : testStatus === 'done' ? '#14b8a6' : '#14b8a6',
          }}
        >
          {testStatus === 'printing' ? (
            <><RotateCw size={16} style={{ animation: 'spin 0.8s linear infinite' }} /> Printing...</>
          ) : testStatus === 'done' ? (
            <><Check size={16} /> Test Sent!</>
          ) : testStatus === 'error' ? (
            <><X size={16} /> Print Failed</>
          ) : (
            <><Printer size={16} /> Print Test Page</>
          )}
        </button>

        <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={async () => {
              if (!selectedPrinter) return;
              setDrawerStatus('opening');
              try {
                const api = getApi();
                const result = await api.openCashDrawer(selectedPrinter);
                setDrawerStatus(result.success ? 'done' : 'error');
              } catch { setDrawerStatus('error'); }
              setTimeout(() => setDrawerStatus('idle'), 2000);
            }}
            disabled={!selectedPrinter || drawerStatus === 'opening'}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.6rem 1.25rem', borderRadius: '8px', cursor: !selectedPrinter ? 'not-allowed' : 'pointer',
              fontWeight: 600, fontSize: '0.85rem',
              background: drawerStatus === 'error' ? 'rgba(239,68,68,0.15)' : 'rgba(251,191,36,0.12)',
              border: `1px solid ${drawerStatus === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(251,191,36,0.3)'}`,
              color: drawerStatus === 'error' ? '#f87171' : drawerStatus === 'done' ? '#14b8a6' : '#fbbf24',
            }}
          >
            {drawerStatus === 'opening' ? (
              <><RotateCw size={16} style={{ animation: 'spin 0.8s linear infinite' }} /> Opening...</>
            ) : drawerStatus === 'done' ? (
              <><Check size={16} /> Opened!</>
            ) : drawerStatus === 'error' ? (
              <><X size={16} /> Failed</>
            ) : (
              <><Printer size={16} /> Open Cash Drawer</>
            )}
          </button>
        </div>

        <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px' }}>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', margin: 0, lineHeight: 1.5 }}>
            <strong style={{ color: '#c4b5fd' }}>Note:</strong> The thermal printer must be installed as a Windows printer.
            It will appear in the list above. ESC/POS thermal printers typically install as "POS-58", "EPSON TM-T20", or similar.
          </p>
        </div>
      </div>

      {/* Tax Settings Section */}
      <div style={{
        background: 'rgba(30,29,46,0.95)', border: '1px solid rgba(20,184,166,0.3)',
        borderRadius: '14px', padding: '1.5rem', marginBottom: '1.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <Percent size={20} color="var(--color-accent)" />
          <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
            Tax Rate
          </h2>
        </div>

        <div>
          <label style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: '0.82rem', marginBottom: '0.4rem' }}>
            Tax Percentage
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={taxRate}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (!isNaN(val)) {
                  setTaxRateState(val);
                  setTaxRate(val);
                }
              }}
              style={{
                width: '120px', padding: '0.55rem 0.75rem', borderRadius: '8px',
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                color: 'var(--color-text-heading)', fontSize: '0.85rem', outline: 'none',
              }}
            />
            <span style={{ color: 'var(--color-text-heading)', fontWeight: 600, fontSize: '0.9rem' }}>%</span>
          </div>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem', marginTop: '0.5rem', marginBottom: 0 }}>
            Applied to all POS transactions. Current rate: {getTaxRate()}%
          </p>
        </div>
      </div>

      {/* App Info */}
      <div style={{
        background: 'rgba(30,29,46,0.95)', border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '14px', padding: '1.5rem',
      }}>
        <h2 style={{ color: 'var(--color-text-heading)', margin: '0 0 0.75rem', fontSize: '1.05rem', fontWeight: 600 }}>
          About
        </h2>
        <div style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem', lineHeight: 1.7 }}>
          <p style={{ margin: 0 }}>Dewmiros Book Shop POS v1.1</p>
          <p style={{ margin: 0 }}>Stationery & Ice Cream Bar</p>
        </div>
      </div>
    </div>
  );
};
