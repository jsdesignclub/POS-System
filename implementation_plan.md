# Implementation Plan – Stationery‑Shop POS (Electron + SQLite)

## 1️⃣ Project Overview
- **Goal**: Desktop POS & accounting system for Dewmiros Book Shop & Ice Cream Bar.
- **Platform**: Electron (Node + Chromium) – lightweight (~30 MiB bundle).
- **Database**: SQLite – file‑based, ACID‑safe, zero‑config.
- **Core Modules**:
  1. Inventory & pack‑breakdown
  2. Service pricing engine
  3. Sales & split‑payment UI
  4. Ledger (expenses + P&L)
  5. Peripheral integration (barcode scanner, ESC/POS printer)
- **Non‑functional**: Offline‑first, <10 ms DB queries, premium dark‑mode glass‑morphism UI, no SEO.

## 2️⃣ High‑Level Architecture
```
┌─────────────────────────────────────┐
│   Electron Main Process (Node.js)   │
│   – SQLite driver (sqlite3)        │
│   – IPC (secure bridge)            │
│   – Hardware adapters (USB HID)    │
└─────────────────────┬───────────────┘
                      │
          ┌───────────▼─────────────┐
          │   Renderer Process (React)│
          │   – UI library (React)   │
          │   – State (React‑Query) │
          │   – Styling (CSS)        │
          └───────────▲─────────────┘
                      │
          ┌───────────▼─────────────┐
          │   SQLite DB file (*.db)  │
          └─────────────────────────┘
```
Main process owns DB & hardware, exposing typed IPC endpoints. Renderer SPA never accesses DB directly.

## 3️⃣ Data Model (SQLite) – schema (see full SQL in original plan). Includes tables:
- `users`, `retail_products`, `shop_services`, `product_units`, `cash_sessions`, `invoices`, `invoice_items`, `stock_logs`, `shop_expenses`.
- Migration script creates schema on first run; future migrations use simple ALTER statements.

## 4️⃣ UI / UX Design System (dark glass‑morphism)
| Token | Value | Rationale |
|---|---|---|
| Base colour | `hsl(220,10%,12%)` | Dark backdrop for glass effect |
| Accent | `hsl(170,70%,45%)` (teal) | Buttons, highlights |
| Background gradient | `linear-gradient(135deg, #1e293b, #0f172a)` | Matches screenshots |
| Font | **Inter** (Google Font) | Clean, modern |
| Glass card | `background: rgba(255,255,255,0.08); backdrop-filter: blur(12px); border-radius: 12px;` | Floating panels |
| Micro‑animations | Hover lift, fade‑in, smooth scroll |
| Breakpoints | sm < 640 px (single column), md ≥ 640 px (2‑col), lg ≥ 1024 px (3‑col) |
| Dark‑mode toggle | Persisted in `localStorage` |

### Core React components (src/components/)
- **Header** – logo, theme toggle, user dropdown.
- **Sidebar** – navigation (Dashboard, Inventory, Sales, Services, Ledger, Settings) with Settings/Logout anchored at bottom.
- **Card** – reusable glass container.
- **ProductCard / ServiceCard** – grid items.
- **InventoryTable** – sortable, searchable, low‑stock highlight.
- **CartDrawer** – right‑hand sliding panel.
- **CheckoutModal** – split‑payment UI, barcode entry.
- **LedgerView** – expense entry + profit‑loss charts (Chart.js).
- **Settings** – DB reset, printer config, barcode options.
All components use vanilla CSS (no Tailwind) and live under `src/components/`; global tokens in `src/theme.css`.

## 5️⃣ Development Workflow
| Step | Tool | Purpose |
|---|---|---|
| Scaffold | `npm create vite@latest stationery-pos --template react-ts` | Fast HMR, TS support |
| Add Electron | `npm i -D electron electron-builder` | Main process & packaging |
| SQLite driver | `npm i sqlite3` (pure‑JS) | DB access in main process |
| IPC helpers | Custom wrapper `src/electron/ipc.ts` | `ipcMain.handle` / `ipcRenderer.invoke` |
| State management | `react-query` | Data fetching via IPC, caching |
| Styling | Vanilla CSS + Inter font |
| Testing | `jest` + `@testing-library/react` |
| Lint/Format | `eslint` + `prettier` |
| CI | GitHub Actions – lint → test → build |
| Packaging | `electron-builder` targeting win32 (NSIS) |
| Hot Reload | `concurrently "npm run dev" "npm run electron:dev"` |

## 6️⃣ Feature Milestones (2‑week sprints)
| Sprint | Deliverable | Key Acceptance Tests |
|---|---|---|
| 0 – Setup | Vite + React‑TS, Electron config, DB script | `npm run dev` launches both processes; DB file created |
| 1 – Core UI | Header, Sidebar, Dashboard layout (cards, low‑stock alerts) | UI matches screenshot; dark‑mode toggle works |
| 2 – Inventory | Product CRUD, pack‑breakdown, barcode scanner input | Adding bulk product creates child units; stock logs recorded |
| 3 – Services | Service list, variable‑price dialog, selection in cart | Service line appears with correct pricing |
| 4 – Cart & Checkout | CartDrawer, split‑payment modal, receipt preview, ESC/POS buffer generation | Print preview sends correct ESC/POS commands to mock printer |
| 5 – Ledger | Expense entry, cash‑session handling, P&L report (Chart.js) | Net profit = revenue – COGS – expenses (validated query) |
| 6 – Auth & Roles | Simple login (bcrypt), role‑based UI | Cashier cannot access admin screens; manager can |
| 7 – Hardware Integration | USB barcode scanner (keyboard HID) & thermal printer (`node-escpos`) | Scanner populates barcode field; printed receipt matches UI |
| 8 – Packaging | Electron‑Builder NSIS installer, optional auto‑update stub | Installer runs, creates `Stationery POS.exe`, DB stored in `%APPDATA%/StationeryPOS` |
| 9 – Polish & QA | Final micro‑animations, performance profiling (<10 ms DB calls), user‑acceptance testing | All interactions feel instant; bundle size ~70 MiB |

## 7️⃣ Peripheral Integration Details
- **Barcode scanner** – Most act as keyboard HID; capture `onKeyDown` in active input.
- **Thermal printer** – `node-escpos` (or raw `SerialPort`) in main process; expose `printReceipt(buffer)` via IPC.
- **Label printer (Code 128)** – Same `node-escpos` library, generate barcode PNG if needed.
All hardware communication stays in main process for security.

## 8️⃣ Risks & Mitigations
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Electron bundle size | Low | Medium | Include only required Node modules; use tree‑shaking |
| SQLite driver compatibility (Windows) | Medium | High | Use pure‑JS `sqlite3` driver; test on Windows 10/11 |
| Hardware driver failures | Medium | High | Abstract hardware behind IPC; provide graceful fallback UI |
| Data loss on crash | Low | High | Wrap all DB writes in transactions; periodic backups of DB file |
| Security (IPC) | Low | Medium | Validate all IPC payloads, restrict to allowed channels |

---
**Next Action**: Run `npm install` to ensure new dependencies (sqlite3, react‑query, etc.) are present, then `npm run electron:dev` to launch the app with the updated architecture.

*The plan is ready for review – let me know if you’d like any sections expanded or adjusted.*
