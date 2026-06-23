// ---------------------------------------------------------------------------
// Mock SBI account for the demo persona. This stands in for a real core-banking
// + Account Aggregator data feed. Everything here is fictional and read-only.
// ---------------------------------------------------------------------------

export const CUSTOMER = {
  name: "Aarav Sharma",
  firstName: "Aarav",
  city: "Pune",
  segment: "Salaried · Savings A/C",
  language: "English / हिन्दी",
};

export type Account = {
  id: string;
  kind: "savings" | "fd" | "card";
  label: string;
  balance: number;
  rate?: number; // % p.a.
  note?: string;
};

export const ACCOUNTS: Account[] = [
  { id: "sb", kind: "savings", label: "SBI Savings A/C ••4821", balance: 124500, rate: 2.7 },
  { id: "fd", kind: "fd", label: "Fixed Deposit", balance: 150000, rate: 6.5, note: "Matures Mar 2027" },
  { id: "cc", kind: "card", label: "SBI Credit Card ••7713", balance: -18400, note: "Due 28th · min ₹920" },
];

export type Txn = {
  id: string;
  date: string; // ISO
  desc: string;
  amount: number; // negative = debit
  category: "income" | "rent" | "food" | "subscription" | "transfer" | "investment" | "bills" | "shopping" | "fee";
  flag?: "junk-subscription" | "failed" | "mystery-fee";
};

// A representative last-30-days statement.
export const TXNS: Txn[] = [
  { id: "t1", date: "2026-06-01", desc: "SALARY CREDIT — ACME TECH PVT LTD", amount: 65000, category: "income" },
  { id: "t2", date: "2026-06-02", desc: "RENT — UPI/landlord@okhdfc", amount: -19000, category: "rent" },
  { id: "t3", date: "2026-06-03", desc: "SIP — SBI BLUECHIP FUND", amount: -5000, category: "investment" },
  { id: "t4", date: "2026-06-04", desc: "NETFLIX SUBSCRIPTION", amount: -649, category: "subscription" },
  { id: "t5", date: "2026-06-05", desc: "QUICKCLEAN+ AUTOPAY", amount: -147, category: "subscription", flag: "junk-subscription" },
  { id: "t6", date: "2026-06-06", desc: "BIGBASKET GROCERIES", amount: -3120, category: "food" },
  { id: "t7", date: "2026-06-08", desc: "FITPRO GYM AUTODEBIT", amount: -1499, category: "subscription", flag: "junk-subscription" },
  { id: "t8", date: "2026-06-10", desc: "ELECTRICITY — MSEDCL", amount: -1840, category: "bills" },
  { id: "t9", date: "2026-06-12", desc: "UPI TO 9xxxx — payment failed", amount: -2000, category: "transfer", flag: "failed" },
  { id: "t10", date: "2026-06-13", desc: "SMS ALERT CHARGES (QTR)", amount: -147, category: "fee", flag: "mystery-fee" },
  { id: "t11", date: "2026-06-15", desc: "SWIGGY", amount: -540, category: "food" },
  { id: "t12", date: "2026-06-18", desc: "AMAZON SHOPPING", amount: -2299, category: "shopping" },
  { id: "t13", date: "2026-06-20", desc: "PETROL — HPCL", amount: -1500, category: "bills" },
];

export type Goal = { id: string; label: string; target: number; saved: number; by: string };
export const GOALS: Goal[] = [
  { id: "g1", label: "Emergency fund", target: 200000, saved: 95000, by: "ongoing" },
  { id: "g2", label: "Goa trip", target: 60000, saved: 22000, by: "Dec 2026" },
];

// Products SBI can offer this customer (used by the advisor tools).
export const PRODUCTS = {
  rd: { label: "SBI Recurring Deposit", rate: 7.1 },
  liquid: { label: "SBI Liquid Fund", rate: 6.8 },
  term: { label: "SBI Life eShield Term", note: "₹1cr cover ≈ ₹780/mo for age 28" },
  ppf: { label: "PPF (80C, tax-free)", rate: 7.1 },
  personalLoan: { label: "SBI Personal Loan", rate: 11.45 },
};

// ---- derived numbers shared by tools + dashboard ----
export function overview() {
  const income = TXNS.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
  const spend = TXNS.filter((t) => t.amount < 0).reduce((a, t) => a + Math.abs(t.amount), 0);
  const savings = ACCOUNTS.find((a) => a.id === "sb")!.balance;
  const idleCash = 40000; // sitting unused inside savings, earning 2.7%
  const monthlyObligations = 19000 + 5000 + 920; // rent + SIP + card min
  const savingsRate = Math.round(((income - spend) / income) * 100);
  const buffer = +(savings / (spend || 1)).toFixed(1); // months of expenses
  // simple health score
  const score = Math.max(35, Math.min(92, 50 + savingsRate + (buffer > 1 ? 10 : 0) - 5));
  return { income, spend, savings, idleCash, monthlyObligations, savingsRate, buffer, score };
}

export const MONEY_LEAKS = [
  {
    title: "QuickClean+ & FitPro autopays",
    detail: "₹1,646/mo on two subscriptions you haven't used in 60 days.",
    annual: 19752,
    fix: "Cancel both — keep the money.",
  },
  {
    title: "₹40,000 sitting idle",
    detail: "Earning 2.7% in savings. An SBI RD pays 7.1%.",
    annual: 1760,
    fix: "Move to a 7.1% Recurring Deposit.",
  },
  {
    title: "Quarterly SMS-alert fee",
    detail: "₹147 charged with no plain-language reason.",
    annual: 588,
    fix: "Switch to free app notifications.",
  },
];

export function inr(n: number) {
  const neg = n < 0;
  const s = Math.abs(Math.round(n)).toLocaleString("en-IN");
  return `${neg ? "−" : ""}₹${s}`;
}
