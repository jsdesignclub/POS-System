import JsBarcode from 'jsbarcode';

export interface BarcodeLabelData {
  barcode: string;
  name: string;
  price: number;
}

function svgBarcode(value: string): string {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  JsBarcode(svg, value, {
    format: 'CODE128',
    width: 1.5,
    height: 40,
    displayValue: true,
    fontSize: 14,
    margin: 5,
  });
  return svg.outerHTML;
}

export function generateLabelHtml(products: BarcodeLabelData[], cols = 4): string {
  const labelsHtml = products.map((p) => {
    const svgStr = svgBarcode(p.barcode);
    return `
      <div class="label-cell">
        ${svgStr}
        <div class="label-name">${p.name}</div>
        <div class="label-price">Rs ${p.price.toFixed(2)}</div>
      </div>
    `;
  }).join('');

  return `
    <html>
      <head>
        <title>Barcode Labels</title>
        <style>
          @page { margin: 10mm; size: A4; }
          body { font-family: 'Inter', Arial, sans-serif; margin: 0; padding: 0; }
          .label-grid {
            display: grid;
            grid-template-columns: repeat(${cols}, 1fr);
            gap: 4px;
            padding: 4px;
          }
          .label-cell {
            text-align: center;
            padding: 6px 4px;
            border: 1px dashed #ccc;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .label-cell svg { display: block; margin: 0 auto; max-width: 100%; }
          .label-name { font-size: 10px; font-weight: 600; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .label-price { font-size: 11px; font-weight: 700; color: #14b8a6; }
          @media print {
            .label-cell { border: 1px dashed #ccc; }
          }
        </style>
      </head>
      <body>
        <div class="label-grid">${labelsHtml}</div>
        <script>window.print();<\/script>
      </body>
    </html>
  `;
}
