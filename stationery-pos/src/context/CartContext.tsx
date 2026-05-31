import React, { createContext, useContext, useState, useEffect } from 'react';
import { getTaxMultiplier, subscribeTaxRate } from '../utils/tax';

export interface CartItem {
  id: string; // unique key: product_{id} or service_{id}
  type: 'product' | 'service';
  productId?: number;
  serviceId?: number;
  batchId?: number;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
  subtotal: number;
  tax: number;
  discountPercent: number;
  discountAmount: number;
  total: number;
  setDiscountPercent: (pct: number) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    if (items.length === 0) setDiscountPercent(0);
  }, [items]);

  useEffect(() => subscribeTaxRate(() => forceUpdate(v => v + 1)), []);

  const addItem = (newItem: CartItem) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === newItem.id);
      if (existing) {
        return prev.map((i) =>
          i.id === newItem.id
            ? { ...i, quantity: i.quantity + newItem.quantity, total: (i.quantity + newItem.quantity) * i.unitPrice }
            : i
        );
      }
      return [...prev, newItem];
    });
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === itemId
          ? { ...i, quantity, total: quantity * i.unitPrice }
          : i
      )
    );
  };

  const removeItem = (itemId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const tax = subtotal * getTaxMultiplier();
  const discountAmount = subtotal * (discountPercent / 100);
  const total = subtotal + tax - discountAmount;

  return (
    <CartContext.Provider value={{ items, addItem, updateQuantity, removeItem, clearCart, subtotal, tax, discountPercent, discountAmount, total, setDiscountPercent }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
};
