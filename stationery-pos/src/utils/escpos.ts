// ─── ESC/POS Constants ─────────────────────────────────────────────────────
const ESC = 0x1B;
const GS = 0x1D;
const LF = 0x0A;

function text(str: string): number[] {
  return [...new TextEncoder().encode(str), LF];
}

function center(str: string): number[] {
  return [ESC, 0x61, 0x01, ...text(str)];
}

function centerWithFormat(str: string, format: number[]): number[] {
  return [ESC, 0x61, 0x01, ...format, ...text(str)];
}

function left(str: string): number[] {
  return [ESC, 0x61, 0x00, ...text(str)];
}

function bold(on: boolean): number[] {
  return [ESC, 0x45, on ? 0x01 : 0x00];
}

function doubleSize(on: boolean): number[] {
  return [GS, 0x21, on ? 0x11 : 0x00];
}

function separator(): number[] {
  return left('─'.repeat(42));
}

function feed(lines: number): number[] {
  return [ESC, 0x64, lines];
}

function cut(): number[] {
  return [GS, 0x56, 0x00];
}

function init(): number[] {
  return [ESC, 0x40];
}

export function openCashDrawer(): number[] {
  // ESC p m t1 t2 — pulse drawer 1 (pin 2), 50×2ms on, 255×2ms off
  return [ESC, 0x70, 0x00, 0x32, 0xFF];
}

// ─── Public API ────────────────────────────────────────────────────────────
export interface ReceiptData {
  storeName?: string;
  storeAddress?: string;
  invoiceNumber: string;
  date: string;
  time: string;
  cashier?: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
  subtotal: number;
  tax: number;
  taxRate: number;
  discountPercent?: number;
  discountAmount?: number;
  total: number;
  paymentType: string;
  cashAmount?: number;
  cardAmount?: number;
  changeAmount?: number;
}

export function generateEscPosBuffer(data: ReceiptData): Uint8Array {
  const lines: number[] = [
    ...init(),
    ...centerWithFormat(data.storeName || 'DEWMIROS BOOK SHOP', doubleSize(true).concat(bold(true))),
    ...centerWithFormat(data.storeAddress || 'Stationery & Ice Cream Bar', bold(false)),
    ...separator(),
    ...left(`#${data.invoiceNumber}`),
    ...left(`${data.date}  ${data.time}`),
    ...left(`Cashier: ${data.cashier || 'Cashier 1'}`),
    ...separator(),
  ];

  for (const item of data.items) {
    const nameLine = item.name.length > 24 ? item.name.slice(0, 22) + '..' : item.name;
    lines.push(...left(`${nameLine}`));
    const qtyPrice = `  ${item.quantity} x Rs ${item.unitPrice.toFixed(2)}`;
    const itemTotal = `Rs ${item.total.toFixed(2)}`;
    const padded = qtyPrice.padEnd(28, ' ') + itemTotal;
    lines.push(...left(padded));
  }

  lines.push(...separator());
  lines.push(...left(`Subtotal:`.padEnd(28, ' ') + `Rs ${data.subtotal.toFixed(2)}`));
  lines.push(...left(`Tax (${data.taxRate}%):`.padEnd(28, ' ') + `Rs ${data.tax.toFixed(2)}`));
  if (data.discountAmount) {
    lines.push(...left(`Discount (${data.discountPercent}%):`.padEnd(28, ' ') + `-Rs ${data.discountAmount.toFixed(2)}`));
  }
  lines.push(...bold(true).concat(left(`Total:`.padEnd(28, ' ') + `Rs ${data.total.toFixed(2)}`)).concat(bold(false)));
  lines.push(...separator());
  lines.push(...left(`Payment: ${data.paymentType.toUpperCase()}`));
  if (data.cashAmount !== undefined) lines.push(...left(`Cash:`.padEnd(28, ' ') + `Rs ${data.cashAmount.toFixed(2)}`));
  if (data.cardAmount !== undefined) lines.push(...left(`Card:`.padEnd(28, ' ') + `Rs ${data.cardAmount.toFixed(2)}`));
  if (data.changeAmount !== undefined && data.changeAmount > 0) {
    lines.push(...left(`Change:`.padEnd(28, ' ') + `Rs ${data.changeAmount.toFixed(2)}`));
  }
  lines.push(...separator());
  lines.push(...center('Thank you! Visit Again!'));
  lines.push(...feed(4));
  lines.push(...cut());
  lines.push(...openCashDrawer());

  return new Uint8Array(lines);
}

export function generateReceiptText(data: ReceiptData): string {
  const pad = (s: string, len: number) => s.padEnd(len, ' ');

  let out = '';
  out += `${'DEWMIROS BOOK SHOP'.padStart(22)}\n`;
  out += `${'Stationery & Ice Cream Bar'.padStart(25)}\n`;
  out += `${'─'.repeat(42)}\n`;
  out += `#${data.invoiceNumber}\n`;
  out += `${data.date}  ${data.time}\n`;
  out += `Cashier: ${data.cashier || 'Cashier 1'}\n`;
  out += `${'─'.repeat(42)}\n`;

  for (const item of data.items) {
    const name = item.name.length > 22 ? item.name.slice(0, 20) + '..' : item.name;
    out += `${name}\n`;
    out += `  ${item.quantity} x Rs ${item.unitPrice.toFixed(2)}`.padEnd(28, ' ') + `Rs ${item.total.toFixed(2)}\n`;
  }

  out += `${'─'.repeat(42)}\n`;
  out += `${pad('Subtotal:', 28)}Rs ${data.subtotal.toFixed(2)}\n`;
  out += `${pad(`Tax (${data.taxRate}%):`, 28)}Rs ${data.tax.toFixed(2)}\n`;
  if (data.discountAmount) {
    out += `${pad(`Discount (${data.discountPercent}%):`, 28)}-Rs ${data.discountAmount.toFixed(2)}\n`;
  }
  out += `${pad('Total:', 28)}Rs ${data.total.toFixed(2)}\n`;
  out += `${'─'.repeat(42)}\n`;
  out += `Payment: ${data.paymentType.toUpperCase()}\n`;
  if (data.cashAmount !== undefined) out += `${pad('Cash:', 28)}Rs ${data.cashAmount.toFixed(2)}\n`;
  if (data.cardAmount !== undefined) out += `${pad('Card:', 28)}Rs ${data.cardAmount.toFixed(2)}\n`;
  if (data.changeAmount !== undefined && data.changeAmount > 0) {
    out += `${pad('Change:', 28)}Rs ${data.changeAmount.toFixed(2)}\n`;
  }
  out += `${'─'.repeat(42)}\n`;
  out += `${'Thank you! Visit Again!'.padStart(26)}\n`;

  return out;
}
