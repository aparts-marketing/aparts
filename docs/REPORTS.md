# Reports & Analytics Module (Phase 16.1 – 16.2)

`src/reports/` എന്നത് APARTS Marketing-ന്റെ സ്വതന്ത്ര (isolated) business reporting frontend module ആണ്.

## Preview URL
- Vite preview: `/reports-preview.html`
- Role toggle: `Owner` / `Staff` (`"owner" | "admin"`)
- Shared privacy toggle: `Hide Amounts` (`₹••••`)

## ഉൾപ്പെടുത്തിയ റിപ്പോർട്ടുകൾ
- **Reports Home:** Date selector (`Today`, `Yesterday`, `Last 7 Days`, `This Month`, `Last Month`, `Custom Range`), 4 primary KPIs (`Net Sales`, `Purchases`, `Gross Profit`, `Receivables`), expandable secondary metrics, `Sales vs Purchases` chart.
- **Sales Report:** Gross, Discounts, Returns, Net Sales, Invoices, Avg Bill, Retail vs Wholesale, Top Products, Category & Staff-wise sales, daily/monthly trend chart, invoice drill-down.
- **Purchase Report:** Supplier payable, returns, net purchases, goods received vs billed, **external carrier freight വേർതിരിച്ചിരിക്കുന്നു**, supplier & product-wise breakdowns.
- **Profit Analytics (Owner only):** `Costed Net Sales − Historical COGS` (purchases കുറയ്ക്കുന്നില്ല; missing `null` cost `0` ആക്കുന്നില്ല; Net Profit claim ചെയ്യുന്നില്ല).
- **Cash & UPI Collections (Owner only):** Cash/UPI at billing (change returned ഒഴിവാക്കുന്നു), previous credit collections (പുതിയ sales അല്ല), credit issued, refunds, supplier & carrier payments.
- **Inventory Report:** Active products, purchase-cost vs potential retail valuation, negative stock (`Review`), unset stock, manual status-only stock (എണ്ണം invent ചെയ്യുന്നില്ല), slow-movers, adjustments.
- **Customer & Supplier Outstanding (Owner only):** Cutoff-date FIFO aging (`0–30`, `31–60`, `61–90`, `90+`, `Unknown`), supplier credits, external carrier liability വേർതിരിച്ചിരിക്കുന്നു. Dashboard totals-മായി exact reconciliation.
- **Damaged Stock:** Mutually exclusive resolution (`pending`, `repaired`, `returned_to_supplier`, `disposed`), unit-safe qty, known-cost loss only.
- **Daily Business Summary (Owner only):** Opening cash + physical cash inflows/outflows = expected closing cash (`openingCash === null` ആണെങ്കിൽ incomplete warning); UPI വേർതിരിച്ചിരിക്കുന്നു.
- **Business Insights:** Best-selling, highest revenue, highest gross profit (costed, Owner), slow-movers, safe previous-period comparison (`N/A` if no baseline).

## Export & Privacy
- **Print / Save as PDF:** `reportsPrint.css` (`ApartsLogo`, report title, period, timestamp, `DEMO REPORT`).
- **Excel-compatible CSV:** UTF-8 BOM + **formula-injection protection** (`sanitizeCsvFormula`), role & privacy masking respected. Native XLSX ഉൾപ്പെടുത്തിയിട്ടില്ല (`package.json`-ൽ XLSX dependency ഇല്ല).
- **പരിമിതികൾ:** Isolated 95-day deterministic DEMO dataset (`Asia/Kolkata`, integer paise). Live DB, GitHub push, backend APIs എന്നിവയില്ല.
