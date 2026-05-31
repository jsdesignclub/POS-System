import React, { useRef, useState, useEffect } from 'react';
import { X, Printer, Download, Thermometer } from 'lucide-react';
import type { ReceiptData } from '../utils/escpos';
import { generateEscPosBuffer, generateReceiptText } from '../utils/escpos';

interface ReceiptViewProps {
  data: ReceiptData;
  onClose: () => void;
}

const getApi = () => (window as any).api;

export const ReceiptView: React.FC<ReceiptViewProps> = ({ data, onClose }) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [showDownload, setShowDownload] = useState(false);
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

  const handleBrowserPrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Receipt - ${data.invoiceNumber}</title>
          <style>
            body { font-family: 'Courier New', monospace; font-size: 12px; width: 80mm; margin: 0 auto; padding: 10px; }
            .center { text-align: center; }
            .line { border-top: 1px dashed #000; margin: 6px 0; }
            .row { display: flex; justify-content: space-between; }
            table { width: 100%; border-collapse: collapse; }
            td { padding: 2px 0; }
            .total { font-weight: bold; }
          </style>
        </head>
        <body>
          <pre style="font-family: 'Courier New', monospace; white-space: pre-wrap;">${generateReceiptText(data)}</pre>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
  };

  const handleDownloadEscPos = () => {
    const buffer = generateEscPosBuffer(data);
    const blob = new Blob([new Uint8Array(buffer)], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt_${data.invoiceNumber}.bin`;
    a.click();
    URL.revokeObjectURL(url);
    setShowDownload(true);
    setTimeout(() => setShowDownload(false), 2000);
  };

  const handleThermalPrint = async () => {
    if (!selectedPrinter) return;
    setThermalStatus('printing');
    try {
      const api = getApi();
      const buffer = Array.from(generateEscPosBuffer(data));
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

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1100, backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'rgba(30,29,46,0.95)', border: '1px solid rgba(20,184,166,0.3)',
          borderRadius: '14px', padding: '2rem', width: '90%', maxWidth: '520px',
          maxHeight: '90vh', overflowY: 'auto',
          boxShadow: '0 25px 60px rgba(0,0,0,0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-accent)' }} />
            <h2 style={{ color: 'var(--color-text-heading)', margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>
              Sale Complete
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '6px', color: 'var(--color-text-heading)', cursor: 'pointer', padding: '0.5rem', display: 'flex' }}>
            <X size={20} />
          </button>
        </div>

        {/* Success banner */}
        <div style={{ textAlign: 'center', padding: '1rem', marginBottom: '1.5rem', background: 'rgba(20,184,166,0.1)', border: '1px solid rgba(20,184,166,0.2)', borderRadius: '8px' }}>
          <p style={{ color: 'var(--color-accent)', fontSize: '1rem', fontWeight: 700, margin: 0 }}>
            ✓ Invoice #{data.invoiceNumber}
          </p>
        </div>

        {/* Receipt Preview */}
        <div
          ref={printRef}
          style={{
            background: '#fff', color: '#000', borderRadius: '8px', padding: '1.25rem',
            marginBottom: '1.5rem', fontFamily: "'Courier New', monospace", fontSize: '0.78rem', lineHeight: 1.5,
          }}
        >
          <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.9rem' }}>
            DEWMIROS BOOK SHOP
          </div>
          <div style={{ textAlign: 'center', fontSize: '0.72rem', marginBottom: '0.5rem' }}>
            Stationery & Ice Cream Bar
          </div>
          <div style={{ borderTop: '1px dashed #999', margin: '0.5rem 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>#{data.invoiceNumber}</span>
            <span>{data.date}</span>
          </div>
          <div style={{ marginBottom: '0.5rem' }}>{data.time} | Cashier: {data.cashier || 'Cashier 1'}</div>

          <div style={{ borderTop: '1px dashed #999', margin: '0.5rem 0' }} />

          {data.items.map((item, i) => (
            <div key={i}>
              <div>{item.name.length > 24 ? item.name.slice(0, 22) + '..' : item.name}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>  {item.quantity} x Rs {item.unitPrice.toFixed(2)}</span>
                <span>Rs {item.total.toFixed(2)}</span>
              </div>
            </div>
          ))}

          <div style={{ borderTop: '1px dashed #999', margin: '0.5rem 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Subtotal:</span><span>Rs {data.subtotal.toFixed(2)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Tax ({data.taxRate}%):</span><span>Rs {data.tax.toFixed(2)}</span>
          </div>
          {data.discountAmount ? (
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#f87171' }}>
              <span>Discount ({data.discountPercent}%):</span><span>-Rs {data.discountAmount.toFixed(2)}</span>
            </div>
          ) : null}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
            <span>Total:</span><span>Rs {data.total.toFixed(2)}</span>
          </div>

          <div style={{ borderTop: '1px dashed #999', margin: '0.5rem 0' }} />

          <div>Payment: {data.paymentType.toUpperCase()}</div>
          {data.cashAmount !== undefined && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Cash:</span><span>Rs {data.cashAmount.toFixed(2)}</span>
            </div>
          )}
          {data.cardAmount !== undefined && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Card:</span><span>Rs {data.cardAmount.toFixed(2)}</span>
            </div>
          )}
          {data.changeAmount !== undefined && data.changeAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Change:</span><span>Rs {data.changeAmount.toFixed(2)}</span>
            </div>
          )}

          <div style={{ borderTop: '1px dashed #999', margin: '0.5rem 0' }} />
          <div style={{ textAlign: 'center', fontSize: '0.78rem' }}>Thank you! Visit Again!</div>
        </div>

        {/* Printer selector */}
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
              disabled={thermalStatus === 'printing'}
              style={{
                padding: '0.45rem 0.75rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600,
                background: thermalStatus === 'error' ? 'rgba(239,68,68,0.2)' : 'rgba(20,184,166,0.2)',
                border: `1px solid ${thermalStatus === 'error' ? 'rgba(239,68,68,0.4)' : 'rgba(20,184,166,0.4)'}`,
                color: thermalStatus === 'error' ? '#f87171' : thermalStatus === 'done' ? '#14b8a6' : '#14b8a6',
                fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.35rem',
              }}
            >
              <Thermometer size={14} />
              {thermalStatus === 'printing' ? 'Printing...' : thermalStatus === 'done' ? 'Printed!' : thermalStatus === 'error' ? 'Failed' : 'Print'}
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={handleBrowserPrint} style={btnStyle}>
            <Printer size={16} /> Browser Print
          </button>
          <button onClick={handleDownloadEscPos} style={{ ...btnStyle, background: 'rgba(167,139,250,0.15)', border: '1px solid rgba(167,139,250,0.3)', color: '#c4b5fd' }}>
            <Download size={16} /> {showDownload ? 'Downloaded!' : 'ESC/POS Bin'}
          </button>
          <button onClick={onClose} style={{ ...btnStyle, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: '#aaa' }}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

const btnStyle: React.CSSProperties = {
  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
  padding: '0.65rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 600,
  background: 'rgba(20,184,166,0.2)', border: '1px solid rgba(20,184,166,0.4)',
  color: 'var(--color-accent)', fontSize: '0.82rem', transition: 'all 0.2s',
};
