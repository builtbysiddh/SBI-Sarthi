import type Anthropic from "@anthropic-ai/sdk";
import {
  ACCOUNTS, TXNS, GOALS, PRODUCTS, MONEY_LEAKS, CUSTOMER, overview, inr,
} from "./bank";

export type ToolStep = { tool: string; label: string; kind: "read" | "advise" | "protect" | "action" };
export type AuditEntry = { action: string; verdict: "approved" | "vetoed" | "logged"; reason: string };
export type ToolRun = { content: string; step: ToolStep; audit?: AuditEntry };

// ---------------------------------------------------------------------------
// Tool definitions handed to the model. Descriptions are prescriptive about WHEN
// to call each tool — recent models reach for tools conservatively otherwise.
// ---------------------------------------------------------------------------
export const TOOLS: Anthropic.Tool[] = [
  {
    name: "get_financial_overview",
    description:
      "Call this when the user asks about their money, balance, income, spending, savings, or financial health. Returns balances, monthly in/out, savings rate, emergency buffer and a health score.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "find_money_leaks",
    description:
      "Call this when the user asks where they are losing/wasting money, how to save more, or to review subscriptions and charges. Returns concrete leaks with the rupee impact and a one-tap fix.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "explain_charge",
    description:
      "Call this when the user is confused about a specific debit or fee (e.g. 'why was I charged 147', 'what is this deduction'). Explains the charge in plain language.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string", description: "The amount or description the user is asking about." } },
      required: ["query"],
    },
  },
  {
    name: "analyze_purchase",
    description:
      "Call this when the user is deciding whether to buy something (e.g. 'should I buy a 80000 phone'). Weighs affordability, upcoming obligations, emergency buffer and opportunity cost, then returns an HONEST verdict (Buy / Wait / Don't) with a concrete plan. You may advise against the purchase.",
    input_schema: {
      type: "object",
      properties: {
        item: { type: "string", description: "What they want to buy." },
        amount: { type: "number", description: "Price in rupees." },
      },
      required: ["item", "amount"],
    },
  },
  {
    name: "emi_loan_advisor",
    description:
      "Call this when the user asks about a loan or EMI, or whether to finance a purchase. Returns the EMI, whether it fits their cash flow, the best SBI loan, total interest, and a prepay-vs-invest note.",
    input_schema: {
      type: "object",
      properties: {
        amount: { type: "number", description: "Loan principal in rupees." },
        tenure_months: { type: "number", description: "Repayment tenure in months." },
        purpose: { type: "string", description: "What the loan is for." },
      },
      required: ["amount", "tenure_months"],
    },
  },
  {
    name: "check_payee_safety",
    description:
      "Call this BEFORE any payment when the user mentions sending money to someone, a 'KYC update', a refund, a lottery/reward, or anything that could be a scam. Returns a fraud-risk assessment and whether to block.",
    input_schema: {
      type: "object",
      properties: {
        payee: { type: "string", description: "Who/where the money is going, and any context (e.g. 'caller said account blocked, pay 5000 for KYC')." },
        amount: { type: "number", description: "Amount in rupees, if known." },
      },
      required: ["payee"],
    },
  },
  {
    name: "get_failed_transactions",
    description:
      "Call this when the user mentions money was debited but not received, a failed UPI/ATM/IMPS, or money stuck. Returns disputable transactions.",
    input_schema: { type: "object", properties: {} },
  },
  // ---- ACTION tools (each is vetted by the Trust Guardian before executing) ----
  {
    name: "file_dispute",
    description:
      "ACTION. Call this to autonomously raise and track a chargeback for a failed/disputed transaction. Only after the user confirms.",
    input_schema: {
      type: "object",
      properties: { description: { type: "string", description: "The failed transaction to dispute." } },
      required: ["description"],
    },
  },
  {
    name: "cancel_subscription",
    description: "ACTION. Call this to cancel a recurring auto-debit / subscription. Only after the user confirms.",
    input_schema: {
      type: "object",
      properties: { name: { type: "string", description: "Subscription to cancel (e.g. QuickClean+)." } },
      required: ["name"],
    },
  },
  {
    name: "move_to_rd",
    description:
      "ACTION. Call this to move idle savings into an SBI Recurring/Fixed Deposit for a better return. Only after the user confirms the amount.",
    input_schema: {
      type: "object",
      properties: { amount: { type: "number", description: "Amount in rupees to move." } },
      required: ["amount"],
    },
  },
  {
    name: "start_autosave",
    description:
      "ACTION. Call this to set up an automatic recurring transfer toward a goal. Only after the user confirms the amount and frequency.",
    input_schema: {
      type: "object",
      properties: {
        amount: { type: "number", description: "Amount per transfer in rupees." },
        frequency: { type: "string", description: "e.g. monthly, weekly." },
      },
      required: ["amount", "frequency"],
    },
  },
];

const ACTION_TOOLS = new Set(["file_dispute", "cancel_subscription", "move_to_rd", "start_autosave"]);

// ---------------------------------------------------------------------------
// Trust & Compliance Guardian — vets every ACTION against the customer's
// best interest + simple regulatory/limit rules before it is allowed to run.
// Returns an approval (or a veto with a plain-language reason) that is logged.
// ---------------------------------------------------------------------------
function guardian(name: string, input: any): { ok: boolean; entry: AuditEntry } {
  const o = overview();
  if (name === "move_to_rd") {
    const amt = Number(input.amount) || 0;
    const remaining = o.savings - amt;
    if (remaining < o.spend) {
      return {
        ok: false,
        entry: {
          action: `Move ${inr(amt)} to RD`,
          verdict: "vetoed",
          reason: `Would drop your buffer below one month of expenses (${inr(o.spend)}). Suggested a safer amount instead.`,
        },
      };
    }
    return { ok: true, entry: { action: `Move ${inr(amt)} to 7.1% RD`, verdict: "approved", reason: "Within safe buffer · better return · reversible." } };
  }
  if (name === "start_autosave") {
    const amt = Number(input.amount) || 0;
    const surplus = o.income - o.spend;
    if (amt > surplus) {
      return {
        ok: false,
        entry: {
          action: `Auto-save ${inr(amt)}/${input.frequency}`,
          verdict: "vetoed",
          reason: `Above your monthly surplus (${inr(surplus)}). Recommended a smaller amount you can actually sustain.`,
        },
      };
    }
    return { ok: true, entry: { action: `Auto-save ${inr(amt)} ${input.frequency}`, verdict: "approved", reason: "Affordable from monthly surplus · paused anytime." } };
  }
  if (name === "file_dispute") {
    return { ok: true, entry: { action: `Dispute: ${input.description}`, verdict: "approved", reason: "Eligible failed transaction · within RBI TAT · auto-escalation enabled." } };
  }
  if (name === "cancel_subscription") {
    return { ok: true, entry: { action: `Cancel ${input.name}`, verdict: "approved", reason: "Customer-initiated · no penalty · saves money." } };
  }
  return { ok: true, entry: { action: name, verdict: "logged", reason: "No money movement." } };
}

const step = (tool: string, label: string, kind: ToolStep["kind"]): ToolStep => ({ tool, label, kind });

// ---------------------------------------------------------------------------
// Tool executors. Read/advise/protect tools run freely; action tools pass the
// Guardian first.
// ---------------------------------------------------------------------------
export function runTool(name: string, input: any): ToolRun {
  const o = overview();

  switch (name) {
    case "get_financial_overview":
      return {
        step: step(name, "Reviewed your accounts", "read"),
        content: JSON.stringify({
          customer: CUSTOMER.firstName,
          accounts: ACCOUNTS.map((a) => ({ label: a.label, balance: inr(a.balance), rate: a.rate })),
          monthly_income: inr(o.income),
          monthly_spend: inr(o.spend),
          savings_rate_pct: o.savingsRate,
          emergency_buffer_months: o.buffer,
          idle_cash: inr(o.idleCash),
          health_score: `${o.score}/100`,
          goals: GOALS.map((g) => ({ goal: g.label, progress: `${inr(g.saved)} / ${inr(g.target)}` })),
        }),
      };

    case "find_money_leaks":
      return {
        step: step(name, "Ran Money Leak Finder", "read"),
        content: JSON.stringify({
          total_recoverable_per_year: inr(MONEY_LEAKS.reduce((a, l) => a + l.annual, 0)),
          leaks: MONEY_LEAKS.map((l) => ({ ...l, annual: inr(l.annual) })),
        }),
      };

    case "explain_charge": {
      const q = String(input.query || "").toLowerCase();
      let answer =
        "I couldn't find a charge matching that. Could you share the date or amount?";
      if (q.includes("147"))
        answer =
          "Two ₹147 items this month: (1) QUICKCLEAN+ AUTOPAY — a subscription you signed up for and likely forgot; (2) SMS ALERT CHARGES — SBI's quarterly fee for transaction SMS. You can cancel the first and switch the second to free app notifications.";
      else if (q.includes("sms")) answer = "₹147 SMS ALERT CHARGES is SBI's quarterly fee for sending transaction SMS. Switching to free in-app notifications removes it.";
      else if (q.includes("netflix")) answer = "₹649 is your monthly Netflix subscription, debited on the 4th.";
      return { step: step(name, "Explained the charge", "read"), content: answer };
    }

    case "analyze_purchase": {
      const amt = Number(input.amount) || 0;
      const item = String(input.item || "purchase");
      const surplus = o.income - o.spend;
      const bufferAfter = o.savings - amt;
      const monthsCover = +(bufferAfter / o.spend).toFixed(1);
      const opportunity = Math.round(amt * 0.071); // 1yr in RD
      let verdict: "Buy" | "Wait" | "Don't";
      let why: string;
      let plan: string;
      if (amt <= surplus) {
        verdict = "Buy";
        why = `It fits inside this month's surplus (${inr(surplus)}) without touching your emergency fund.`;
        plan = "Go ahead — pay from savings, not EMI.";
      } else if (bufferAfter >= o.spend) {
        verdict = "Wait";
        why = `Affordable, but paying now drops your buffer to ${monthsCover} months and costs ~${inr(opportunity)}/yr in lost RD interest.`;
        const perMonth = Math.ceil((amt - surplus) / 3 / 100) * 100;
        plan = `Save ${inr(perMonth)}/mo for 3 months and buy it guilt-free. I can set that aside automatically.`;
      } else {
        verdict = "Don't";
        why = `This would pull your emergency buffer below one month of expenses — too risky right now.`;
        plan = "Hold off. Let's rebuild the buffer first, then revisit in a couple of months.";
      }
      return {
        step: step(name, `Analysed: ${item}`, "advise"),
        content: JSON.stringify({ item, price: inr(amt), verdict, why, plan, monthly_surplus: inr(surplus), buffer_after: `${monthsCover} months`, opportunity_cost_per_year: inr(opportunity) }),
      };
    }

    case "emi_loan_advisor": {
      const P = Number(input.amount) || 0;
      const n = Number(input.tenure_months) || 12;
      const r = PRODUCTS.personalLoan.rate / 1200;
      const emi = Math.round((P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
      const total = emi * n;
      const interest = total - P;
      const surplus = o.income - o.spend;
      const affordable = emi <= surplus * 0.5;
      return {
        step: step(name, "Ran loan / EMI analysis", "advise"),
        content: JSON.stringify({
          product: PRODUCTS.personalLoan.label,
          rate_pa: PRODUCTS.personalLoan.rate,
          emi: inr(emi),
          tenure_months: n,
          total_repayment: inr(total),
          total_interest: inr(interest),
          fits_cashflow: affordable,
          note: affordable
            ? `The ${inr(emi)} EMI is under half your monthly surplus (${inr(surplus)}), so it's comfortable.`
            : `The ${inr(emi)} EMI is heavy against your surplus (${inr(surplus)}). Consider a longer tenure or a smaller amount.`,
        }),
      };
    }

    case "check_payee_safety": {
      const ctx = String(input.payee || "").toLowerCase();
      const scammy = ["kyc", "blocked", "lottery", "reward", "refund", "otp", "urgent", "verify", "unfreeze", "electricity bill disconnect", "customs"];
      const hit = scammy.find((k) => ctx.includes(k));
      const risk = hit ? "HIGH" : "LOW";
      return {
        step: step(name, "Fraud Guardian checked the payee", "protect"),
        content: JSON.stringify({
          risk,
          verdict: hit ? "BLOCK" : "Looks ok — still verify the person",
          reason: hit
            ? `This matches a known scam pattern ("${hit}"). SBI never asks you to pay to 'update KYC' or 'unblock' an account. Do NOT send money or share OTP.`
            : "No obvious scam markers, but confirm you know the recipient before sending.",
        }),
      };
    }

    case "get_failed_transactions": {
      const failed = TXNS.filter((t) => t.flag === "failed");
      return {
        step: step(name, "Found stuck transactions", "read"),
        content: JSON.stringify({ failed: failed.map((t) => ({ id: t.id, date: t.date, desc: t.desc, amount: inr(t.amount) })) }),
      };
    }

    default: {
      // ACTION tools — Guardian first
      if (ACTION_TOOLS.has(name)) {
        const g = guardian(name, input);
        if (!g.ok) {
          return {
            step: step(name, `Guardian held: ${g.entry.action}`, "action"),
            audit: g.entry,
            content: JSON.stringify({ executed: false, vetoed_by_guardian: true, reason: g.entry.reason }),
          };
        }
        let result: any = { executed: true, guardian: "approved" };
        if (name === "move_to_rd") result.message = `Moved ${inr(Number(input.amount))} into a 7.1% SBI Recurring Deposit. New savings balance: ${inr(overview().savings - Number(input.amount))}.`;
        if (name === "start_autosave") result.message = `Auto-save of ${inr(Number(input.amount))} ${input.frequency} is live. You can pause it anytime.`;
        if (name === "file_dispute") result.message = `Dispute raised (ref CMS${Math.floor(Math.random() * 90000 + 10000)}). I'll track it and escalate at T+3 days if unresolved.`;
        if (name === "cancel_subscription") result.message = `Cancelled ${input.name}. That stops the recurring debit immediately.`;
        return { step: step(name, g.entry.action, "action"), audit: g.entry, content: JSON.stringify(result) };
      }
      return { step: step(name, name, "read"), content: JSON.stringify({ error: "unknown tool" }) };
    }
  }
}
