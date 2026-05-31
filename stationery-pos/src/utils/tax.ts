const STORAGE_KEY = 'pos_tax_rate';
const DEFAULT_RATE = 15;

type Listener = (rate: number) => void;
const listeners = new Set<Listener>();

export function getTaxRate(): number {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const val = parseFloat(stored);
      if (!isNaN(val) && val >= 0 && val <= 100) return val;
    }
  } catch {}
  return DEFAULT_RATE;
}

export function setTaxRate(rate: number): void {
  const clamped = Math.max(0, Math.min(100, rate));
  try { localStorage.setItem(STORAGE_KEY, String(clamped)); } catch {}
  listeners.forEach(fn => fn(clamped));
}

export function getTaxMultiplier(): number {
  return getTaxRate() / 100;
}

export function subscribeTaxRate(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
