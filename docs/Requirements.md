# APARTS Marketing

Requirements, architecture and database design  •  Version 3.0
26 December 2026  /  Greenfield build  /  ₹0 monthly hosting target

### 01 / Business context

- Home-appliance spare parts shop selling wholesale and retail. No minimum wholesale quantity or public ordering. Products include cooker, gas stove, washing machine and refrigerator parts.

- Approximately 100+ products; currently one operator, the owner. English interface, mobile Chrome first, hosted online; no computer or printer required.

- Existing paper records, WhatsApp and contacts may be migrated gradually. Do not require complete historical migration before use.

### 02 / Release scope

- Products, categories, inventory, suppliers, purchases, billing, customers, payments, returns, access control and offline synchronization.

- Minimal navigation/home screen; advanced dashboards, analytics and report exports deferred. Preserve underlying transaction data for future reports.

- No GST calculations or GST reports in release one. Verify applicable invoicing and tax obligations with owner before production use. No PDF bills or WhatsApp bill sharing.

### 03 / Status convention

- Pages 1–8 capture requirements and open decisions. Pages 9–15 specify the proposed technical design and release checks. Proposed defaults require review before launch.

- This plan supersedes V2 for new development. It preserves the earlier files. No existing repository or schema is assumed. The website has yet to be built and tested.

# Products & inventory

Core catalog and stock workflows.

### 04 / Product catalog

- Name and at least one photo are mandatory for every saved product, including offline. No photo-free product drafts. Additional images and all three rates (purchase, wholesale and retail) are optional. Generate one stable SKU per product.

- Block exact duplicate names after normalization; show similar names, photo, SKU and View/Edit links. Similarity is a warning, not automatic merging. Validate again on sync.

- Admin and owner can create/edit products and categories and define custom fields. Proposed hierarchy: appliance category → part subcategory → optional attributes (brand, model, capacity, size, material). Support multiple compatible models as a proposal.

- Rack location deferred. Archive products rather than deleting referenced records; preserve historical names and prices. Compress photos and use thumbnails.

### 05 / Inventory

- Countable items use exact piece quantities and product-specific low-stock thresholds configurable by owner. Box purchases convert to pieces: 10 pieces for ₹650 means ₹65 per piece, one SKU.

- Status-based items use Very Low, Low, Medium, High; proposed additional Out of Stock. Record quantity sold on bill, but allow manual status update at sale. Do not infer exact stock from status.

- Admin and owner can correct stock. Proposed: require adjustment reason, record old/new values, actor and time. Separate catalog creation, opening stock, purchase receipts and adjustments to avoid duplicate stock.

- Keep damaged items separate. Record date, quantity, cause and action. Repair restores saleable stock only after inspection. Scrap and supplier return remove damaged units once. Sales-based recommendations are deferred.

# Purchases & pricing

Supplier accounts and cost rules.

### 06 / Suppliers and purchases

- Capture supplier details; proposed minimum name, phone and location, with optional notes. Allow purchase entry by bill with existing or newly created products, quantity and unit cost.

- Include transport once in landed cost. Record the supplier or an external carrier as payee. Only supplier freight increases supplier dues. Track unpaid, partial and paid amounts against the correct party.

- Proposed: record billed versus received quantities separately if they differ; stock increases only for goods received. Confirm handling of shortages and later receipts.

- No purchase bill photo upload in V1. Defer Drive integration, general supplier returns and supplier warranty tracking. Allow damaged goods to be sent back and record the dispatch separately from any monetary credit.

### 07 / Pricing and costing

- Enter a missing retail rate at checkout. Allow a price override for this bill only. Keep default prices unchanged.

- BILL-09 • After item discounts and each line’s share of the bill discount, compare its net unit price with the known unit cost. If lower, warn the owner before saving. Offer Edit Price and Continue Sale. Allow the sale and log confirmed exceptions. No purchase-rate increase notifications. Store historical price changes with date, actor and relevant purchase reference; no history UI required now.

- Use moving weighted average for counted goods with known costs. Divide remaining stock value plus received landed value by total pieces after receipt. For status-only goods use the latest unit cost as an estimate.

- Unknown cost stays unknown until reconciled. Proposed freight split by line value with a remainder check. Never change selling rates automatically.

# Billing & customer accounts

Sales and settlement rules.

### 08 / Billing

- Owner only can bill. Wholesale and retail modes; wholesale shop details required. Walk-in fully paid retail may be anonymous. Proposed: identified customer required for any outstanding credit.

- Support item and bill discounts; round-off applies to total bill only. Keep discounts, round-off, amount received and outstanding separately. Example: ₹1,047 bill with ₹1,000 paid must explicitly classify the ₹47 difference.

- Record Cash and UPI as payment methods. Derive Paid, Partial or Unpaid from receipts. Credit is the unpaid portion. Split tender and advance credit remain proposed.

- Owner only may edit old bills; cancellation also proposed owner-only. Preserve original bill and revision history; reverse and repost related movements atomically. Bills with later returns/payments need a controlled correction workflow.

- Save draft automatically; completed bills deduct stock once. Store historical line prices, discounts and net values; unique transaction IDs prevent double saves.

### 09 / Customer accounts

- New wholesale customer minimum: shop name, location and phone number. No credit limit or payment reminders now.

- Record opening dues with a date. Apply partial receipts to oldest open debt first, including opening balances. Allow a selected bill instead. Retain a customer ledger with receipt allocations and running dues.

- Migration cut-off date prevents historical bills and opening balances from counting twice. Import old history without reposting balances where appropriate.

# Returns & access control

Keep stock and money consistent.

### 10 / Returns

- Support refund, replacement and credit adjustment. Proposed automatic refund from original net line value, including proportional bill discount; allow authorized manual adjustment with reason. Prevent returns beyond sold quantity and duplicate returns.

- For unpaid credit sales, proposed reduction of outstanding before cash refund; never refund more cash than justified without authorized exception. Replacement records return and new sale, collecting or refunding the difference as appropriate.

- Good returns restore stock. Isolate damage and await inspection if unsure. Warranty and damage notes are optional. No supplier warranty tracking.

- Only the owner may process a return without an original bill. Record item, quantity, reason, valuation, settlement and actor. Mark it as manual. A missing bill prevents automated verification of the original quantity.

### 11 / Roles and permissions

- Super Admin: owner, all operational and financial functions. Admin: employee role retained for future use; product add/edit, selling price changes, categories/custom fields, stock adjustment and low-stock viewing.

- Admin cannot bill, view customer credit, manage purchase bills or see owner-only financial reports. Purchase cost and supplier financial details owner-only is the working interpretation; confirm any exception.

- Enforce permissions on backend and offline cache, not just UI. Log actor, timestamp and before/after values for sensitive changes. Only the owner sees the billing warning. Keep cost data out of employee views and offline caches.

- Order visibility and any other employee access not clearly specified; confirm before enabling.

# Offline operation

Confirmed offline requirement; implementation details are proposed.

### 12 / Local storage and sync

- Offline scope covers product search, creation with photos, editing, stock adjustment and owner billing. Reconnect to sync. Purchases, returns, bill corrections and account administration require a connection. Standalone settlements are proposed online only.

- Proposed PWA, service worker, IndexedDB and durable sync queue. First login online; use existing authorized session offline. Cache only role-appropriate data.

- Assign unique client transaction IDs; keep pending records until server acknowledgment. Sync on reconnect or next open; background sync not guaranteed. Retry automatically and manually; show pending, synced, failed and conflict states.

- Use atomic server transactions and idempotency. Retry photos separately; preserve references to locally created products. Do not discard pending data during application updates.

### 13 / Conflict and data protection

- Concurrent sales use stock deltas, not replacement values: stock 100, sales 10 and 20 → 70. Offline overselling cannot be prevented completely; preserve both real sales and flag negative stock for owner review.

- Revalidate duplicate products at sync; owner resolves conflicts, no automatic merge. Version-check competing edits; retain device and server timestamps.

- Warn before logout with pending data. Proposed offline app/PIN lock instead of destructive logout; confirm desired logout behavior. Support persistent storage, storage warnings and emergency backup export/import.

- Synced records can be recovered from server. Unsynced records lost with phone or browser storage cannot reliably be recovered without independent backup. Remote session revocation takes effect on reconnect; offline session expiry required.

# Safeguards & acceptance

Proposed engineering requirements for reliable operation.

### 14 / Data integrity and security

- Use database constraints, unique IDs, atomic stock/payment/ledger updates and append-only movement/audit history. Validate positive quantities and valid monetary values.

- Archive categories and custom fields in use; preserve historical values. Prevent unsafe deletion and uncontrolled stock mode conversion.

- Secure authentication, password recovery, account deactivation, session revocation, role-based API access, upload validation and encrypted backups. Test backup restoration.

- Use migrations, version control, separate test and production environments, automated tests and rollback planning. AI suggestions require human confirmation; deterministic rules for financial and stock operations.

### 15 / Minimum acceptance scenarios

- Create product without prices; duplicate name blocked; similar product preview shown; purchase 10 pieces adds stock once.

- Manual retail price, item/bill discounts, round-off and partial payment reconcile exactly; anonymous credit rejected; old bill correction preserves ledger. At ₹100 cost, ₹120 less ₹30 triggers a warning. Edit Price rechecks the amount. Continue Sale posts once. ₹100 net triggers no warning.

- Discounted partial return calculates net value; duplicate return rejected; replacement adjusts stock and price difference.

- Offline bill survives closing/reopening browser; retry sync produces one bill and one stock/payment effect. Two devices selling concurrently reconcile deltas and flag oversell.

- Admin cannot retrieve purchase cost or credit through API or cache. Verify backup restoration, photo retry, duplicate offline creation and permission changes.

# Documentation & next steps

Maintain a living record alongside the application.

### 16 / Documentation deliverables

- README.md: setup and overview; AGENTS.md: AI coding rules; CHANGELOG.md: release history.

- docs/REQUIREMENTS.md, FEATURES.md, BUSINESS_LOGIC.md, DECISIONS.md, ROADMAP.md and KNOWN_ISSUES.md: scope, implemented/deferred features, decisions and limitations.

- docs/ARCHITECTURE.md, DATABASE.md, API.md, PERMISSIONS.md, TESTING.md, DEPLOYMENT.md and USER_GUIDE.md: technical and operational reference.

- Update documentation with every feature change; distinguish planned, implemented, tested and deferred. Document price history storage even without a UI.

### 17 / Decisions still open

- Confirm category taxonomy, custom field rules, stock mode conversion and location needs; supplier minimum fields and receipt shortage workflow.

- Confirm freight allocation by value, rounding limit, split payments, excess receipts, wholesale eligibility and the settlement treatment of supplier credits.

- Confirm who approves refund adjustments, how to lock offline sessions, employee cost visibility, account switching and the offline expiry period. Default to owner-only cost access.

- Confirm migration cut-off, available legacy data, backup schedule, and legal billing requirements.

### 18 / Delivery sequence

- Review the design and exception rules. Prototype mobile screens, validate with the owner, specify APIs, implement by module, test offline recovery, pilot and migrate gradually.

- Design offline architecture from the start. This document does not assert that any feature is already implemented.

# Architecture & hosting

One shop, one cloud database and a local working copy for each authorized phone. The server confirms every posted transaction.

| Component | Design |
| --- | --- |
| Mobile browser | React, TypeScript and Tailwind. A service worker caches the application shell. Dexie manages IndexedDB records, pending operations and photos. |
| Cloudflare Pages | Deploy the static build to a free pages.dev address. Use HTTPS. Do not place private credentials or customer data in the build. |
| Supabase Auth | Provision the owner first. Disable open registration. Link an authenticated ID to one active staff profile. Recheck access on each request. |
| Edge Functions | Validate the session, command type and input. Call one transactional Postgres function per business operation. Do not post related writes via separate HTTP calls. |
| PostgreSQL | Keep business tables private. Deny direct client writes. Use scoped functions and row policies for exposed data. Separate cost fields from staff-facing projections. |
| Private Storage | Compress images, store by product ID and photo ID and use temporary authorized links. Retry upload before committing a product that requires its first photo. |

### ₹0 operating boundary

Plan for 500 MB of database space and 1 GB of file storage on Supabase Free. Review usage monthly and alert at 80%. A week of inactivity may pause the service. Avoid paid upgrades without owner approval. Recheck plan terms before client use.

### Provider references  /  26 Dec 2026

supabase.com/pricing  •  supabase.com/docs/guides/platform/backups
supabase.com/docs/guides/database/postgres/row-level-security
developers.cloudflare.com/pages/platform/limits/

# Sync & transaction design

Proposed command path for both online actions and offline retries.

| Stage | Expected behaviour |
| --- | --- |
| 1   Save locally | In one IndexedDB transaction write the command, device and user IDs, local time, dependencies and the local preview. Confirm local save only after success. On storage failure show an error and retain the form. |
| 2   Send in order | Upload photos before products and products before dependent bills. Generate local UUIDs immediately. Reserve final SKU and bill number on the server. Keep a temporary offline reference. |
| 3   Authenticate | Check active role again. If expired, request sign-in as the same user. Isolate pending changes from other accounts. A revoked account cannot post new work. |
| 4   Deduplicate | Reserve command ID in the same database transaction as the business change. Same actor and payload return the stored result. Reject a reused ID with changed content. |
| 5   Validate | Lock affected products in stable ID order. Recheck prices, rates, versions, return limits and balances. Apply stock deltas. Require review for stale physical counts or changed manual levels. |
| 6   Commit | Save document, stock, payment, allocation, audit and command result together. Roll back all changes on failure. Persist a conflict separately for review. |
| 7   Reconcile | After acknowledgment replace local previews with confirmed values. Refresh affected records and archived items. Retry timeouts with backoff. Do not retry business conflicts blindly. |

### Owner review

If two offline phones each sell the last piece, preserve both sales and show −1 for reconciliation. Never clamp to zero. A stale cost warning discovered at sync needs review without duplicating the sale. Reconcile pending receipts before correcting a bill.

### Offline boundary

A new customer cannot be verified offline. Proposed default for offline credit is an existing cached customer. Keep unknown-customer sales as drafts until online. A confirmed offline sale must survive a browser restart.

# Data model  /  Catalog

Each table has id UUID primary key and created_at timestamptz. FK fields are UUID references. ? means nullable, U means unique. Money uses INR paise as bigint. All other fields are required unless marked optional.

| Table | Fields and constraints |
| --- | --- |
| profiles | id FK auth.users, role text (owner/admin), active boolean. Restrict role changes to the owner. |
| categories | parent_id? FK categories, name text, archived boolean. Unique normalized name per parent, including roots. Reject cycles. |
| field_defs | category_id FK categories, label text, kind text, options jsonb, archived boolean. U(category_id, label). |
| products | sku text U, name text, name_key text U, category_id? FK categories, wholesale? and retail? money, warranty_months? int, archived boolean, version int. Rates and warranty ≥ 0. |
| field_values | product_id FK products, field_id FK field_defs, value jsonb. U(product_id, field_id). Validate type and category. |
| photos | product_id FK products, object_key text U, position int ≥ 0. U(product_id, position). Keep at least one verified object. |
| costs | product_id U FK products, avg_unit? numeric(20,6) in paise, last_unit? numeric(20,6), quality text (known/estimated/unknown). Owner only. |
| price_history | product_id FK products, kind text, old_value? and new_value? numeric(20,6), actor_id FK profiles, purchase_id? FK purchases. Append only. |
| inventory | product_id U FK products, mode text, qty? int, low_limit? int ≥ 0, level? text, version int. Counted uses qty and limit. Manual uses level only. |

### Integrity checks

Enforce a first photo at commit. A product may start with inventory unset until its first count or status. Never create an opening quantity implicitly. Preserve archived names and SKUs. Index product search keys and category IDs.

# Data model  /  Stock

In these tables qty is a positive integer of pieces except for signed movements. Amounts are nonnegative paise. The same party record may act as supplier, carrier or customer through separate accounts.

| Table | Fields and constraints |
| --- | --- |
| parties | name text, phone? text, location? text, archived boolean. Require shop name, phone and location on wholesale sales. |
| accounts | party_id FK parties, kind text (customer/supplier/carrier). U(party_id, kind). Separate receivables and payables. |
| purchases | supplier_id FK accounts, bill_ref text, bill_date date, items_total money, status text. U(supplier_id, bill_ref, bill_date). |
| purchase_lines | purchase_id FK purchases, product_id FK products, billed_qty int, unit_cost money, freight_share money. |
| freight | purchase_id FK purchases, payee_id FK accounts, amount money. Validate supplier identity or external carrier. Payment allocations determine remaining due. |
| receipts | line_id FK purchase_lines, qty int, received_at timestamptz, command_id FK commands. Cumulative received ≤ billed unless owner corrects bill. |
| movements | product_id FK products, command_id FK commands, sequence int, kind text, delta? int, new_level? text, reason text, source_ref text. U(command_id, sequence). Record old level in audit. |
| damage_cases | product_id FK products, return_line_id? FK return_lines, qty int, reason text, state text, supplier_id? FK accounts. |
| damage_actions | case_id FK damage_cases, action text (repair/scrap/send_back), qty int, command_id FK commands. Limit cumulative actions to case quantity. |

### Integrity checks

Receipts alone add purchased goods. Ten existing pieces at ₹60 plus twenty landed at ₹90 yield ₹80 average. If the old cost is unknown, retain unknown until reconciliation. A payment to a carrier must never reduce the supplier account. Record supplier credit separately from dispatch.

# Data model  /  Billing

Keep original document snapshots. Correct posted sales through linked reversals and replacement documents. Index every foreign key used for line lookup, settlement or reconciliation.

| Table | Fields and constraints |
| --- | --- |
| sales | number text U, customer_id? FK accounts, channel text, status text, sold_at timestamptz, discount money, rounding signed bigint, net money, revises_id? FK sales, command_id U FK commands. |
| sale_lines | sale_id FK sales, product_id FK products, item_name text, qty int, rate money, item_discount money, bill_share money, net money, cost_snapshot? numeric(20,6), quality text, warning_accepted boolean. |
| returns | sale_id? FK sales, account_id? FK accounts, reason text, resolution text, amount money, replacement_id? FK sales, command_id U FK commands. Missing sale requires owner and manual review. |
| return_lines | return_id FK returns, sale_line_id? FK sale_lines, product_id FK products, qty int, net money, condition text. Validate original product, sale and remaining quantity. |
| payments | account_id? FK accounts, sale_id? FK sales, return_id? FK returns, direction text, method text (cash/UPI), amount money > 0, paid_at timestamptz, command_id FK commands. |
| ledger | account_id FK accounts, effective_date date, kind text, delta signed bigint, source_ref text, command_id FK commands, reverses_id? U FK ledger. Positive raises dues. U(account_id, kind, source_ref). |
| allocations | credit_id FK ledger, debt_id FK ledger, amount money > 0, command_id FK commands. U(credit_id, debt_id). Lock both entries before validating limits. |

### Integrity checks

Allocate only within one account. Sum signed ledger entries for balance. Use allocations only to determine open documents. Never subtract receipts twice. For an anonymous paid sale keep the payment linked directly to the sale. A reversal must unwind allocations before reapplying them.

# Data model  /  Reliability

Each local operation carries a permanent UUID. The server retains posting receipts independently of the phone. The review screen lists unsent work and conflicts separately.

| Table | Fields and constraints |
| --- | --- |
| devices | actor_id FK profiles, label text, last_seen timestamptz, revoked_at? timestamptz. Bind commands to the registered actor. |
| commands | id supplied by device, actor_id FK profiles, device_id FK devices, operation text, payload_fingerprint text, device_time timestamptz, result jsonb. Creation time is server time. |
| conflicts | operation_id UUID, actor_id FK profiles, cause text, details jsonb, state text, resolution? text, resolved_by? FK profiles. U(operation_id, cause). |
| audit_log | actor_id FK profiles, command_id? FK commands, entity text, entity_id UUID, before_data? and after_data? jsonb, reason? text. Append only. Restrict sensitive fields. |
| migration_runs | cutoff date, imported_by FK profiles, batch_ref text U, checked_at? timestamptz. Reference batch and source row in opening commands to prevent a second import. |

### Integrity checks

Keep inventory and movement history consistent in one transaction. Use an index on movements(product_id, created_at) and ledger(account_id, effective_date, id). Verify source_ref against the typed source on posting. Require stable ordering by date, server time and ID for tied debts.

### Phone stores  /  IndexedDB

Cache permitted catalog records, stock versions and eligible customer IDs by user. Keep a separate outbox with ID, dependencies, payload, state, attempt count and last error. Store unsent photos by blob ID. Never purge the outbox on an application update.

### Reference design

The field lists define the proposed logical schema. Write migrations, grants, posting functions and rollback tests before loading business data.

# Release checks & recovery

Run these cases on test data before using the system at the counter. They are expected results, not executed software tests.

| Scenario | Expected outcome |
| --- | --- |
| Stock and freight | Buy 10 pieces for ₹650 and pay an external driver ₹50. Receive 10 once. Landed unit cost ₹70. Supplier due ₹650 before payment. Driver due ₹0 after payment. |
| Discount return | Allocate a ₹20 bill discount across ₹300 and ₹700 lines as ₹6 and ₹14. Returning the first line gives ₹294. For partial returns reconcile residual paise on the final unit. |
| Credit payment | Opening ₹500, later dues ₹1,000 and ₹2,000. Receipt ₹1,200 leaves ₹0, ₹300 and ₹2,000. A targeted payment changes only the selected bill up to its open amount. |
| Credit return | Bill ₹1,000, paid ₹400, return ₹800. Under the proposed debt-first rule clear ₹600 and refund ₹200. Verify the refund does not reopen the debt. |
| Damage | Quarantine three damaged pieces. Repair one, scrap one and send one back. Only one becomes saleable. Reject a fourth action. |
| Offline retry | Close Chrome after offline billing. Reopen and interrupt server acknowledgment. Retry with the original ID. Expect one bill, one receipt and one stock effect. |
| Permissions | Check employee API responses and offline data for hidden costs and credit. Revoke the account and confirm queued writes require review. |

### Backup and pilot

Proposed daily encrypted database export plus separate photo copies to owner-controlled storage. Keep a dated manifest and verify a restore on isolated data before launch. Free-tier automatic backups are not assumed. Identify the backup operator and recovery method before moving real records.

### Go-live decision

Reconcile a sample day against the shop book. Verify physical counts, cash, UPI, dues and unsynced records. Resolve discrepancies before switching. Keep the paper process available if service pauses or the phone fails.

