# Bookshop POS System - Multi-Price & Batch Management Specification
This document details the software strategies and database schema modifications required to handle identical items (same ISBN/Barcode) with varying physical retail prices simultaneously.

## 1. Two Industry-Standard Approaches
Depending on how your bookshop operates, you can choose one of two approaches to implement in your code layout.

### Approach A: The Batch Tracking System (Recommended)
Instead of treating inventory as a single number, the database tracks books in separate Batches mapped to their respective GRN arrivals.

How it works: When a book arrives with a new price, it creates a new batch. Both the old batch (Price: Rs. 450) and the new batch (Price: Rs. 500) coexist in the system.

The POS Logic: When the cashier scans the barcode, the system detects multiple active prices for that single ISBN. A quick layout pop-up prompts the cashier: "Which price is printed on this copy?" The cashier taps the matching price, and the cart logs the correct sale while deducting stock from the correct batch.

### Approach B: The Repriced Label Strategy (Operational)
The bookshop enforces a policy that all books on the shelf must match the newest price template.

How it works: When the GRN is posted with a higher price, the system automatically prints barcode/price stickers for the existing old stock.

The POS Logic: Staff stick the new price label over the old printed price on the back cover. The POS database maintains a single price record, eliminating confusion at the checkout register.

## 2. Database Schema Refactoring for Batch Tracking
To implement Approach A (Batch Tracking), you must separate the book details from its inventory parameters. The main books table stores static information (ISBN, Title, Author), while a new book_batches table stores prices and quantities.

+------------------+          +-----------------------+
|   books Table    |          |  book_batches Table   |
|------------------|          |-----------------------|
| id (PK)          | 1 ------ | id (PK)               |
| isbn (978955...) |          | book_id (FK)          |
| title            |          | grn_id (FK)           |
| author           |          | cost_price            |
+------------------+          | selling_price <-------|-- Multiple distinct prices
                              | stock_qty             |   can coexist per book_id
                              +-----------------------+
### Refactored Table: books
SQL
CREATE TABLE books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    isbn TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    author TEXT,
    category TEXT
);
### New Table: book_batches
SQL
CREATE TABLE book_batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    grn_id INTEGER NOT NULL,               -- Links directly to the GRN it arrived in
    cost_price REAL NOT NULL,              -- What you paid for this specific batch
    selling_price REAL NOT NULL,           -- The price printed on this batch
    initial_qty INTEGER NOT NULL,          -- Quantity originally received
    current_qty INTEGER NOT NULL DEFAULT 0,-- Decrements as sales happen
    FOREIGN KEY(book_id) REFERENCES books(id),
    FOREIGN KEY(grn_id) REFERENCES grn_master(id)
);
### Refactored Table: sale_items
Your sales transaction rows must link directly to the specific batch to ensure proper revenue tracking and stock deduction.

SQL
CREATE TABLE sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER NOT NULL,
    batch_id INTEGER NOT NULL,             -- Links to book_batches instead of books
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    subtotal REAL NOT NULL,
    FOREIGN KEY(sale_id) REFERENCES sales(id) ON DELETE CASCADE,
    FOREIGN KEY(batch_id) REFERENCES book_batches(id)
);
## 3. Frontend UI/UX Checkout Logic (React Layer)
When executing checkout tasks in React, handle the barcode parsing loop using the following logical state flow:

JavaScript
// Step 1: Cashier scans a barcode (e.g., '9789553023110')
const handleBarcodeScan = async (scannedBarcode) => {
  // Query the local database for all active batches for this book
  const activeBatches = await db.execute(`
    SELECT b.title, bb.id as batch_id, bb.selling_price, bb.current_qty 
    FROM books b 
    JOIN book_batches bb ON b.id = bb.book_id 
    WHERE b.isbn = $1 AND bb.current_qty > 0
  `, [scannedBarcode]);

  if (activeBatches.length === 0) {
    showNotification("Item out of stock or not registered.");
    return;
  }

  if (activeBatches.length === 1) {
    // Scenario 1: Only one price batch exists on shelves. Add to cart instantly.
    addItemToCart(activeBatches[0]);
  } else {
    // Scenario 2: Multi-price conflict detected! 
    // Trigger a clean modal layout in the React view to resolve the price.
    openPriceSelectionModal(activeBatches);
  }
};
### Example Price Selection Modal Layout
If a user scans a copy of "Gamperaliya" that has two active batches on the shelf, the React screen should temporarily interrupt focus with a clear selection layout:

Plaintext
+------------------------------------------------------------+
|             PRICE CONFLICT RESOLUTION OPTION               |
|                                                            |
| Book Scanned: Gamperaliya (ISBN: 9789553023110)            |
| Multiple retail prices detected on inventory shelves.      |
| Please select the price printed on the book cover:         |
|                                                            |
|  +--------------------------+  +------------------------+  |
|  |     [ Batch #01 ]        |  |     [ Batch #02 ]      |  |
|  |   Rs. 450.00             |  |   Rs. 600.00           |  |
|  |   (Available: 4 copies)  |  |  (Available: 20 copies)|  |
|  +--------------------------+  +------------------------+  |
|            [Tap 1]                          [Tap 2]        |
+------------------------------------------------------------+
## 4. Impact on Inventory Valuation and Reports
By separating stock allocations into distinct price batches, your background reporting modules can track profit thresholds with perfect accuracy:

True Profit Reports: If the cashier sells a copy from the old batch, the system calculates profits based on the old cost margin (Rs. 450 selling - Rs. 350 cost). If they sell a copy from the new batch, it automatically tracks against the updated framework (Rs. 600 selling - Rs. 450 cost).

FIFO Inventory Aging (First-In, First-Out): If you choose to skip the modal approach for speed, you can configure your backend to automatically charge the oldest batch price first, instructing staff to always place newer book deliveries behind older stock entries on the display racks.