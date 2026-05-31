const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  ping: () => ipcRenderer.invoke('ping'),
  getProducts: () => ipcRenderer.invoke('get-products'),
  addProduct: (product) => ipcRenderer.invoke('add-product', product),
  updateProduct: (product) => ipcRenderer.invoke('update-product', product),
  deleteProduct: (productId) => ipcRenderer.invoke('delete-product', productId),
  getServices: () => ipcRenderer.invoke('get-services'),
  addService: (service) => ipcRenderer.invoke('add-service', service),
  updateService: (service) => ipcRenderer.invoke('update-service', service),
  deleteService: (serviceId) => ipcRenderer.invoke('delete-service', serviceId),
  createInvoice: (data) => ipcRenderer.invoke('create-invoice', data),
  createReturn: (data) => ipcRenderer.invoke('create-return', data),
  getInvoice: (invoiceId) => ipcRenderer.invoke('get-invoice', invoiceId),
  searchInvoices: (filters) => ipcRenderer.invoke('search-invoices', filters),
  getProductUnits: () => ipcRenderer.invoke('get-product-units'),
  linkProductUnit: (data) => ipcRenderer.invoke('link-product-unit', data),
  unlinkProductUnit: (unitId) => ipcRenderer.invoke('unlink-product-unit', unitId),
  breakdownPack: (childProductId) => ipcRenderer.invoke('breakdown-pack', childProductId),

  // Barcode generation
  getNextBarcodeNumber: () => ipcRenderer.invoke('get-next-barcode-number'),

  // Dashboard
  getDashboardStats: () => ipcRenderer.invoke('get-dashboard-stats'),
  getLowStockProducts: () => ipcRenderer.invoke('get-low-stock-products'),
  getRecentTransactions: () => ipcRenderer.invoke('get-recent-transactions'),
  getSalesSummary: (filters) => ipcRenderer.invoke('get-sales-summary', filters),

  // Expenses
  addExpense: (expense) => ipcRenderer.invoke('add-expense', expense),
  updateExpense: (expense) => ipcRenderer.invoke('update-expense', expense),
  deleteExpense: (expenseId) => ipcRenderer.invoke('delete-expense', expenseId),
  getExpenses: (filters) => ipcRenderer.invoke('get-expenses', filters),

  // P&L Report
  getPlReport: (filters) => ipcRenderer.invoke('get-pl-report', filters),
  getCogsDetail: (filters) => ipcRenderer.invoke('get-cogs-detail', filters),

  // Stock Summary Report
  getStockSummaryReport: (filters) => ipcRenderer.invoke('get-stock-summary-report', filters),

  // Cash Sessions
  getCurrentSession: () => ipcRenderer.invoke('get-current-session'),
  openSession: (data) => ipcRenderer.invoke('open-session', data),
  getSessionSummary: (sessionId) => ipcRenderer.invoke('get-session-summary', sessionId),
  closeSession: (data) => ipcRenderer.invoke('close-session', data),

  // Session Reports
  getAllSessions: () => ipcRenderer.invoke('get-all-sessions'),
  getSessionDetail: (sessionId) => ipcRenderer.invoke('get-session-detail', sessionId),

  // Suppliers
  getSuppliers: () => ipcRenderer.invoke('get-suppliers'),
  addSupplier: (supplier) => ipcRenderer.invoke('add-supplier', supplier),
  updateSupplier: (supplier) => ipcRenderer.invoke('update-supplier', supplier),
  deleteSupplier: (supplierId) => ipcRenderer.invoke('delete-supplier', supplierId),

  // GRN
  getGrns: () => ipcRenderer.invoke('get-grns'),
  getGrnDetail: (grnId) => ipcRenderer.invoke('get-grn-detail', grnId),
  createGrn: (data) => ipcRenderer.invoke('create-grn', data),
  updateGrnItemPrices: (data) => ipcRenderer.invoke('update-grn-item-prices', data),

  // Product Batches
  getAllBatchPrices: () => ipcRenderer.invoke('get-all-batch-prices'),
  getProductBatches: (productId) => ipcRenderer.invoke('get-product-batches', productId),
  getProductBatchSummary: (productId) => ipcRenderer.invoke('get-product-batch-summary', productId),

  // Auth
  login: (credentials) => ipcRenderer.invoke('login', credentials),
  logout: () => ipcRenderer.invoke('logout'),
  getCurrentUser: () => ipcRenderer.invoke('get-current-user'),
  createUser: (data) => ipcRenderer.invoke('create-user', data),
  updateUser: (data) => ipcRenderer.invoke('update-user', data),
  deleteUser: (userId) => ipcRenderer.invoke('delete-user', userId),
  getAllUsers: () => ipcRenderer.invoke('get-all-users'),
  changePassword: (data) => ipcRenderer.invoke('change-password', data),

  // Bulk Import
  bulkImportProducts: (products) => ipcRenderer.invoke('bulk-import-products', products),
  // CSV Export
  exportCsv: (data) => ipcRenderer.invoke('export-csv', data),

  // Printer
  listPrinters: () => ipcRenderer.invoke('list-printers'),
  printRaw: (data) => ipcRenderer.invoke('print-raw', data),
  printTestPage: (printerName) => ipcRenderer.invoke('print-test-page', printerName),
  openCashDrawer: (printerName) => ipcRenderer.invoke('open-cash-drawer', printerName),
});
