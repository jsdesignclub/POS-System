import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const dbPath = path.join(__dirname, '../stationery.db');

const products = [
  { barcode: 'STN-001', name: 'A4 Bond Paper (500 Sheets)',    cost_price: 720,  retail_price: 950,  stock_qty: 80,  min_stock_level: 20 },
  { barcode: 'STN-002', name: 'Ballpoint Pen – Blue (12 pcs)', cost_price: 120,  retail_price: 180,  stock_qty: 150, min_stock_level: 30 },
  { barcode: 'STN-003', name: 'Pencil HB (12 pcs)',            cost_price:  90,  retail_price: 140,  stock_qty: 200, min_stock_level: 50 },
  { barcode: 'STN-004', name: 'Stapler (Standard)',            cost_price: 280,  retail_price: 420,  stock_qty:  25, min_stock_level:  5 },
  { barcode: 'STN-005', name: 'Staples (1000 pcs)',            cost_price:  60,  retail_price:  95,  stock_qty: 100, min_stock_level: 20 },
  { barcode: 'STN-006', name: 'Sticky Notes 3×3 (100 pcs)',    cost_price:  85,  retail_price: 130,  stock_qty: 120, min_stock_level: 25 },
  { barcode: 'STN-007', name: 'Highlighter Set (5 colours)',   cost_price: 150,  retail_price: 220,  stock_qty:  60, min_stock_level: 15 },
  { barcode: 'BOK-001', name: 'English Grammar Workbook',      cost_price: 380,  retail_price: 550,  stock_qty:  35, min_stock_level: 10 },
  { barcode: 'BOK-002', name: 'Maths Practice Book – Grade 5', cost_price: 350,  retail_price: 520,  stock_qty:  28, min_stock_level: 10 },
  { barcode: 'STN-008', name: 'Ruler 30 cm (Plastic)',         cost_price:  40,  retail_price:  70,  stock_qty: 180, min_stock_level: 40 },
];

async function seed() {
  const db = await open({ filename: dbPath, driver: sqlite3.Database });

  await db.exec('PRAGMA journal_mode = WAL;');
  console.log(`\n📦  Seeding ${products.length} products into: ${dbPath}\n`);

  for (const p of products) {
    try {
      await db.run(
        `INSERT OR IGNORE INTO retail_products
           (barcode, name, cost_price, retail_price, stock_qty, min_stock_level)
         VALUES (?, ?, ?, ?, ?, ?)`,
        p.barcode, p.name, p.cost_price, p.retail_price, p.stock_qty, p.min_stock_level
      );
      console.log(`  ✅  ${p.barcode}  ${p.name}`);
    } catch (err) {
      console.warn(`  ⚠️  Skipped ${p.barcode}: ${err.message}`);
    }
  }

  console.log('\n✔  Done! Restart the app and open Inventory to see the products.\n');
  await db.close();
}

seed().catch(err => { console.error(err); process.exit(1); });
