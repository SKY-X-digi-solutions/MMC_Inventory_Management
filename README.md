# Maruthi Motors Yamaha — Vehicle Inventory & YBC Account Management System

Dealership Inventory & Sub-Dealer Account platform built for **Maruthi Motors (Yamaha Main Dealer)** covering **Tirupattur** & **Thiruvannamalai** MMC branches and mapped **YBC Sub-Dealers / External Dealers**.

---

## Project Folder Structure (`src/`)

Follows the **Next.js + Firebase 4-Folder Standard (`app/`, `core/`, `shared/`, `features/`)** designed for clean Sprint delivery across `dev -> staging -> prod`:

```text
src/
├── app/                                 # Next.js App Router pages & backend APIs (<= 150 lines/page)
│   ├── layout.tsx                       # Root layout, fonts, and notification toaster
│   ├── globals.css
│   ├── login/page.tsx                   # Staff & Admin login (internal accounts; no public signup/forgot-password)
│   └── page.tsx                         # Protected Inventory Hub workspace switcher
│
├── core/                                # Shared App Engine (identical reusable foundation)
│   ├── config/
│   │   ├── app.config.ts                # App title, company branding, 1-hr session policy & feature toggles
│   │   ├── branches.config.ts           # Active branch: Tirupattur (BR001 / mmc-tirupattur)
│   │   ├── supplier.config.ts           # India Yamaha Motor plants (Surajpur / Chennai) + removable selector flag
│   │   └── roles.config.ts              # Dealership roles & branch scopes
│   ├── auth/
│   │   └── OneHourAutoLogout.tsx        # Wall-clock idle session watcher (58m warning -> 60m logout)
│   └── db/
│       ├── collections.ts               # 10 lean Firestore collection keys (matches DB Architecture v2.0)
│       ├── firebase-client.ts           # Shared Firebase app, auth, Firestore & storage instances
│       └── firestore.helper.ts          # Generic DB helper (getById, list, subscribe, create, update, softDelete + 6 canonical fields)
│
├── shared/                              # Pure reusable widgets & stateless helper utilities
│   ├── ui/
│   │   ├── FileUploadZone.tsx           # Reusable .xlsx / .xls / .csv dropzone
│   │   └── Modal.tsx                    # Shared accessible popup wrapper
│   └── utils/                           # Pure functions ONLY (zero React hooks, zero localStorage/Firestore)
│       ├── currency.ts                  # INR formatting & rounding helpers
│       ├── date.ts                      # Safe DD/MM/YYYY <-> YYYY-MM-DD parsing ('20/11/2026' -> ISO)
│       ├── excelParser.ts               # SheetJS (.xlsx/.xls/.csv) workbook reader with trimmed headers
│       ├── excelExport.ts               # Programmatic multi-sheet .xlsx workbook generator (SheetJS)
│       ├── pdfExport.ts                 # Programmatic vector PDF report generator (jsPDF + autoTable)
│       └── csvExport.ts                 # Formula-safe cell sanitization helper (= + - @)
│
├── features/                            # Modular business slices (<= 300 lines/file, small components)
│   ├── _template/                       # Standard copy starter (schema, repo, service, hook, index)
│   │
│   ├── branch-stock/                    # [Sprint 1 Day 5] Inward-to-Branch Live Firestore Stock Sync & Availability
│   │   ├── branchStock.schema.ts        # Canonical BranchVehicleDoc, PostingResult & BranchStockSnapshot types
│   │   ├── branchStock.service.ts       # 5-collection atomic batch builder + live InventorySummary & branch counts
│   │   ├── branchStock.repo.ts          # Firestore (`tests` DB) batch poster, list & real-time onSnapshot listener
│   │   ├── useBranchStock.ts            # Live Stock Yard hook subscribing to Firestore vehicles by branch
│   │   ├── components/
│   │   │   └── BranchSyncStatusBar.tsx  # Live Firestore sync indicator & per-branch AVAILABLE unit pills
│   │   └── index.ts
│   │
│   ├── pricing-models/                  # [Day 2] Live Pricing & On-Road Calculator + Yamaha Model & Color Masters
│   │   ├── pricingModels.schema.ts      # Unified Firestore `pricingModels/{modelId}` schema (Ex-Showroom, RTO, YBC)
│   │   ├── pricingModels.service.ts     # Pure On-Road & YBC wholesale calculator, Yamaha catalog seed & CSV export
│   │   ├── pricingModels.repo.ts        # Firestore (`tests` DB) CRUD, soft-archive & real-time onSnapshot listener
│   │   ├── usePricingModels.ts          # Live catalog hook consumed by Pricing, Models & Single Inward/Vouchers
│   │   ├── components/
│   │   │   ├── PricingOnRoadWorkspace.tsx
│   │   │   ├── ModelMastersWorkspace.tsx
│   │   │   └── PricingModelEditorModal.tsx
│   │   └── index.ts
│   │
│   ├── ybc-registry/                    # [Day 2] YBC Master Registry (Tirupattur & future Thiruvannamalai Mapping)
│   │   ├── ybcRegistry.schema.ts        # Firestore `subDealers/{subDealerId}` schema (`syncToMmc: false` enforced)
│   │   ├── ybcRegistry.service.ts       # 21 Maruthi Motors YBC dealers seed, record builder & safe CSV export
│   │   ├── ybcRegistry.repo.ts          # Firestore (`tests` DB) CRUD, soft-archive & real-time onSnapshot listener
│   │   ├── useYbcRegistry.ts            # Live sub-dealers hook scoped by parentBranchId
│   │   ├── components/
│   │   │   ├── YbcRegistryWorkspace.tsx
│   │   │   └── YbcDealerEditorModal.tsx
│   │   └── index.ts
│   │
│   ├── inward/                          # [Sprint 1] Bulk Excel Upload + Single-Unit Inward + Duplicate VIN/Engine Block
│   │   ├── inward.schema.ts             # Canonical Bulk/Single schemas + Yamaha 18-col PUR INVOICE header map
│   │   ├── inward.repo.ts               # Registry duplicate checks & atomic Firestore/cache batch persistence
│   │   ├── inward.service.ts            # .xlsx/.csv parser, Surajpur/Chennai auto-detection & Model+Spec+Color grouping
│   │   ├── useInward.ts                 # Staging state, supplier plant toggle, duplicate summary & commit actions
│   │   ├── components/
│   │   │   ├── InwardWorkspace.tsx      # Unified Bulk & Single inward entry (branch-level stock; no yard/bin fields)
│   │   │   ├── SupplierPlantSelect.tsx  # Auto-detected + manually selectable Surajpur/Chennai control (flag-removable)
│   │   │   ├── VehicleModelTaxFields.tsx# Reusable Yamaha Model/Spec/Color & Gross/GST/CESS fields
│   │   │   ├── BulkStagingPreview.tsx   # Valid / Duplicate / Invalid VIN & Engine preview table
│   │   │   └── SingleInwardForm.tsx     # Manual single-unit purchase/receiving form
│   │   └── index.ts
│   │
│   ├── purchase-vouchers/               # [Sprint 1] Automated Bulk Vouchers & Manual Single Purchase Vouchers
│   │   ├── purchaseVouchers.schema.ts   # Purchase Voucher types (Gross, 18% GST, CESS, Net, Invoice Ref)
│   │   ├── purchaseVouchers.mapper.ts   # Legacy record adapter & multi-sheet Excel (.xlsx) exporter
│   │   ├── purchaseVouchers.pdf.ts      # Programmatic Official Voucher & Register PDF generator (jsPDF)
│   │   ├── purchaseVouchers.repo.ts     # Branch-scoped live Firestore voucher repository & subscription
│   │   ├── purchaseVouchers.service.ts  # Invoice grouping by Model Code + Spec Code + Color Code & tax math
│   │   ├── usePurchaseVouchers.ts       # Filter state, manual voucher creation & preview selection
│   │   ├── components/
│   │   │   ├── PurchaseVouchersWorkspace.tsx
│   │   │   ├── SingleVoucherForm.tsx
│   │   │   └── OfficialVoucherPrint.tsx # Printable A4 Voucher document with exact GST/CESS breakdown
│   │   └── index.ts
│   │
│   ├── transfers/                       # [Sprint 2 Days 8-9] Bulk Stock Transfers, In-Transit Stock Lock & Challan Exports
│   │   ├── transfers.schema.ts          # Canonical TransferRecord, BatchInput & Branch/YBC destination schemas
│   │   ├── transfers.service.ts         # Sequential DC challans, YBC wholesale rate resolver & atomic lock/receipt batch builders
│   │   ├── transfers.repo.ts            # Quota-safe getByIds lock validation, dispatchBatchTransfer & confirmBranchReceipt (`tests` DB)
│   │   ├── transfers.export.ts          # Direct programmatic Challan & Register PDF (jsPDF) + multi-sheet Excel exports
│   │   ├── useTransfers.ts              # Live transfers subscription + YBC dealers & pricing catalog hydration
│   │   ├── components/
│   │   │   ├── TransfersWorkspace.tsx   # Transfer KPIs, filter tabs, Confirm Receipt action & Challan modal
│   │   │   └── BulkTransferForm.tsx     # Day 9 Multi-Chassis batch selector, VIN paste matcher & destination dispatch
│   │   └── index.ts
│   ├── accounts/                        # [Sprint 3] Vehicle Returns Register & Live YBC Accounts Ledger
│   │   ├── accounts.schema.ts           # VehicleReturnRecord, YbcLedgerEntryRecord & DealerAccountSummary schemas
│   │   ├── accounts.service.ts          # Balance/excess math, sequential Return Notes & atomic batch builders
│   │   ├── accounts.repo.ts             # Live Firestore (`tests` DB) returns, ledger posting & manual dealer sale
│   │   ├── accounts.export.ts           # Direct PDF & Excel exports (Returns Register, YBC Summary & Dealer Statement)
│   │   ├── useAccounts.ts               # Live hook syncing subDealers, ybcLedger, vehicleReturns & vehicles
│   │   ├── components/
│   │   │   ├── ReturnsDashboardWorkspace.tsx
│   │   │   ├── RecordReturnModal.tsx
│   │   │   ├── YbcLedgerWorkspace.tsx
│   │   │   ├── DealerAccountDetailView.tsx
│   │   │   └── LedgerEntryModal.tsx
│   │   └── index.ts
│   ├── reports/                         # [Sprint 4] Inventory Reports Hub (6 Management Reports + Direct PDF & Excel)
│   │   ├── reports.schema.ts            # Report tab, date filter, aging, GST, YBC & EOD schemas
│   │   ├── reports.service.ts           # Pure report aggregators (Stock Aging, GST, Transfers, Returns, YBC & EOD)
│   │   ├── reports.export.ts            # Direct programmatic PDF/Excel exports + 6-Sheet Master Workbook
│   │   ├── useReports.ts                # Live Firestore (`tests` DB) hydration across all inventory modules
│   │   ├── components/
│   │   │   ├── ReportsWorkspace.tsx
│   │   │   └── ReportPreviewTables.tsx
│   │   └── index.ts
│   └── audit-log/                       # [Sprint 5 - Planned] Timeline Movement Audit Log
│
└── [Legacy Modules — Frozen During Sprint Migration]
    ├── components/inventory/*           # Existing views preserved while modules migrate sprint-by-sprint into src/features/
    ├── components/layout/*              # Header & Sidebar UI shell
    ├── components/ui/*                  # CustomDropdown
    ├── lib/firebase/config.ts           # Base Firebase initialization
    ├── services/*                       # Legacy storage/catalog/ledger services
    └── types/inventory.ts               # Shared legacy types
```

---

## Key Business & Architecture Rules

- **Lean 10-Collection Firestore Design:** `branches`, `subDealers`, `pricingModels`, `purchaseVouchers`, `vehicles`, `vehicleIdentifiers`, `transfers`, `ybcLedger`, `stockMovements`, and `users` / `auditLogs`.
- **No Self-Signup / No Forgot-Password Routes:** Accounts are provisioned internally; users sign in at `/login` with 1-hour inactivity session protection (`OneHourAutoLogout`).
- **Branch-Level Stock Only (No Yard/Storage Bins):** Physical units are tracked directly under **Tirupattur** / **Thiruvannamalai** (or YBC Dealer Folders) without yard bay sub-fields.
- **Yamaha Bulk Invoice (`PUR INVOICE.xlsx` Format):** Supports 18-column `.xlsx` exports (`Model Code + Spec Code + Color Code` grouping, exact 18% GST + CESS + Net Amount totals, auto + manual `Surajpur` / `Chennai` dispatch plant selection, and global Chassis/Engine duplicate blocking).
- **Branch Transfers vs. Sub-Dealer Transfers:** Own Branch-to-Branch (`Tirupattur <-> Thiruvannamalai`) syncs with MMC branch availability; YBC & external dealers stay inside the Transfer Register + Dealer Folders (manual Sale status update).

---

## Development Branches & Quick Start

- **Branches:** `dev` (active sprint work) &rarr; `staging` (QA & Client UAT) &rarr; `prod` (Production).
- **Run locally:**
```powershell
npm.cmd run dev
```
Open `http://localhost:3000`.
