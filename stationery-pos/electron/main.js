import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { getDb } from '../src/database/db.js';
import { listPrinters, printRaw, printTestPage } from './printer.js';

let currentUser = null;

const ALL_PERMISSIONS = ['pos','pos:return','inventory','grn','services','invoices','reports','expenses','sessions','users','settings'];

const ROLE_PERMISSIONS = {
  cashier: ['pos', 'invoices'],
  manager: ['pos','pos:return','inventory','grn','services','invoices','reports','expenses','sessions'],
  admin: ALL_PERMISSIONS,
};

function getDefaultPermissions(role) {
  return ROLE_PERMISSIONS[role] || [];
}

function hasPermission(user, perm) {
  if (!user) return false;
  const perms = user.permissions || [];
  return perms.includes(perm);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: '#0f172a',
    title: 'Stationery POS',
    icon: path.join(__dirname, '../icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const distPath = path.join(__dirname, '../dist/index.html');
  const isDev = !app.isPackaged;
  console.log(
    'isDev:', isDev,
    'distPath exists:', fs.existsSync(distPath),
    'cwd:', process.cwd(),
    'NODE_ENV:', process.env.NODE_ENV,
    '__dirname:', __dirname,
    'app.isPackaged:', app.isPackaged
  );

  if (isDev) {
    const port = process.env.VITE_PORT || 5173;
    const url = `http://localhost:${port}`;
    console.log('Loading dev URL:', url);
    mainWindow.loadURL(url);
    mainWindow.webContents.openDevTools();
  } else {
    console.log('Loading production file:', distPath);
    mainWindow.loadFile(distPath);
  }

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load:', errorCode, errorDescription);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Page finished loading');
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      mainWindow.webContents.toggleDevTools();
    }
  });

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    const levelName = ['verbose', 'info', 'warning', 'error'][level] || 'unknown';
    console.log(`[renderer:${levelName}] ${message}`);
  });

  mainWindow.webContents.on('crashed', () => {
    console.error('Render process crashed');
  });

  mainWindow.webContents.on('unresponsive', () => {
    console.error('Render process unresponsive');
  });
}

app.whenReady().then(async () => {
  // Init DB (with error handling so window still appears if DB fails)
  try {
    await getDb();
  } catch (e) {
    console.error('Database initialization failed:', e);
  }
  
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Basic IPC handlers
ipcMain.handle('ping', () => 'pong');

ipcMain.handle('get-products', async (event) => {
  try {
    const db = await getDb();
    const rows = await db.all('SELECT * FROM retail_products');
    return rows;
  } catch (error) {
    console.error('Database error:', error);
    return [];
  }
});

ipcMain.handle('add-product', async (event, product) => {
  try {
    if (!hasPermission(currentUser, 'inventory')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const { barcode, name, cost_price, retail_price, stock_qty, min_stock_level } = product;
    const result = await db.run(
      `INSERT INTO retail_products (barcode, name, cost_price, retail_price, stock_qty, min_stock_level)
       VALUES (?, ?, ?, ?, ?, ?)`,
      barcode,
      name,
      cost_price,
      retail_price,
      stock_qty,
      min_stock_level
    );
    return { success: true, id: result.lastID };
  } catch (error) {
    console.error('Add product error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('update-product', async (event, product) => {
  try {
    if (!hasPermission(currentUser, 'inventory')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const { product_id, barcode, name, cost_price, retail_price, stock_qty, min_stock_level } = product;
    await db.run(
      `UPDATE retail_products SET barcode = ?, name = ?, cost_price = ?, retail_price = ?, stock_qty = ?, min_stock_level = ?
       WHERE product_id = ?`,
      barcode,
      name,
      cost_price,
      retail_price,
      stock_qty,
      min_stock_level,
      product_id
    );
    return { success: true };
  } catch (error) {
    console.error('Update product error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-product', async (event, product_id) => {
  try {
    if (!hasPermission(currentUser, 'inventory')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    await db.run(`DELETE FROM retail_products WHERE product_id = ?`, product_id);
    return { success: true };
  } catch (error) {
    console.error('Delete product error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Dashboard Stats ──────────────────────────────────────────────────────────
ipcMain.handle('get-dashboard-stats', async () => {
  try {
    const db = await getDb();
    const todayRevenue = await db.get(
      `SELECT COALESCE(SUM(total_amount), 0) as total FROM invoices WHERE date(created_at) = date('now')`
    );
    const totalInvoices = await db.get(`SELECT COUNT(*) as count FROM invoices`);
    const inventoryVal = await db.get(
      `SELECT COALESCE(SUM(
        CASE WHEN bv.total_val IS NOT NULL THEN bv.total_val
        ELSE rp.cost_price * rp.stock_qty
        END
      ), 0) as total
      FROM retail_products rp
      LEFT JOIN (
        SELECT product_id, SUM(cost_price * current_qty) as total_val
        FROM product_batches WHERE current_qty > 0 GROUP BY product_id
      ) bv ON rp.product_id = bv.product_id
      WHERE rp.stock_qty > 0`
    );
    const lowStockCount = await db.get(
      `SELECT COUNT(*) as count FROM retail_products WHERE stock_qty <= min_stock_level`
    );
    return {
      todayRevenue: todayRevenue.total,
      totalInvoices: totalInvoices.count,
      inventoryValuation: inventoryVal.total,
      lowStockCount: lowStockCount.count,
    };
  } catch (error) {
    console.error('Dashboard stats error:', error);
    return { todayRevenue: 0, totalInvoices: 0, inventoryValuation: 0, lowStockCount: 0 };
  }
});

ipcMain.handle('get-low-stock-products', async () => {
  try {
    const db = await getDb();
    return await db.all(
      `SELECT * FROM retail_products WHERE stock_qty <= min_stock_level ORDER BY stock_qty ASC, name ASC`
    );
  } catch (error) {
    console.error('Low stock error:', error);
    return [];
  }
});

ipcMain.handle('get-recent-transactions', async () => {
  try {
    const db = await getDb();
    const invoices = await db.all(
      `SELECT invoice_id, invoice_number, created_at, total_amount, payment_type
       FROM invoices ORDER BY created_at DESC LIMIT 10`
    );
    if (invoices.length === 0) return [];
    const ids = invoices.map(i => i.invoice_id);
    const placeholders = ids.map(() => '?').join(',');
    const items = await db.all(
      `SELECT ii.invoice_id, ii.quantity, ii.total_price, rp.name as product_name, ss.service_name
       FROM invoice_items ii
       LEFT JOIN retail_products rp ON ii.product_id = rp.product_id
       LEFT JOIN shop_services ss ON ii.service_id = ss.service_id
       WHERE ii.invoice_id IN (${placeholders})`,
      ...ids
    );
    const itemsByInvoice = {};
    for (const item of items) {
      if (!itemsByInvoice[item.invoice_id]) itemsByInvoice[item.invoice_id] = [];
      itemsByInvoice[item.invoice_id].push(item);
    }
    return invoices.map(inv => ({
      ...inv,
      items: itemsByInvoice[inv.invoice_id] || [],
    }));
  } catch (error) {
    console.error('Recent transactions error:', error);
    return [];
  }
});

// ─── Sales Summary ────────────────────────────────────────────────────────────
ipcMain.handle('get-sales-summary', async (event, { fromDate, toDate } = {}) => {
  try {
    const db = await getDb();
    const conditions = ['1=1'];
    const params = [];
    if (fromDate) { conditions.push('date(created_at) >= ?'); params.push(fromDate); }
    if (toDate) { conditions.push('date(created_at) <= ?'); params.push(toDate); }
    const where = `WHERE ${conditions.join(' AND ')}`;

    const result = await db.get(
      `SELECT
        COUNT(*) as count,
        COALESCE(SUM(total_amount), 0) as total,
        COALESCE(SUM(CASE WHEN payment_type = 'cash' THEN total_amount END), 0) as cash_total,
        COALESCE(SUM(CASE WHEN payment_type = 'card' THEN total_amount END), 0) as card_total,
        COALESCE(SUM(CASE WHEN payment_type = 'split' THEN total_amount END), 0) as split_total,
        COALESCE(SUM(cash_amount), 0) as cash_received,
        COALESCE(SUM(card_amount), 0) as card_received
      FROM invoices ${where}`,
      ...params
    );
    return result;
  } catch (error) {
    console.error('Sales summary error:', error);
    return { count: 0, total: 0, cash_total: 0, card_total: 0, split_total: 0, cash_received: 0, card_received: 0 };
  }
});

// ─── Barcode Generation ───────────────────────────────────────────────────────
ipcMain.handle('get-next-barcode-number', async () => {
  try {
    const db = await getDb();
    const row = await db.get(
      `SELECT barcode FROM retail_products WHERE barcode LIKE '2%' ORDER BY CAST(barcode AS INTEGER) DESC LIMIT 1`
    );
    let nextNum = 2000001;
    if (row) {
      const maxExisting = parseInt(row.barcode, 10);
      if (!isNaN(maxExisting)) nextNum = maxExisting + 1;
    }
    return { success: true, barcode: String(nextNum) };
  } catch (error) {
    console.error('Generate barcode error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Product Unit (Pack Breakdown) IPC Handlers ───────────────────────────────
ipcMain.handle('get-product-units', async () => {
  try {
    const db = await getDb();
    const rows = await db.all(`
      SELECT pu.*, 
        p.name as parent_name, p.barcode as parent_barcode,
        c.name as child_name, c.barcode as child_barcode
      FROM product_units pu
      JOIN retail_products p ON pu.parent_product_id = p.product_id
      JOIN retail_products c ON pu.child_product_id = c.product_id
    `);
    return rows;
  } catch (error) {
    console.error('Get product units error:', error);
    return [];
  }
});

ipcMain.handle('link-product-unit', async (event, { parent_product_id, child_product_id, conversion_factor }) => {
  try {
    const db = await getDb();
    await db.run(
      `INSERT INTO product_units (parent_product_id, child_product_id, conversion_factor)
       VALUES (?, ?, ?)`,
      parent_product_id, child_product_id, conversion_factor
    );
    return { success: true };
  } catch (error) {
    console.error('Link product unit error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('unlink-product-unit', async (event, unit_id) => {
  try {
    const db = await getDb();
    await db.run(`DELETE FROM product_units WHERE unit_id = ?`, unit_id);
    return { success: true };
  } catch (error) {
    console.error('Unlink product unit error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('breakdown-pack', async (event, child_product_id) => {
  try {
    const db = await getDb();
    const link = await db.get(
      `SELECT * FROM product_units WHERE child_product_id = ?`,
      child_product_id
    );
    if (!link) return { success: false, error: 'No pack link found for this product' };

    const parent = await db.get(
      `SELECT * FROM retail_products WHERE product_id = ?`,
      link.parent_product_id
    );
    if (!parent || parent.stock_qty < 1) {
      return { success: false, error: 'Parent pack is out of stock' };
    }

    await db.run('BEGIN TRANSACTION');
    try {
      await db.run(
        `UPDATE retail_products SET stock_qty = stock_qty - 1 WHERE product_id = ?`,
        link.parent_product_id
      );
      await db.run(
        `UPDATE retail_products SET stock_qty = stock_qty + ? WHERE product_id = ?`,
        link.conversion_factor,
        link.child_product_id
      );
      const uid = currentUser?.user_id || 1;
      await db.run(
        `INSERT INTO stock_logs (product_id, user_id, change_qty, reason)
         VALUES (?, ?, ?, 'breakdown')`,
        link.parent_product_id, uid, -1
      );
      await db.run(
        `INSERT INTO stock_logs (product_id, user_id, change_qty, reason)
         VALUES (?, ?, ?, 'breakdown')`,
        link.child_product_id, uid, link.conversion_factor
      );
      await db.run('COMMIT');
      return { success: true, conversion_factor: link.conversion_factor };
    } catch (err) {
      await db.run('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('Breakdown pack error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Service IPC Handlers ─────────────────────────────────────────────────────
ipcMain.handle('get-services', async (event) => {
  try {
    const db = await getDb();
    const rows = await db.all('SELECT * FROM shop_services');
    return rows;
  } catch (error) {
    console.error('Database error:', error);
    return [];
  }
});

ipcMain.handle('add-service', async (event, service) => {
  try {
    if (!hasPermission(currentUser, 'services')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const { service_name, base_price, is_variable_price } = service;
    const result = await db.run(
      `INSERT INTO shop_services (service_name, base_price, is_variable_price)
       VALUES (?, ?, ?)`,
      service_name,
      base_price,
      is_variable_price ? 1 : 0
    );
    return { success: true, id: result.lastID };
  } catch (error) {
    console.error('Add service error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('update-service', async (event, service) => {
  try {
    if (!hasPermission(currentUser, 'services')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const { service_id, service_name, base_price, is_variable_price } = service;
    await db.run(
      `UPDATE shop_services SET service_name = ?, base_price = ?, is_variable_price = ?
       WHERE service_id = ?`,
      service_name,
      base_price,
      is_variable_price ? 1 : 0,
      service_id
    );
    return { success: true };
  } catch (error) {
    console.error('Update service error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-service', async (event, service_id) => {
  try {
    if (!hasPermission(currentUser, 'services')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    await db.run(`DELETE FROM shop_services WHERE service_id = ?`, service_id);
    return { success: true };
  } catch (error) {
    console.error('Delete service error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Cash Session IPC Handlers ────────────────────────────────────────────────
ipcMain.handle('get-current-session', async () => {
  try {
    const db = await getDb();
    const session = await db.get(
      `SELECT * FROM cash_sessions WHERE status = 'open' ORDER BY session_id DESC LIMIT 1`
    );
    return session || null;
  } catch (error) {
    console.error('Get current session error:', error);
    return null;
  }
});

ipcMain.handle('open-session', async (event, { opening_balance }) => {
  try {
    if (!hasPermission(currentUser, 'sessions')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    // Close any existing open session first
    await db.run(
      `UPDATE cash_sessions SET status = 'closed', closing_time = CURRENT_TIMESTAMP
       WHERE status = 'open'`
    );
    const result = await db.run(
      `INSERT INTO cash_sessions (user_id, opening_balance) VALUES (?, ?)`,
      currentUser?.user_id || 1, opening_balance
    );
    const session = await db.get(
      `SELECT * FROM cash_sessions WHERE session_id = ?`, result.lastID
    );
    return { success: true, session };
  } catch (error) {
    console.error('Open session error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-session-summary', async (event, session_id) => {
  try {
    const db = await getDb();
    const session = await db.get(
      `SELECT * FROM cash_sessions WHERE session_id = ?`, session_id
    );
    if (!session) return { success: false, error: 'Session not found' };

    const cashTotal = await db.get(
      `SELECT COALESCE(SUM(cash_amount), 0) as total FROM invoices
       WHERE session_id = ? AND payment_type IN ('cash','split')`,
      session_id
    );
    const expensesTotal = await db.get(
      `SELECT COALESCE(SUM(amount), 0) as total FROM shop_expenses
       WHERE session_id = ?`,
      session_id
    );

    return {
      success: true,
      cash_sales: cashTotal.total,
      expenses: expensesTotal.total,
      expected_closing_balance: session.opening_balance + cashTotal.total - expensesTotal.total,
    };
  } catch (error) {
    console.error('Get session summary error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('close-session', async (event, { session_id, actual_closing_balance }) => {
  try {
    if (!hasPermission(currentUser, 'sessions')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const session = await db.get(
      `SELECT * FROM cash_sessions WHERE session_id = ?`, session_id
    );
    if (!session) return { success: false, error: 'Session not found' };

    const cashTotal = await db.get(
      `SELECT COALESCE(SUM(cash_amount), 0) as total FROM invoices
       WHERE session_id = ? AND payment_type IN ('cash','split')`,
      session_id
    );
    const expensesTotal = await db.get(
      `SELECT COALESCE(SUM(amount), 0) as total FROM shop_expenses
       WHERE session_id = ?`,
      session_id
    );

    const expected = session.opening_balance + cashTotal.total - expensesTotal.total;
    const discrepancy = expected - actual_closing_balance;

    await db.run(
      `UPDATE cash_sessions
       SET closing_time = CURRENT_TIMESTAMP,
           expected_closing_balance = ?,
           actual_closing_balance = ?,
           discrepancy = ?,
           status = 'closed'
       WHERE session_id = ?`,
      expected, actual_closing_balance, discrepancy, session_id
    );

    return { success: true, expected_closing_balance: expected, discrepancy };
  } catch (error) {
    console.error('Close session error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Expense CRUD ─────────────────────────────────────────────────────────────
ipcMain.handle('add-expense', async (event, expense) => {
  try {
    if (!hasPermission(currentUser, 'expenses')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const { title, category, amount, session_id } = expense;
    const result = await db.run(
      `INSERT INTO shop_expenses (title, category, amount, user_id, session_id)
       VALUES (?, ?, ?, ?, ?)`,
      title, category, amount, currentUser?.user_id || 1, session_id || null
    );
    return { success: true, id: result.lastID };
  } catch (error) {
    console.error('Add expense error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('update-expense', async (event, expense) => {
  try {
    if (!hasPermission(currentUser, 'expenses')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const { expense_id, title, category, amount } = expense;
    await db.run(
      `UPDATE shop_expenses SET title = ?, category = ?, amount = ? WHERE expense_id = ?`,
      title, category, amount, expense_id
    );
    return { success: true };
  } catch (error) {
    console.error('Update expense error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-expense', async (event, expense_id) => {
  try {
    if (!hasPermission(currentUser, 'expenses')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    await db.run(`DELETE FROM shop_expenses WHERE expense_id = ?`, expense_id);
    return { success: true };
  } catch (error) {
    console.error('Delete expense error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-expenses', async (event, { fromDate, toDate, session_id } = {}) => {
  try {
    const db = await getDb();
    const conditions = [];
    const params = [];
    if (fromDate) { conditions.push('date(logged_at) >= ?'); params.push(fromDate); }
    if (toDate) { conditions.push('date(logged_at) <= ?'); params.push(toDate); }
    if (session_id) { conditions.push('session_id = ?'); params.push(session_id); }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await db.all(
      `SELECT * FROM shop_expenses ${where} ORDER BY logged_at DESC`,
      ...params
    );
    return rows;
  } catch (error) {
    console.error('Get expenses error:', error);
    return [];
  }
});

// ─── P&L Report ───────────────────────────────────────────────────────────────
ipcMain.handle('get-pl-report', async (event, { fromDate, toDate } = {}) => {
  try {
    if (!hasPermission(currentUser, 'reports')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const dateFilter = [];
    const params = [];
    if (fromDate) { dateFilter.push('date(i.created_at) >= ?'); params.push(fromDate); }
    if (toDate) { dateFilter.push('date(i.created_at) <= ?'); params.push(toDate); }
    const having = dateFilter.length > 0 ? `AND ${dateFilter.join(' AND ')}` : '';

    const revenue = await db.get(
      `SELECT COALESCE(SUM(i.total_amount), 0) as total,
              COALESCE(SUM(i.cash_amount), 0) as cash,
              COALESCE(SUM(i.card_amount), 0) as card,
              COUNT(*) as count
       FROM invoices i WHERE 1=1 ${having}`,
      ...params
    );

    const cogsResult = await db.get(
      `SELECT COALESCE(SUM(ii.quantity * COALESCE(pb.cost_price, rp.cost_price)), 0) as total
       FROM invoice_items ii
       JOIN retail_products rp ON ii.product_id = rp.product_id
       JOIN invoices i ON ii.invoice_id = i.invoice_id
       LEFT JOIN product_batches pb ON ii.batch_id = pb.batch_id
       WHERE ii.product_id IS NOT NULL ${having}`,
      ...params
    );

    const expenseFilter = [];
    const expParams = [];
    if (fromDate) { expenseFilter.push('date(logged_at) >= ?'); expParams.push(fromDate); }
    if (toDate) { expenseFilter.push('date(logged_at) <= ?'); expParams.push(toDate); }
    const expWhere = expenseFilter.length > 0 ? `WHERE ${expenseFilter.join(' AND ')}` : '';

    const expenses = await db.get(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count FROM shop_expenses ${expWhere}`,
      ...expParams
    );

    // Daily breakdown for chart
    const dailyRevenue = await db.all(
      `SELECT date(created_at) as day, COALESCE(SUM(total_amount), 0) as amount
       FROM invoices i WHERE 1=1 ${having}
       GROUP BY date(created_at) ORDER BY day ASC`,
      ...params
    );

    const dailyExpenses = await db.all(
      `SELECT date(logged_at) as day, COALESCE(SUM(amount), 0) as amount
       FROM shop_expenses ${expWhere}
       GROUP BY date(logged_at) ORDER BY day ASC`,
      ...expParams
    );

    return {
      success: true,
      revenue: revenue.total,
      cashRevenue: revenue.cash,
      cardRevenue: revenue.card,
      invoiceCount: revenue.count,
      cogs: cogsResult.total,
      expenses: expenses.total,
      expenseCount: expenses.count,
      grossProfit: revenue.total - cogsResult.total,
      netProfit: revenue.total - cogsResult.total - expenses.total,
      dailyRevenue,
      dailyExpenses,
    };
  } catch (error) {
    console.error('P&L report error:', error);
      return { success: false, error: error.message };
    }
  }
);

// ─── Stock Summary Report ──────────────────────────────────────────────────────
ipcMain.handle('get-stock-summary-report', async (event, { fromDate, toDate } = {}) => {
  try {
    if (!hasPermission(currentUser, 'reports')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const params = [];
    let dateFilter = '';
    if (fromDate) { dateFilter = 'date(sl.logged_at) >= ?'; params.push(fromDate); }
    if (toDate) { dateFilter = dateFilter ? `${dateFilter} AND date(sl.logged_at) <= ?` : 'date(sl.logged_at) <= ?'; params.push(toDate); }

    const rows = await db.all(
      `WITH period_stock AS (
        SELECT
          product_id,
          SUM(change_qty) as total_change,
          SUM(CASE WHEN reason = 'new_stock' THEN change_qty ELSE 0 END) as received,
          SUM(CASE WHEN reason = 'sale' THEN change_qty ELSE 0 END) as sold,
          SUM(CASE WHEN reason = 'return' THEN change_qty ELSE 0 END) as returned,
          SUM(CASE WHEN reason IN ('damaged','adjustment','breakdown') THEN change_qty ELSE 0 END) as other
        FROM stock_logs sl
        WHERE ${dateFilter || '1=1'}
        GROUP BY product_id
      )
      SELECT
        rp.product_id,
        rp.barcode,
        rp.name,
        rp.stock_qty as available,
        COALESCE(rp.cost_price, 0) as cost_price,
        COALESCE(rp.retail_price, 0) as retail_price,
        COALESCE(rp.stock_qty - COALESCE(ps.total_change, 0), 0) as opening,
        COALESCE(ps.received, 0) as received,
        COALESCE(ABS(ps.sold), 0) as sold,
        COALESCE(ps.returned, 0) as returned,
        COALESCE(ps.other, 0) as other
      FROM retail_products rp
      LEFT JOIN period_stock ps ON rp.product_id = ps.product_id
      WHERE rp.stock_qty > 0 OR ps.total_change IS NOT NULL
      ORDER BY rp.name ASC`,
      ...params
    );
    return { success: true, items: rows };
  } catch (error) {
    console.error('Stock summary report error:', error);
    return { success: false, error: error.message };
  }
});

// ─── COGS Detail (product-level cost breakdown) ────────────────────────────────
ipcMain.handle('get-cogs-detail', async (event, { fromDate, toDate } = {}) => {
  try {
    if (!hasPermission(currentUser, 'reports')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const conditions = [];
    const params = [];
    if (fromDate) { conditions.push('date(i.created_at) >= ?'); params.push(fromDate); }
    if (toDate) { conditions.push('date(i.created_at) <= ?'); params.push(toDate); }
    const where = conditions.length > 0 ? `AND ${conditions.join(' AND ')}` : '';

    const rows = await db.all(
      `SELECT rp.name, SUM(ii.quantity) as qty,
              COALESCE(AVG(pb.cost_price), rp.cost_price) as cost_price,
              SUM(ii.quantity * COALESCE(pb.cost_price, rp.cost_price)) as total_cost
       FROM invoice_items ii
       JOIN retail_products rp ON ii.product_id = rp.product_id
       JOIN invoices i ON ii.invoice_id = i.invoice_id
       LEFT JOIN product_batches pb ON ii.batch_id = pb.batch_id
       WHERE ii.product_id IS NOT NULL ${where}
       GROUP BY rp.product_id
       ORDER BY total_cost DESC`,
      ...params
    );
    return { success: true, items: rows };
  } catch (error) {
    console.error('COGS detail error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Session Reports ──────────────────────────────────────────────────────────
ipcMain.handle('get-all-sessions', async () => {
  try {
    const db = await getDb();
    const rows = await db.all(`
      SELECT
        cs.*,
        (SELECT COALESCE(SUM(cash_amount), 0) FROM invoices WHERE session_id = cs.session_id AND payment_type IN ('cash','split')) as cash_sales,
        (SELECT COALESCE(SUM(amount), 0) FROM shop_expenses WHERE session_id = cs.session_id) as expenses
      FROM cash_sessions cs
      ORDER BY cs.session_id DESC
    `);
    return rows;
  } catch (error) {
    console.error('Get all sessions error:', error);
    return [];
  }
});

ipcMain.handle('get-session-detail', async (event, session_id) => {
  try {
    const db = await getDb();
    const invoices = await db.all(
      `SELECT * FROM invoices WHERE session_id = ? ORDER BY created_at DESC`,
      session_id
    );
    const expenses = await db.all(
      `SELECT * FROM shop_expenses WHERE session_id = ? ORDER BY logged_at DESC`,
      session_id
    );
    const invoiceItems = invoices.length > 0
      ? await db.all(
          `SELECT ii.*, rp.name as product_name, ss.service_name
           FROM invoice_items ii
           LEFT JOIN retail_products rp ON ii.product_id = rp.product_id
           LEFT JOIN shop_services ss ON ii.service_id = ss.service_id
           WHERE ii.invoice_id IN (${invoices.map(() => '?').join(',')})`,
          ...invoices.map(i => i.invoice_id)
        )
      : [];
    return { success: true, invoices, expenses, invoiceItems };
  } catch (error) {
    console.error('Get session detail error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Product Batch IPC Handlers ───────────────────────────────────────────────
ipcMain.handle('get-all-batch-prices', async () => {
  try {
    const db = await getDb();
    const rows = await db.all(
      `SELECT product_id, selling_price, batch_id, current_qty
       FROM product_batches WHERE current_qty > 0
       ORDER BY product_id, selling_price ASC`
    );
    return rows;
  } catch (error) {
    console.error('Get all batch prices error:', error);
    return [];
  }
});

ipcMain.handle('get-product-batches', async (event, product_id) => {
  try {
    const db = await getDb();
    const rows = await db.all(
      `SELECT * FROM product_batches WHERE product_id = ? AND current_qty > 0 ORDER BY created_at ASC`,
      product_id
    );
    return rows;
  } catch (error) {
    console.error('Get product batches error:', error);
    return [];
  }
});

ipcMain.handle('get-product-batch-summary', async (event, product_id) => {
  try {
    const db = await getDb();
    const batches = await db.all(
      `SELECT selling_price, SUM(current_qty) as total_qty
       FROM product_batches WHERE product_id = ? AND current_qty > 0
       GROUP BY selling_price ORDER BY selling_price ASC`,
      product_id
    );
    return batches;
  } catch (error) {
    console.error('Get product batch summary error:', error);
    return [];
  }
});

ipcMain.handle('update-grn-item-prices', async (event, { grn_item_id, unit_cost, selling_price }) => {
  try {
    if (!hasPermission(currentUser, 'grn')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    await db.run('BEGIN TRANSACTION');
    try {
      await db.run(
        `UPDATE grn_items SET unit_cost = ?, selling_price = ? WHERE grn_item_id = ?`,
        unit_cost, selling_price, grn_item_id
      );

      const item = await db.get(
        `SELECT gi.product_id, gi.received_qty, gi.unit_cost, gi.selling_price, gi.grn_id
         FROM grn_items gi WHERE gi.grn_item_id = ?`, grn_item_id
      );
      if (!item) throw new Error('GRN item not found');

      await db.run(
        `UPDATE product_batches
         SET cost_price = ?, selling_price = ?
         WHERE product_id = ? AND grn_id = ?`,
        unit_cost, selling_price, item.product_id, item.grn_id
      );

      await db.run('COMMIT');
      return { success: true };
    } catch (err) {
      await db.run('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('Update GRN item prices error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Invoice IPC Handlers ─────────────────────────────────────────────────────
ipcMain.handle('create-invoice', async (event, { items, subtotal, total_amount, payment_type, cash_amount, card_amount, session_id, discount_amount = 0 }) => {
  try {
    if (!hasPermission(currentUser, 'pos')) return { success: false, error: 'Permission denied' };
    const db = await getDb();

    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await db.get(
      `SELECT COUNT(*) as count FROM invoices WHERE invoice_number LIKE ?`,
      `INV-${dateStr}-%`
    );
    const seq = String((count?.count || 0) + 1).padStart(3, '0');
    const invoiceNumber = `INV-${dateStr}-${seq}`;

    await db.run('BEGIN TRANSACTION');

    try {
      const result = await db.run(
        `INSERT INTO invoices (invoice_number, user_id, subtotal, discount_amount, total_amount, payment_type, cash_amount, card_amount, session_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        invoiceNumber, currentUser?.user_id || 1, subtotal, discount_amount, total_amount, payment_type, cash_amount || 0, card_amount || 0, session_id || null
      );
      const invoiceId = result.lastID;

      for (const item of items) {
        const batchId = item.batchId || null;

        await db.run(
          `INSERT INTO invoice_items (invoice_id, product_id, service_id, quantity, unit_price, total_price, batch_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          invoiceId,
          item.productId || null,
          item.serviceId || null,
          item.quantity,
          item.unitPrice,
          item.total,
          batchId
        );

        if (item.productId) {
          // Deduct from the specific batch if provided
          if (batchId) {
            await db.run(
              `UPDATE product_batches SET current_qty = current_qty - ? WHERE batch_id = ? AND current_qty >= ?`,
              item.quantity, batchId, item.quantity
            );
          } else {
            // Fallback: deduct from oldest batch (FIFO)
            const oldestBatch = await db.get(
              `SELECT batch_id, current_qty FROM product_batches
               WHERE product_id = ? AND current_qty > 0 ORDER BY created_at ASC LIMIT 1`,
              item.productId
            );
            if (oldestBatch) {
              const deduct = Math.min(item.quantity, oldestBatch.current_qty);
              await db.run(
                `UPDATE product_batches SET current_qty = current_qty - ? WHERE batch_id = ?`,
                deduct, oldestBatch.batch_id
              );
            }
          }

          await db.run(
            `UPDATE retail_products SET stock_qty = MAX(0, stock_qty - ?) WHERE product_id = ?`,
            item.quantity,
            item.productId
          );
          await db.run(
            `INSERT INTO stock_logs (product_id, user_id, change_qty, reason)
             VALUES (?, ?, ?, 'sale')`,
            item.productId,
            currentUser?.user_id || 1,
            -item.quantity
          );
        }
      }

      await db.run('COMMIT');

      const invoice = await db.get(`SELECT * FROM invoices WHERE invoice_id = ?`, invoiceId);

      return { success: true, invoice, invoiceNumber };
    } catch (err) {
      await db.run('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('Create invoice error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('create-return', async (event, { originalInvoiceId, items, refundAmount, refundSubtotal, refundCash, refundCard, session_id }) => {
  try {
    if (!hasPermission(currentUser, 'pos:return')) return { success: false, error: 'Permission denied' };
    const db = await getDb();

    const original = await db.get(`SELECT * FROM invoices WHERE invoice_id = ?`, originalInvoiceId);
    if (!original) return { success: false, error: 'Original invoice not found' };
    if (original.return_for_invoice_id) return { success: false, error: 'Cannot return a return invoice' };

    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await db.get(
      `SELECT COUNT(*) as count FROM invoices WHERE invoice_number LIKE ?`,
      `RTN-${dateStr}-%`
    );
    const seq = String((count?.count || 0) + 1).padStart(3, '0');
    const returnNumber = `RTN-${dateStr}-${seq}`;

    await db.run('BEGIN TRANSACTION');
    try {
      const result = await db.run(
        `INSERT INTO invoices (invoice_number, user_id, subtotal, discount_amount, total_amount, payment_type, cash_amount, card_amount, session_id, return_for_invoice_id)
         VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
        returnNumber, currentUser?.user_id || 1, refundSubtotal || refundAmount, -refundAmount,
        refundCard && refundCash ? 'split' : refundCash ? 'cash' : 'card',
        -(refundCash || 0), -(refundCard || 0), session_id || null, originalInvoiceId
      );
      const returnId = result.lastID;

      for (const item of items) {
        const batchId = item.batchId || null;

        await db.run(
          `INSERT INTO invoice_items (invoice_id, product_id, service_id, quantity, unit_price, total_price, batch_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          returnId,
          item.productId || null,
          item.serviceId || null,
          -item.quantity,
          item.unitPrice,
          -item.total,
          batchId
        );

        if (item.productId) {
          // Restore stock to the original batch if known
          if (batchId) {
            await db.run(
              `UPDATE product_batches SET current_qty = current_qty + ? WHERE batch_id = ?`,
              item.quantity, batchId
            );
          } else {
            // Fallback: restore to the most recent batch for this product
            const latestBatch = await db.get(
              `SELECT batch_id FROM product_batches
               WHERE product_id = ? ORDER BY created_at DESC LIMIT 1`,
              item.productId
            );
            if (latestBatch) {
              await db.run(
                `UPDATE product_batches SET current_qty = current_qty + ? WHERE batch_id = ?`,
                item.quantity, latestBatch.batch_id
              );
            }
          }

          await db.run(
            `UPDATE retail_products SET stock_qty = stock_qty + ? WHERE product_id = ?`,
            item.quantity,
            item.productId
          );
          await db.run(
            `INSERT INTO stock_logs (product_id, user_id, change_qty, reason)
             VALUES (?, ?, ?, 'return')`,
            item.productId,
            currentUser?.user_id || 1,
            item.quantity
          );
        }
      }

      await db.run('COMMIT');

      const returnInvoice = await db.get(`SELECT * FROM invoices WHERE invoice_id = ?`, returnId);

      return { success: true, invoice: returnInvoice, returnNumber };
    } catch (err) {
      await db.run('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('Create return error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-invoice', async (event, invoiceId) => {
  try {
    const db = await getDb();
    const invoice = await db.get(`SELECT * FROM invoices WHERE invoice_id = ?`, invoiceId);
    if (!invoice) return { success: false, error: 'Invoice not found' };
    const items = await db.all(
      `SELECT ii.*, rp.name as product_name, ss.service_name
       FROM invoice_items ii
       LEFT JOIN retail_products rp ON ii.product_id = rp.product_id
       LEFT JOIN shop_services ss ON ii.service_id = ss.service_id
       WHERE ii.invoice_id = ?`,
      invoiceId
    );
    const returns = await db.all(
      `SELECT invoice_id, invoice_number, total_amount, created_at
       FROM invoices WHERE return_for_invoice_id = ?`,
      invoiceId
    );
    return { success: true, invoice, items, returns };
  } catch (error) {
    console.error('Get invoice error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('search-invoices', async (event, { search, paymentType, fromDate, toDate, page = 1, limit = 50 }) => {
  try {
    const db = await getDb();
    const conditions = [];
    const params = [];

    if (search) {
      conditions.push(`(i.invoice_number LIKE ? OR rp.name LIKE ? OR ss.service_name LIKE ?)`);
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (paymentType) {
      conditions.push(`i.payment_type = ?`);
      params.push(paymentType);
    }
    if (fromDate) {
      conditions.push(`date(i.created_at) >= ?`);
      params.push(fromDate);
    }
    if (toDate) {
      conditions.push(`date(i.created_at) <= ?`);
      params.push(toDate);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const countResult = await db.get(
      `SELECT COUNT(DISTINCT i.invoice_id) as total
       FROM invoices i
       LEFT JOIN invoice_items ii ON i.invoice_id = ii.invoice_id
       LEFT JOIN retail_products rp ON ii.product_id = rp.product_id
       LEFT JOIN shop_services ss ON ii.service_id = ss.service_id
       ${where}`,
      ...params
    );

    const invoices = await db.all(
      `SELECT DISTINCT i.* FROM invoices i
       LEFT JOIN invoice_items ii ON i.invoice_id = ii.invoice_id
       LEFT JOIN retail_products rp ON ii.product_id = rp.product_id
       LEFT JOIN shop_services ss ON ii.service_id = ss.service_id
       ${where}
       ORDER BY i.created_at DESC
       LIMIT ? OFFSET ?`,
      ...params, limit, offset
    );

    // Attach return info for each invoice
    if (invoices.length > 0) {
      const ids = invoices.map(i => i.invoice_id);
      const returns = await db.all(
        `SELECT return_for_invoice_id, invoice_number, total_amount, created_at
         FROM invoices WHERE return_for_invoice_id IN (${ids.map(() => '?').join(',')})`,
        ...ids
      );
      const returnMap = {};
      for (const r of returns) {
        if (!returnMap[r.return_for_invoice_id]) returnMap[r.return_for_invoice_id] = [];
        returnMap[r.return_for_invoice_id].push(r);
      }
      for (const inv of invoices) {
        inv.returns = returnMap[inv.invoice_id] || [];
      }
    }

    return { success: true, invoices, total: countResult.total, page, limit };
  } catch (error) {
    console.error('Search invoices error:', error);
    return { success: false, error: error.message, invoices: [], total: 0 };
  }
});

// ─── Supplier IPC Handlers ────────────────────────────────────────────────────
ipcMain.handle('get-suppliers', async () => {
  try {
    const db = await getDb();
    return await db.all('SELECT * FROM suppliers ORDER BY name ASC');
  } catch (error) {
    console.error('Get suppliers error:', error);
    return [];
  }
});

ipcMain.handle('add-supplier', async (event, supplier) => {
  try {
    const db = await getDb();
    const { name, contact_person, phone, email, address } = supplier;
    const result = await db.run(
      `INSERT INTO suppliers (name, contact_person, phone, email, address) VALUES (?, ?, ?, ?, ?)`,
      name, contact_person || null, phone || null, email || null, address || null
    );
    return { success: true, id: result.lastID };
  } catch (error) {
    console.error('Add supplier error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('update-supplier', async (event, supplier) => {
  try {
    const db = await getDb();
    const { supplier_id, name, contact_person, phone, email, address } = supplier;
    await db.run(
      `UPDATE suppliers SET name = ?, contact_person = ?, phone = ?, email = ?, address = ? WHERE supplier_id = ?`,
      name, contact_person || null, phone || null, email || null, address || null, supplier_id
    );
    return { success: true };
  } catch (error) {
    console.error('Update supplier error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-supplier', async (event, supplier_id) => {
  try {
    const db = await getDb();
    await db.run(`DELETE FROM suppliers WHERE supplier_id = ?`, supplier_id);
    return { success: true };
  } catch (error) {
    console.error('Delete supplier error:', error);
    return { success: false, error: error.message };
  }
});

// ─── GRN IPC Handlers ─────────────────────────────────────────────────────────
ipcMain.handle('get-grns', async () => {
  try {
    const db = await getDb();
    const rows = await db.all(`
      SELECT g.*, s.name as supplier_name,
        (SELECT COUNT(*) FROM grn_items WHERE grn_id = g.grn_id) as item_count,
        (SELECT COALESCE(SUM(received_qty * unit_cost), 0) FROM grn_items WHERE grn_id = g.grn_id) as total_cost
      FROM grn g
      LEFT JOIN suppliers s ON g.supplier_id = s.supplier_id
      ORDER BY g.received_at DESC
    `);
    return rows;
  } catch (error) {
    console.error('Get GRNs error:', error);
    return [];
  }
});

ipcMain.handle('get-grn-detail', async (event, grn_id) => {
  try {
    const db = await getDb();
    const grn = await db.get(`
      SELECT g.*, s.name as supplier_name
      FROM grn g
      LEFT JOIN suppliers s ON g.supplier_id = s.supplier_id
      WHERE g.grn_id = ?
    `, grn_id);
    if (!grn) return { success: false, error: 'GRN not found' };
    const items = await db.all(`
      SELECT gi.*, rp.name as product_name, rp.barcode as product_barcode
      FROM grn_items gi
      JOIN retail_products rp ON gi.product_id = rp.product_id
      WHERE gi.grn_id = ?
    `, grn_id);
    // Map selling_price (may be null for older GRNs)
    for (const item of items) {
      if (item.selling_price == null) item.selling_price = item.unit_cost;
    }
    return { success: true, grn, items };
  } catch (error) {
    console.error('Get GRN detail error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('create-grn', async (event, { supplier_id, invoice_ref, notes, items }) => {
  try {
    if (!hasPermission(currentUser, 'grn')) return { success: false, error: 'Permission denied' };
    const db = await getDb();

    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await db.get(
      `SELECT COUNT(*) as count FROM grn WHERE grn_number LIKE ?`,
      `GRN-${dateStr}-%`
    );
    const seq = String((count?.count || 0) + 1).padStart(3, '0');
    const grnNumber = `GRN-${dateStr}-${seq}`;

    await db.run('BEGIN TRANSACTION');
    try {
      const result = await db.run(
        `INSERT INTO grn (grn_number, supplier_id, invoice_ref, user_id, notes)
         VALUES (?, ?, ?, ?, ?)`,
        grnNumber, supplier_id || null, invoice_ref || null, currentUser?.user_id || 1, notes || null
      );
      const grnId = result.lastID;

      for (const item of items) {
        await db.run(
          `INSERT INTO grn_items (grn_id, product_id, ordered_qty, received_qty, damaged_qty, unit_cost, selling_price)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          grnId, item.product_id, item.ordered_qty, item.received_qty, item.damaged_qty || 0, item.unit_cost, item.selling_price || item.unit_cost
        );

        // If the product already has stock but no batches yet, create a legacy batch for it
        const existingBatchCount = await db.get(
          `SELECT COUNT(*) as cnt FROM product_batches WHERE product_id = ?`, item.product_id
        );
        if (existingBatchCount.cnt === 0) {
          const prod = await db.get(
            `SELECT stock_qty, cost_price, retail_price FROM retail_products WHERE product_id = ?`, item.product_id
          );
          if (prod && prod.stock_qty > 0) {
            await db.run(
              `INSERT INTO product_batches (product_id, grn_id, cost_price, selling_price, initial_qty, current_qty)
               VALUES (?, NULL, ?, ?, ?, ?)`,
              item.product_id, prod.cost_price, prod.retail_price, prod.stock_qty, prod.stock_qty
            );
          }
        }

        // Create a new batch for the received items
        await db.run(
          `INSERT INTO product_batches (product_id, grn_id, cost_price, selling_price, initial_qty, current_qty)
           VALUES (?, ?, ?, ?, ?, ?)`,
          item.product_id, grnId, item.unit_cost, item.selling_price || item.unit_cost, item.received_qty, item.received_qty
        );

        // Update aggregate stock_qty on retail_products (quick lookup cache)
        await db.run(
          `UPDATE retail_products SET stock_qty = stock_qty + ? WHERE product_id = ?`,
          item.received_qty, item.product_id
        );

        await db.run(
          `INSERT INTO stock_logs (product_id, user_id, change_qty, reason)
           VALUES (?, ?, ?, 'new_stock')`,
          item.product_id, currentUser?.user_id || 1, item.received_qty
        );
      }

      await db.run('COMMIT');

      const grn = await db.get(`SELECT * FROM grn WHERE grn_id = ?`, grnId);
      return { success: true, grn, grnNumber };
    } catch (err) {
      await db.run('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('Create GRN error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Auth IPC Handlers ──────────────────────────────────────────────────────────
ipcMain.handle('login', async (event, { username, password }) => {
  try {
    const db = await getDb();
    const user = await db.get(
      `SELECT * FROM users WHERE username = ?`,
      username
    );
    if (!user) {
      return { success: false, error: 'Invalid username or password' };
    }
    const valid = bcrypt.compareSync(password, user.password_hash);
    if (!valid) {
      return { success: false, error: 'Invalid username or password' };
    }
    let permissions = [];
    try { permissions = user.permissions ? JSON.parse(user.permissions) : getDefaultPermissions(user.role); } catch { permissions = getDefaultPermissions(user.role); }
    currentUser = {
      user_id: user.user_id,
      username: user.username,
      role: user.role,
      permissions,
    };
    return { success: true, user: currentUser };
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('logout', async () => {
  currentUser = null;
  return { success: true };
});

ipcMain.handle('get-current-user', async () => {
  return currentUser;
});

ipcMain.handle('create-user', async (event, { username, password, role, permissions }) => {
  try {
    if (!hasPermission(currentUser, 'users')) {
      return { success: false, error: 'Only managers can create users' };
    }
    const db = await getDb();
    const existing = await db.get(`SELECT user_id FROM users WHERE username = ?`, username);
    if (existing) {
      return { success: false, error: 'Username already exists' };
    }
    const hash = bcrypt.hashSync(password, 10);
    const perms = permissions ? JSON.stringify(permissions) : JSON.stringify(getDefaultPermissions(role || 'cashier'));
    const result = await db.run(
      `INSERT INTO users (username, password_hash, role, permissions) VALUES (?, ?, ?, ?)`,
      username, hash, role || 'cashier', perms
    );
    return { success: true, user_id: result.lastID };
  } catch (error) {
    console.error('Create user error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-all-users', async () => {
  try {
    if (!hasPermission(currentUser, 'users')) return [];
    const db = await getDb();
    const users = await db.all(
      `SELECT user_id, username, role, permissions FROM users ORDER BY username ASC`
    );
    return users.map(u => ({
      ...u,
      permissions: u.permissions ? (() => { try { return JSON.parse(u.permissions); } catch { return getDefaultPermissions(u.role); } })() : getDefaultPermissions(u.role),
    }));
  } catch (error) {
    console.error('Get users error:', error);
    return [];
  }
});

ipcMain.handle('update-user', async (event, { user_id, username, role, permissions, newPassword }) => {
  try {
    if (!hasPermission(currentUser, 'users')) {
      return { success: false, error: 'Only managers can update users' };
    }
    const db = await getDb();
    const sets = [];
    const params = [];
    if (username !== undefined) { sets.push('username = ?'); params.push(username); }
    if (role !== undefined) { sets.push('role = ?'); params.push(role); }
    if (permissions !== undefined) { sets.push('permissions = ?'); params.push(JSON.stringify(permissions)); }
    if (newPassword) {
      const hash = bcrypt.hashSync(newPassword, 10);
      sets.push('password_hash = ?');
      params.push(hash);
    }
    if (sets.length === 0) return { success: false, error: 'Nothing to update' };
    params.push(user_id);
    await db.run(`UPDATE users SET ${sets.join(', ')} WHERE user_id = ?`, ...params);
    return { success: true };
  } catch (error) {
    console.error('Update user error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-user', async (event, user_id) => {
  try {
    if (!hasPermission(currentUser, 'users')) {
      return { success: false, error: 'Only managers can delete users' };
    }
    if (user_id === currentUser.user_id) {
      return { success: false, error: 'Cannot delete yourself' };
    }
    const db = await getDb();
    await db.run(`DELETE FROM users WHERE user_id = ?`, user_id);
    return { success: true };
  } catch (error) {
    console.error('Delete user error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('change-password', async (event, { username, newPassword }) => {
  try {
    if (!hasPermission(currentUser, 'users')) {
      return { success: false, error: 'Only managers can change passwords' };
    }
    const db = await getDb();
    const hash = bcrypt.hashSync(newPassword, 10);
    await db.run(
      `UPDATE users SET password_hash = ? WHERE username = ?`,
      hash, username
    );
    return { success: true };
  } catch (error) {
    console.error('Change password error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Bulk Import ────────────────────────────────────────────────────────────────
ipcMain.handle('bulk-import-products', async (event, products) => {
  try {
    if (!hasPermission(currentUser, 'inventory')) return { success: false, error: 'Permission denied' };
    const db = await getDb();
    const inserted = [];
    await db.run('BEGIN TRANSACTION');
    try {
      for (const p of products) {
        const result = await db.run(
          `INSERT INTO retail_products (barcode, name, cost_price, retail_price, stock_qty, min_stock_level)
           VALUES (?, ?, ?, ?, ?, ?)`,
          p.barcode, p.name, p.cost_price, p.retail_price, p.stock_qty, p.min_stock_level
        );
        inserted.push({ product_id: result.lastID, ...p });
      }
      await db.run('COMMIT');
      return { success: true, count: inserted.length };
    } catch (err) {
      await db.run('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('Bulk import error:', error);
    return { success: false, error: error.message };
  }
});

// ─── CSV Export ────────────────────────────────────────────────────────────────
ipcMain.handle('export-csv', async (event, { filename, content }) => {
  try {
    if (!hasPermission(currentUser, 'inventory')) return { success: false, error: 'Permission denied' };
    const desktop = path.join(app.getPath('desktop'), filename);
    let filePath = desktop;
    let counter = 1;
    while (fs.existsSync(filePath)) {
      const ext = path.extname(filename);
      const base = path.basename(filename, ext);
      filePath = path.join(app.getPath('desktop'), `${base}_${counter}${ext}`);
      counter++;
    }
    fs.writeFileSync(filePath, content, 'utf-8');
    return { success: true, filePath };
  } catch (error) {
    console.error('Export CSV error:', error);
    return { success: false, error: error.message };
  }
});

// ─── Printer IPC Handlers ──────────────────────────────────────────────────────
ipcMain.handle('list-printers', async () => {
  return listPrinters();
});

ipcMain.handle('print-raw', async (event, { printerName, buffer }) => {
  try {
    await printRaw(printerName, new Uint8Array(buffer));
    return { success: true };
  } catch (error) {
    console.error('Print error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('print-test-page', async (event, printerName) => {
  try {
    await printTestPage(printerName);
    return { success: true };
  } catch (error) {
    console.error('Test print error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('open-cash-drawer', async (event, printerName) => {
  try {
    const drawerBytes = new Uint8Array([0x1B, 0x70, 0x00, 0x32, 0xFF]);
    await printRaw(printerName, drawerBytes);
    return { success: true };
  } catch (error) {
    console.error('Cash drawer error:', error);
    return { success: false, error: error.message };
  }
});
