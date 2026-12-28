export interface HelpGuideItem {
  id: string;
  category:
    "Products & Stock" | "Billing & Sales" | "Accounts & Team" | "System";
  title: string;
  steps: readonly string[];
  note?: string;
}

export interface HelpFaqItem {
  id: string;
  question: string;
  answer: string;
}

export const HELP_GUIDES: readonly HelpGuideItem[] = [
  {
    id: "add-product",
    category: "Products & Stock",
    title: "Adding a product",
    steps: [
      "Open Inventory and tap Add Product.",
      "Enter the Product Name and add at least one valid photo.",
      "Optional: set Category, prices, specifications, and tracking mode.",
      "Tap Save Product. New SKUs start as Stock not set.",
    ],
  },
  {
    id: "edit-product",
    category: "Products & Stock",
    title: "Editing product details",
    steps: [
      "Open a product from Inventory and tap Edit.",
      "Update name, photos, pricing, specs, or low-stock threshold.",
      "SKU, product ID, and current stock quantity stay protected.",
      "Tap Save Changes. Unsaved edits warn before exiting.",
    ],
  },
  {
    id: "search-inventory",
    category: "Products & Stock",
    title: "Searching inventory",
    steps: [
      "Use the Inventory search bar or Global Search.",
      "Search by product name, SKU, brand, model, or specs.",
      "Apply Category or Stock filters before reviewing fuzzy matches.",
    ],
  },
  {
    id: "stock-adjustments",
    category: "Products & Stock",
    title: "Stock adjustments",
    steps: [
      "Open Stock Adjustments from More or Stock Management.",
      "Select the product and record the counted change or manual level.",
      "Add a clear reason before confirming the adjustment.",
    ],
    note: "Preview-only storage until Dexie v6/backend integration.",
  },
  {
    id: "damaged-stock",
    category: "Products & Stock",
    title: "Recording damaged stock",
    steps: [
      "Open Damaged Stock and pick the affected product.",
      "Enter damaged quantity and inspection note.",
      "Confirm to keep damaged stock separated from sellable counts.",
    ],
  },
  {
    id: "create-purchase",
    category: "Accounts & Team",
    title: "Creating a purchase",
    steps: [
      "Open Purchases or select a Supplier and tap New Purchase.",
      "Enter bill reference, items, rates, and freight details.",
      "External carrier charges stay separate from supplier dues.",
    ],
    note: "Sample purchase workflow (owner-only).",
  },
  {
    id: "receive-goods",
    category: "Accounts & Team",
    title: "Receiving goods",
    steps: [
      "Open the purchase order and select Receive Goods.",
      "Verify received quantities against the supplier invoice.",
      "Confirm receipt to record incoming stock.",
    ],
  },
  {
    id: "create-sale",
    category: "Billing & Sales",
    title: "Creating a sale",
    steps: [
      "Open Billing and search or pick products.",
      "Select Retail or Wholesale mode and verify quantities.",
      "Review discounts, totals, and payment method before confirming.",
    ],
  },
  {
    id: "payment-modes",
    category: "Billing & Sales",
    title: "Cash, UPI and credit billing",
    steps: [
      "Choose Cash, UPI, or Credit during checkout.",
      "Confirm UPI receipts manually — no automatic bank check occurs.",
      "Credit or partial bills require a registered customer.",
    ],
  },
  {
    id: "receive-customer-payment",
    category: "Accounts & Team",
    title: "Receiving customer payments",
    steps: [
      "Open Customers → Outstanding or a Customer Details page.",
      "Tap Receive Payment and enter Cash or UPI amount.",
      "Use Oldest Dues First or select specific bills to allocate.",
    ],
  },
  {
    id: "sales-returns",
    category: "Billing & Sales",
    title: "Sales returns and refunds",
    steps: [
      "Open Sales Returns and locate the original invoice.",
      "Select returned items, quantity, and return reason.",
      "Review refund or credit impact before saving.",
    ],
  },
  {
    id: "supplier-payments",
    category: "Accounts & Team",
    title: "Supplier payments",
    steps: [
      "Open Suppliers and select the supplier account.",
      "Tap Record Payment and allocate against pending bills.",
      "Review the updated payable balance.",
    ],
  },
  {
    id: "view-reports",
    category: "System",
    title: "Viewing reports",
    steps: [
      "Open Reports from More (Owner access).",
      "Use date filters and the Hide Amounts toggle for privacy.",
      "Demo reports display a DEMO badge until live data connects.",
    ],
  },
  {
    id: "staff-permissions",
    category: "Accounts & Team",
    title: "Staff permissions",
    steps: [
      "Open Staff & Permissions (Owner-only).",
      "Select an employee profile and tap Manage Permissions.",
      "Apply a preset or customize toggles, review diff, and save.",
    ],
    note: "Client-side preview; real authorization requires backend.",
  },
  {
    id: "print-invoices",
    category: "Billing & Sales",
    title: "Printing invoices",
    steps: [
      "Open Settings → Print Settings to pick 58mm, 80mm, or A4.",
      "Adjust text size, margins, copies, logo, and footer preferences.",
      "Tap Test Print to open your browser print dialog.",
    ],
    note: "Direct Bluetooth/USB and silent printing are not active yet.",
  },
  {
    id: "backup-restore",
    category: "System",
    title: "Backup and restore",
    steps: [
      "Open Settings → Backup & Restore when integrated.",
      "Keep periodic exports before device changes or browser resets.",
    ],
    note: "Full automated cloud backup & restore is coming in a later phase.",
  },
  {
    id: "offline-operation",
    category: "System",
    title: "Offline operation",
    steps: [
      "Catalog and preview preferences work offline inside the browser.",
      "Check Diagnostics for localStorage and IndexedDB availability.",
      "Avoid clearing browser site data before backing up records.",
    ],
  },
];

export const HELP_FAQS: readonly HelpFaqItem[] = [
  {
    id: "faq-demo",
    question: "Why do some screens show Demo or Sample labels?",
    answer:
      "Several modules use isolated preview data so workflows can be reviewed safely before live backend synchronization is connected.",
  },
  {
    id: "faq-bluetooth",
    question: "Can I print directly to a Bluetooth thermal printer?",
    answer:
      "Currently printing uses the standard browser print dialog for 58mm, 80mm, and A4 layouts. Direct Bluetooth/USB pairing requires future hardware integration.",
  },
  {
    id: "faq-delete",
    question: "Why can I archive products instead of deleting them?",
    answer:
      "Archiving hides discontinued items from active billing while keeping SKUs, photos, and historical invoices accurate.",
  },
  {
    id: "faq-permissions",
    question: "Are employee permissions enforced on a server yet?",
    answer:
      "Not yet. Current permission checks demonstrate the UI rules locally. Real multi-user authorization will run on the backend API.",
  },
  {
    id: "faq-old-bills",
    question: "Do invoice setting changes alter older bills?",
    answer:
      "No. Invoice prefix, footer, and visibility changes apply only to previews and newly created invoices — historical snapshots never change.",
  },
];
