import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { app } from 'electron';

let initSqlJs;

async function loadSqlJs() {
  if (!initSqlJs) {
    initSqlJs = (await import('sql.js')).default;
  }
  return initSqlJs();
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getDbPath() {
  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
  return isDev
    ? path.join(__dirname, '../../stationery.db')
    : path.join(app.getPath('userData'), 'stationery.db');
}

let db = null;
let rawDb = null;
let saveTimer = null;
let dbInitPromise = null;

const SAVE_INTERVAL = 3000;

function saveDb() {
  if (!rawDb) return;
  try {
    const data = rawDb.export();
    const dbPath = getDbPath();
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dbPath, Buffer.from(data));
  } catch (e) {
    console.error('saveDb error:', e);
  }
}

function startAutoSave() {
  if (saveTimer) clearInterval(saveTimer);
  saveTimer = setInterval(saveDb, SAVE_INTERVAL);
}

function stopAutoSave() {
  if (saveTimer) {
    clearInterval(saveTimer);
    saveTimer = null;
  }
}

// ── Wrapper to mimic sqlite3 API ──────────────────────────────────────────
function wrapDatabase(rawDb) {
  return {
    get: (sql, ...params) => {
      const flatParams = params.flat();
      const stmt = rawDb.prepare(sql);
      if (flatParams.length > 0) stmt.bind(flatParams);
      const row = stmt.step() ? stmt.getAsObject() : undefined;
      stmt.free();
      return row;
    },

    all: (sql, ...params) => {
      const flatParams = params.flat();
      const stmt = rawDb.prepare(sql);
      if (flatParams.length > 0) stmt.bind(flatParams);
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      stmt.free();
      return rows;
    },

    run: (sql, ...params) => {
      const flatParams = params.flat();
      const stmt = rawDb.prepare(sql);
      if (flatParams.length > 0) stmt.bind(flatParams);
      stmt.step();
      stmt.free();
      const lastID = Number(rawDb.exec("SELECT last_insert_rowid() as id")[0]?.values[0]?.[0] || 0);
      return { lastID, changes: rawDb.getRowsModified() };
    },

    exec: (sql) => {
      rawDb.run(sql);
    },
  };
}

// ── Database initialisation ──────────────────────────────────────────────
export async function getDb() {
  if (db) return db;
  if (dbInitPromise) return dbInitPromise;

  dbInitPromise = (async () => {
    try {
      console.log('getDb: loading sql.js...');
      const SQL = await loadSqlJs();
      console.log('getDb: sql.js loaded');

      const dbPath = getDbPath();
      const dir = path.dirname(dbPath);
      console.log('getDb: dbPath =', dbPath);

      if (fs.existsSync(dbPath)) {
        console.log('getDb: loading existing database');
        const buffer = fs.readFileSync(dbPath);
        db = new SQL.Database(buffer);
      } else {
        console.log('getDb: creating new database');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        db = new SQL.Database();
      }

      rawDb = db;
      console.log('getDb: setting pragma');
      db.run('PRAGMA journal_mode = WAL;');

    const initSql = `
  CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'cashier'
  );

  CREATE TABLE IF NOT EXISTS retail_products (
    product_id INTEGER PRIMARY KEY AUTOINCREMENT,
    barcode TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    cost_price NUMERIC(10,2) NOT NULL,
    retail_price NUMERIC(10,2) NOT NULL,
    stock_qty INTEGER DEFAULT 0,
    min_stock_level INTEGER DEFAULT 5
  );

  CREATE TABLE IF NOT EXISTS shop_services (
    service_id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_name TEXT NOT NULL,
    base_price NUMERIC(10,2) NOT NULL,
    is_variable_price BOOLEAN DEFAULT FALSE
  );

  CREATE TABLE IF NOT EXISTS product_units (
    unit_id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_product_id INTEGER NOT NULL,
    child_product_id INTEGER NOT NULL,
    conversion_factor INTEGER NOT NULL,
    FOREIGN KEY(parent_product_id) REFERENCES retail_products(product_id),
    FOREIGN KEY(child_product_id)  REFERENCES retail_products(product_id)
  );

  CREATE TABLE IF NOT EXISTS cash_sessions (
    session_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    opening_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    closing_time TIMESTAMP,
    opening_balance NUMERIC(10,2) NOT NULL,
    expected_closing_balance NUMERIC(10,2),
    actual_closing_balance NUMERIC(10,2),
    discrepancy NUMERIC(10,2),
    status TEXT CHECK(status IN ('open','closed')) DEFAULT 'open',
    FOREIGN KEY(user_id) REFERENCES users(user_id)
  );

  CREATE TABLE IF NOT EXISTS invoices (
    invoice_id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER NOT NULL,
    subtotal NUMERIC(10,2) NOT NULL,
    discount_amount NUMERIC(10,2) DEFAULT 0,
    total_amount NUMERIC(10,2) NOT NULL,
    payment_type TEXT CHECK(payment_type IN ('cash','card','split')) NOT NULL,
    cash_amount NUMERIC(10,2) DEFAULT 0,
    card_amount NUMERIC(10,2) DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(user_id)
  );

  CREATE TABLE IF NOT EXISTS invoice_items (
    invoice_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER NOT NULL,
    product_id INTEGER,
    service_id INTEGER,
    quantity INTEGER NOT NULL,
    unit_price NUMERIC(10,2) NOT NULL,
    total_price NUMERIC(10,2) NOT NULL,
    FOREIGN KEY(invoice_id) REFERENCES invoices(invoice_id),
    FOREIGN KEY(product_id) REFERENCES retail_products(product_id),
    FOREIGN KEY(service_id) REFERENCES shop_services(service_id),
    CHECK( (product_id IS NOT NULL AND service_id IS NULL) OR 
           (product_id IS NULL AND service_id IS NOT NULL) )
  );

  CREATE TABLE IF NOT EXISTS stock_logs (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    change_qty INTEGER NOT NULL,
    reason TEXT CHECK(reason IN ('new_stock','sale','return','damaged','adjustment','breakdown')) NOT NULL,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(product_id) REFERENCES retail_products(product_id),
    FOREIGN KEY(user_id) REFERENCES users(user_id)
  );

  CREATE TABLE IF NOT EXISTS shop_expenses (
    expense_id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT CHECK(category IN ('utilities','supplies','rent','salaries','other')) NOT NULL,
    amount NUMERIC(10,2) NOT NULL,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER,
    FOREIGN KEY(user_id) REFERENCES users(user_id)
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    supplier_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact_person TEXT,
    phone TEXT,
    email TEXT,
    address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS grn (
    grn_id INTEGER PRIMARY KEY AUTOINCREMENT,
    grn_number TEXT UNIQUE NOT NULL,
    supplier_id INTEGER REFERENCES suppliers(supplier_id),
    invoice_ref TEXT,
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER NOT NULL,
    notes TEXT,
    FOREIGN KEY(user_id) REFERENCES users(user_id)
  );

  CREATE TABLE IF NOT EXISTS grn_items (
    grn_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    grn_id INTEGER NOT NULL REFERENCES grn(grn_id),
    product_id INTEGER NOT NULL REFERENCES retail_products(product_id),
    ordered_qty INTEGER NOT NULL,
    received_qty INTEGER NOT NULL,
    damaged_qty INTEGER DEFAULT 0,
    unit_cost NUMERIC(10,2) NOT NULL,
    selling_price NUMERIC(10,2) NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS product_batches (
    batch_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES retail_products(product_id),
    grn_id INTEGER REFERENCES grn(grn_id),
    cost_price NUMERIC(10,2) NOT NULL,
    selling_price NUMERIC(10,2) NOT NULL,
    initial_qty INTEGER NOT NULL,
    current_qty INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  `;

  console.log('getDb: creating tables...');
  db.run(initSql);
  console.log('getDb: tables created');

  // ── Migrations ──────────────────────────────────────────────────────────────
  const migrations = [
    `ALTER TABLE invoices ADD COLUMN session_id INTEGER REFERENCES cash_sessions(session_id)`,
    `ALTER TABLE shop_expenses ADD COLUMN session_id INTEGER REFERENCES cash_sessions(session_id)`,
    `ALTER TABLE invoices ADD COLUMN return_for_invoice_id INTEGER REFERENCES invoices(invoice_id)`,
    `ALTER TABLE invoice_items ADD COLUMN batch_id INTEGER REFERENCES product_batches(batch_id)`,
    `ALTER TABLE grn_items ADD COLUMN selling_price NUMERIC(10,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE users ADD COLUMN permissions TEXT`,
    // Grant full permissions to existing admin/manager users with null permissions
    `UPDATE users SET permissions = '["pos","pos:return","inventory","grn","services","invoices","reports","expenses","sessions","users","settings"]' WHERE username = 'admin' AND (permissions IS NULL OR permissions = '')`,
    `UPDATE users SET permissions = '["pos","pos:return","inventory","grn","services","invoices","reports","expenses","sessions"]' WHERE role = 'manager' AND username != 'admin' AND (permissions IS NULL OR permissions = '')`,
    `UPDATE users SET permissions = '["pos","invoices"]' WHERE role = 'cashier' AND (permissions IS NULL OR permissions = '')`,
  ];

  console.log('getDb: running migrations...');
  for (const migSql of migrations) {
    try { db.run(migSql); } catch (e) { console.log('migration skipped:', migSql.slice(0, 50)); }
  }
  console.log('getDb: migrations done');

  // ── Seed default users ──────────────────────────────────────────────────────
  console.log('getDb: seeding users...');
  const userCount = db.exec(`SELECT COUNT(*) as cnt FROM users`);
  const count = userCount[0]?.values?.[0]?.[0] || 0;
  console.log('getDb: user count =', count);
  if (count === 0) {
    const adminHash = bcrypt.hashSync('admin123', 10);
    const cashierHash = bcrypt.hashSync('cashier123', 10);
    const managerHash = bcrypt.hashSync('manager123', 10);
    const adminPerms = JSON.stringify(['pos','pos:return','inventory','grn','services','invoices','reports','expenses','sessions','users','settings']);
    const managerPerms = JSON.stringify(['pos','pos:return','inventory','grn','services','invoices','reports','expenses','sessions']);
    const cashierPerms = JSON.stringify(['pos','invoices']);
    db.run(`INSERT INTO users (username, password_hash, role, permissions) VALUES (?, ?, ?, ?)`, ['admin', adminHash, 'manager', adminPerms]);
    db.run(`INSERT INTO users (username, password_hash, role, permissions) VALUES (?, ?, ?, ?)`, ['manager', managerHash, 'manager', managerPerms]);
    db.run(`INSERT INTO users (username, password_hash, role, permissions) VALUES (?, ?, ?, ?)`, ['cashier1', cashierHash, 'cashier', cashierPerms]);
    console.log('getDb: users seeded');
  }

  startAutoSave();
  console.log('getDb: autosave started');

  process.on('exit', () => { stopAutoSave(); saveDb(); });
  process.on('SIGINT', () => { stopAutoSave(); saveDb(); process.exit(0); });

  db = wrapDatabase(db);
  dbInitPromise = null;
  console.log('getDb: initialization complete');
  return db;
    } catch (err) {
      console.error('Database initialization error:', err);
      dbInitPromise = null;
      throw err;
    }
  })();
  return dbInitPromise;
}

export function forceSave() {
  saveDb();
}
