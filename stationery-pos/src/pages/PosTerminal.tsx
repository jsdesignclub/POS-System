import React, { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import type { CartItem } from '../context/CartContext';
import { CartProvider, useCart } from '../context/CartContext';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutModal } from '../components/CheckoutModal';
import { VariablePriceModal } from '../components/VariablePriceModal';
import { BatchPriceSelectModal } from '../components/BatchPriceSelectModal';
import { ReceiptView } from '../components/ReceiptView';
import { getTaxRate } from '../utils/tax';
import type { ReceiptData } from '../utils/escpos';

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

interface Service {
  service_id: number;
  service_name: string;
  base_price: number;
  is_variable_price: boolean;
}

const makeCartItemId = (type: string, id: number, batchId?: number) =>
  batchId ? `${type}_${id}_batch_${batchId}` : `${type}_${id}`;

// ─── Inner Component (uses context) ─────────────────────────────────────────
const PosTerminalContent: React.FC = () => {
  const { items, addItem, clearCart, subtotal, tax, discountPercent, discountAmount, total } = useCart();
  const { session } = useSession();
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const barcodeRef = useRef<HTMLInputElement>(null);

  // Data fetching
  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const rows = await api.getProducts();
      return rows as Product[];
    },
  });

  // Fetch batch price info to enrich product display
  const { data: allBatchPrices = [] } = useQuery({
    queryKey: ['all-batch-prices'],
    queryFn: async () => {
      // Return flat array of {product_id, selling_price, batch_id} for active batches
      const rows = await api.getAllBatchPrices();
      return rows as Array<{ product_id: number; selling_price: number; batch_id: number; current_qty: number }>;
    },
  });

  const { data: services = [] } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const rows = await api.getServices();
      return rows as Service[];
    },
  });

  // Build a lookup: product_id -> cheapest active batch selling_price (or null)
  const batchPriceMap = new Map<number, number>();
  for (const bp of allBatchPrices) {
    const existing = batchPriceMap.get(bp.product_id);
    if (!existing || bp.selling_price < existing) {
      batchPriceMap.set(bp.product_id, bp.selling_price);
    }
  }

  // Local state
  const [tab, setTab] = useState<'stationery' | 'service'>('stationery');
  const [barcode, setBarcode] = useState('');
  const [showCheckout, setShowCheckout] = useState(false);
  const [showVariablePriceModal, setShowVariablePriceModal] = useState(false);
  const [selectedVariableService, setSelectedVariableService] = useState<Service | null>(null);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Batch price selection state
  const [showBatchPriceModal, setShowBatchPriceModal] = useState(false);
  const [pendingBatchProduct, setPendingBatchProduct] = useState<Product | null>(null);
  const [pendingBatches, setPendingBatches] = useState<any[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Search/filter
  const filteredProducts = products.filter(
    (p) =>
      p.barcode.toLowerCase().includes(barcode.toLowerCase()) ||
      p.name.toLowerCase().includes(barcode.toLowerCase())
  );
  const filteredServices = services.filter(
    (s) => s.service_name.toLowerCase().includes(barcode.toLowerCase())
  );

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = barcode.trim();
    if (!raw) return;

    const clearIfUnchanged = () =>
      setBarcode((prev) => (prev.trim() === raw ? '' : prev));

    if (tab === 'stationery') {
      const product = products.find(
        (p) =>
          p.barcode.toLowerCase() === raw.toLowerCase() ||
          p.name.toLowerCase().includes(raw.toLowerCase())
      );
      if (product) {
        await handleAddProduct(product);
        clearIfUnchanged();
        barcodeRef.current?.focus();
        return;
      }
    } else {
      const service = services.find(
        (s) => s.service_name.toLowerCase().includes(raw.toLowerCase())
      );
      if (service) {
        handleAddService(service);
        clearIfUnchanged();
        barcodeRef.current?.focus();
        return;
      }
    }
    showToast(tab === 'stationery' ? 'Product not found!' : 'Service not found!');
    barcodeRef.current?.focus();
  };

  const handleAddProduct = async (product: Product) => {
    if (product.stock_qty <= 0) {
      const result = await api.breakdownPack(product.product_id);
      if (result.success) {
        queryClient.invalidateQueries({ queryKey: ['products'] });
      } else {
        showToast(result.error || 'Cannot add — out of stock');
        return;
      }
    }

    // Fetch batches to determine correct price
    try {
      const fullBatches = await api.getProductBatches(product.product_id);
      const activeBatches = fullBatches.filter((b: any) => b.current_qty > 0);

      if (activeBatches.length === 1) {
        // Exact one batch — use its selling_price and batch_id directly
        const batch = activeBatches[0];
        const cartItem: CartItem = {
          id: makeCartItemId('product', product.product_id, batch.batch_id),
          type: 'product',
          productId: product.product_id,
          batchId: batch.batch_id,
          name: product.name,
          quantity: 1,
          unitPrice: batch.selling_price,
          total: batch.selling_price,
        };
        addItem(cartItem);
        return;
      }

      if (activeBatches.length > 1) {
        // Multiple price batches exist — show selection modal
        setPendingBatchProduct(product);
        setPendingBatches(activeBatches);
        setShowBatchPriceModal(true);
        return;
      }
    } catch (err) {
      console.error('Batch check error:', err);
    }

    // No batches exist — fall back to product retail_price
    const cartItem: CartItem = {
      id: makeCartItemId('product', product.product_id),
      type: 'product',
      productId: product.product_id,
      name: product.name,
      quantity: 1,
      unitPrice: product.retail_price,
      total: product.retail_price,
    };
    addItem(cartItem);
  };

  const handleBatchPriceSelect = (batchId: number, price: number) => {
    if (!pendingBatchProduct) return;
    const cartItem: CartItem = {
      id: makeCartItemId('product', pendingBatchProduct.product_id, batchId),
      type: 'product',
      productId: pendingBatchProduct.product_id,
      batchId,
      name: pendingBatchProduct.name,
      quantity: 1,
      unitPrice: price,
      total: price,
    };
    addItem(cartItem);
    setShowBatchPriceModal(false);
    setPendingBatchProduct(null);
    setPendingBatches([]);
    barcodeRef.current?.focus();
  };

  const handleAddService = (service: Service) => {
    if (service.is_variable_price) {
      setSelectedVariableService(service);
      setShowVariablePriceModal(true);
    } else {
      const cartItem: CartItem = {
        id: `service_${service.service_id}`,
        type: 'service',
        serviceId: service.service_id,
        name: service.service_name,
        quantity: 1,
        unitPrice: service.base_price,
        total: service.base_price,
      };
      addItem(cartItem);
      barcodeRef.current?.focus();
    }
  };

  const handleVariablePriceConfirm = (price: number) => {
    if (!selectedVariableService) return;
    const cartItem: CartItem = {
      id: `service_${selectedVariableService.service_id}`,
      type: 'service',
      serviceId: selectedVariableService.service_id,
      name: selectedVariableService.service_name,
      quantity: 1,
      unitPrice: price,
      total: price,
    };
    addItem(cartItem);
    setSelectedVariableService(null);
    barcodeRef.current?.focus();
  };

  const handleCheckoutComplete = async (paymentType: string, cashAmount?: number, cardAmount?: number) => {
    if (!session) {
      showToast('Please open a cash session before processing sales.');
      return;
    }
    setCheckoutLoading(true);
    try {
      const discount_val = discountAmount;
      const result = await api.createInvoice({
        items: items.map((i) => ({
          productId: i.productId,
          serviceId: i.serviceId,
          batchId: i.batchId,
          name: i.name,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          total: i.total,
        })),
        subtotal,
        discount_amount: discount_val,
        total_amount: total,
        payment_type: paymentType,
        cash_amount: paymentType === 'cash' ? total : (paymentType === 'split' ? (cashAmount || 0) : 0),
        card_amount: paymentType === 'card' ? total : (paymentType === 'split' ? (cardAmount || 0) : 0),
        session_id: session?.session_id || null,
      });

      if (!result.success) {
        showToast('Failed to create invoice: ' + (result.error || 'Unknown error'));
        return;
      }

      const now = new Date();
      const changeAmount =
        paymentType === 'cash' && cashAmount
          ? cashAmount - total
          : undefined;

      const receipt: ReceiptData = {
        storeName: 'Dewmiros Book Shop',
        storeAddress: 'Stationery & Ice Cream Bar',
        invoiceNumber: result.invoiceNumber,
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString(),
        cashier: 'Cashier 1',
        items: items.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          total: i.total,
        })),
        subtotal,
        tax,
        taxRate: getTaxRate(),
        discountPercent,
        discountAmount: discount_val,
        total,
        paymentType,
        cashAmount,
        cardAmount,
        changeAmount,
      };

      setReceiptData(receipt);
      clearCart();
      setShowCheckout(false);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      console.error('Checkout error:', err);
      showToast('An error occurred during checkout. Please try again.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const tableHeadStyle: React.CSSProperties = {
    padding: '0.6rem 0.75rem', textAlign: 'left', fontWeight: 600,
    color: '#c4b5fd', fontSize: '0.78rem', textTransform: 'uppercase',
    letterSpacing: '0.5px', borderBottom: '1px solid rgba(255,255,255,0.08)',
    background: 'rgba(167,139,250,0.06)',
  };
  const tableCellStyle: React.CSSProperties = {
    padding: '0.55rem 0.75rem', color: 'var(--color-text-heading)', fontSize: '0.82rem',
    borderBottom: '1px solid rgba(255,255,255,0.04)',
  };
  const addBtnStyle: React.CSSProperties = {
    background: 'rgba(20,184,166,0.15)', border: '1px solid rgba(20,184,166,0.3)',
    borderRadius: '6px', color: '#14b8a6', cursor: 'pointer',
    padding: '4px 10px', fontSize: '0.78rem', fontWeight: 600,
    display: 'inline-flex', alignItems: 'center', gap: '4px',
    transition: 'all 0.15s',
  };

  const tabBtnStyle = (active: boolean): React.CSSProperties => ({
    padding: '0.4rem 1rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600,
    fontSize: '0.82rem', border: 'none', fontFamily: 'inherit',
    background: active ? 'rgba(20,184,166,0.2)' : 'transparent',
    color: active ? '#14b8a6' : 'var(--color-text-secondary)',
    transition: 'all 0.15s',
  });

  return (
    <div style={{ display: 'flex', height: '100%', width: '100%' }}>
      {/* Toast notification */}
      {toast && (
        <div style={{
          position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)',
          zIndex: 9999, background: '#f43f5e', color: 'var(--color-text-heading)', padding: '10px 24px',
          borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600,
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)', pointerEvents: 'none',
        }}>
          {toast}
        </div>
      )}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.75rem 1rem', minWidth: 0 }}>
        {/* Search Bar + Tabs */}
        <div className="glass-panel" style={{ padding: '0.5rem 1rem' }}>
          <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '0.5rem' }}>
            <button onClick={() => setTab('stationery')} style={tabBtnStyle(tab === 'stationery')}>Stationery</button>
            <button onClick={() => setTab('service')} style={tabBtnStyle(tab === 'service')}>Service</button>
          </div>
          <form onSubmit={handleBarcodeSubmit} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)', pointerEvents: 'none' }} />
              <input
                ref={barcodeRef}
                type="text"
                placeholder={tab === 'stationery' ? 'Scan barcode or search product...' : 'Search service...'}
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                style={{
                  width: '100%', height: '36px', boxSizing: 'border-box',
                  padding: '0 0.75rem 0 2rem',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px', color: 'var(--color-text-heading)', fontSize: '0.85rem',
                  outline: 'none',
                }}
                autoFocus
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ height: '36px', padding: '0 1rem', fontSize: '0.82rem' }}>
              Enter
            </button>
          </form>
        </div>

        {/* Single Table – switches based on tab */}
        <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <h3 style={{ margin: 0, padding: '1rem 1rem 0.5rem', fontSize: '0.95rem', fontWeight: 600 }}>
            {tab === 'stationery' ? 'Stationery Items' : 'Services'}
          </h3>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {tab === 'stationery' ? (
              filteredProducts.length === 0 ? (
                <p style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>
                  {barcode ? 'No products match your search' : 'Add products in Inventory'}
                </p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ ...tableHeadStyle, width: '25%' }}>Barcode</th>
                      <th style={tableHeadStyle}>Name</th>
                      <th style={{ ...tableHeadStyle, width: '18%', textAlign: 'right' }}>Price</th>
                      <th style={{ ...tableHeadStyle, width: '12%', textAlign: 'center' }}>Stock</th>
                      <th style={{ ...tableHeadStyle, width: '12%', textAlign: 'center' }}>Add</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((p) => (
                      <tr key={p.product_id} style={{ transition: 'background 0.15s' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <td style={{ ...tableCellStyle, fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{p.barcode}</td>
                        <td style={tableCellStyle}>{p.name}</td>
                        <td style={{ ...tableCellStyle, textAlign: 'right', fontWeight: 600, color: '#14b8a6' }}>
                          Rs {(batchPriceMap.get(p.product_id) ?? p.retail_price).toFixed(2)}
                        </td>
                        <td style={{ ...tableCellStyle, textAlign: 'center', color: p.stock_qty <= p.min_stock_level ? '#f87171' : 'var(--color-text-muted)' }}>{p.stock_qty}</td>
                        <td style={{ ...tableCellStyle, textAlign: 'center' }}>
                          <button onClick={() => handleAddProduct(p)} style={addBtnStyle}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,184,166,0.25)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(20,184,166,0.15)'; }}
                          >
                            + Add
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : (
              filteredServices.length === 0 ? (
                <p style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>
                  {barcode ? 'No services match your search' : 'Add services in the Services page'}
                </p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={tableHeadStyle}>Name</th>
                      <th style={{ ...tableHeadStyle, width: '20%', textAlign: 'right' }}>Price</th>
                      <th style={{ ...tableHeadStyle, width: '20%', textAlign: 'center' }}>Type</th>
                      <th style={{ ...tableHeadStyle, width: '12%', textAlign: 'center' }}>Add</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredServices.map((s) => (
                      <tr key={s.service_id} style={{ transition: 'background 0.15s' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <td style={tableCellStyle}>{s.service_name}</td>
                        <td style={{ ...tableCellStyle, textAlign: 'right', fontWeight: 600, color: '#14b8a6' }}>Rs {s.base_price.toFixed(2)}</td>
                        <td style={{ ...tableCellStyle, textAlign: 'center', fontSize: '0.75rem' }}>
                          <span style={{
                            padding: '2px 8px', borderRadius: '10px', fontSize: '0.7rem', fontWeight: 600,
                            background: s.is_variable_price ? 'rgba(251,191,36,0.15)' : 'rgba(74,222,128,0.12)',
                            color: s.is_variable_price ? '#fbbf24' : 'var(--color-success)',
                            border: `1px solid ${s.is_variable_price ? 'rgba(251,191,36,0.35)' : 'rgba(74,222,128,0.3)'}`,
                          }}>
                            {s.is_variable_price ? 'Variable' : 'Fixed'}
                          </span>
                        </td>
                        <td style={{ ...tableCellStyle, textAlign: 'center' }}>
                          <button onClick={() => handleAddService(s)} style={addBtnStyle}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(20,184,166,0.25)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(20,184,166,0.15)'; }}
                          >
                            + Add
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}
          </div>
        </div>
      </div>

      {/* Right Area: CartDrawer */}
      <CartDrawer onCheckout={() => setShowCheckout(true)} />

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={showCheckout}
        onClose={() => setShowCheckout(false)}
        onConfirm={handleCheckoutComplete}
        loading={checkoutLoading}
      />

      {/* Receipt View (after successful sale) */}
      {receiptData && (
        <ReceiptView
          data={receiptData}
          onClose={() => {
            setReceiptData(null);
            barcodeRef.current?.focus();
          }}
        />
      )}

      {/* Variable Price Modal */}
      {selectedVariableService && (
        <VariablePriceModal
          isOpen={showVariablePriceModal}
          serviceName={selectedVariableService.service_name}
          basePrice={selectedVariableService.base_price}
          onConfirm={handleVariablePriceConfirm}
          onClose={() => {
            setShowVariablePriceModal(false);
            setSelectedVariableService(null);
            barcodeRef.current?.focus();
          }}
        />
      )}

      {/* Batch Price Selection Modal */}
      {showBatchPriceModal && pendingBatchProduct && pendingBatches.length > 0 && (
        <BatchPriceSelectModal
          productName={pendingBatchProduct.name}
          barcode={pendingBatchProduct.barcode}
          batches={pendingBatches}
          onSelect={handleBatchPriceSelect}
          onClose={() => {
            setShowBatchPriceModal(false);
            setPendingBatchProduct(null);
            setPendingBatches([]);
            barcodeRef.current?.focus();
          }}
        />
      )}
    </div>
  );
};

// ─── Wrapper with Provider ────────────────────────────────────────────────────
export const PosTerminal: React.FC = () => {
  return (
    <CartProvider>
      <PosTerminalContent />
    </CartProvider>
  );
};
