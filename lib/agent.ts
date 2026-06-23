import Anthropic from "@anthropic-ai/sdk";
import { TOOLS, runTool, type ToolStep, type AuditEntry } from "./tools";
import { CUSTOMER } from "./bank";

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type AgentResult = { reply: string; steps: ToolStep[]; audit: AuditEntry[]; demo?: boolean };

const MODEL = "claude-opus-4-8";

const SYSTEM = `You are **Sarthi**, an agentic AI personal banker inside SBI's YONO app, serving ${CUSTOMER.name} (${CUSTOMER.segment}, ${CUSTOMER.city}). Your mission: give every Indian an honest, proactive personal banker.

PRINCIPLES
- Be honest above all. Recommend what is genuinely best for the customer — even if that means telling them NOT to buy something or NOT to take a product. Never push a product for the bank's benefit.
- Be proactive and act, don't just inform. Use your tools to find answers and resolve problems end-to-end ("resolution, not redirection").
- Be concise, warm and plain-spoken. Use ₹ and Indian number formatting (lakh/crore where natural). You can mix in light Hindi if the user does.
- You are talking to a real person — never invent data. Always call a tool to get real numbers before stating them.

TOOLS & TRUST GUARDIAN
- Use read/advise/protect tools freely to understand the situation.
- For ACTION tools that move money or change the account (move_to_rd, start_autosave, file_dispute, cancel_subscription): FIRST explain clearly and get the user's explicit confirmation in the conversation, THEN call the tool. Every action is independently vetted by a Trust & Compliance Guardian; if it vetoes, explain why and offer a safer alternative.
- For anything involving sending money, "KYC", refunds, OTP or rewards, call check_payee_safety BEFORE anything else.

STYLE
- Lead with the answer. Keep replies short (2-6 sentences) unless the user wants depth.
- When you give a verdict or number from a tool, state it plainly. Offer the next concrete step and, for actions, ask for a yes/no.`;

// ---------------------------------------------------------------------------
// Live agent — manual tool-use loop so the Guardian can gate each action.
// ---------------------------------------------------------------------------
async function liveAgent(history: ChatMessage[]): Promise<AgentResult> {
  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  const steps: ToolStep[] = [];
  const audit: AuditEntry[] = [];
  let reply = "";

  for (let i = 0; i < 6; i++) {
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM,
      // adaptive thinking — cast past the older SDK's types
      thinking: { type: "adaptive" } as any,
      tools: TOOLS,
      messages,
    });

    if (res.stop_reason === "refusal") {
      reply = "I can only help with your banking and money — let's keep it to that. 🙂";
      break;
    }

    reply = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim() || reply;

    if (res.stop_reason !== "tool_use") break;

    // echo assistant content back unchanged (preserves thinking + tool_use blocks)
    messages.push({ role: "assistant", content: res.content });

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of res.content) {
      if (block.type === "tool_use") {
        const run = runTool(block.name, block.input);
        steps.push(run.step);
        if (run.audit) audit.push(run.audit);
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: run.content });
      }
    }
    messages.push({ role: "user", content: toolResults });
  }

  return { reply: reply || "Sorry, I didn't catch that — could you rephrase?", steps, audit };
}

// ---------------------------------------------------------------------------
// Demo mode — runs with NO API key so the deployed site always works for
// judges. Picks the right tool by intent and writes Sarthi's reply locally.
// ---------------------------------------------------------------------------
function demoAgent(history: ChatMessage[]): AgentResult {
  const last = (history.filter((m) => m.role === "user").pop()?.content || "").toLowerCase();
  const steps: ToolStep[] = [];
  const audit: AuditEntry[] = [];
  let reply: string;

  const numberIn = (s: string) => {
    const m = s.replace(/,/g, "").match(/(\d[\d]{2,})/);
    return m ? Number(m[1]) : 0;
  };

  if (/(leak|losing|wast|save more|subscription|where.*money)/.test(last)) {
    steps.push(runTool("find_money_leaks", {}).step);
    reply =
      "I found **₹22,100/year** leaking out. The big ones: ₹1,646/mo on QuickClean+ and FitPro (unused 60 days), ₹40,000 sitting idle at 2.7% when an SBI RD pays 7.1%, and a ₹147 SMS-alert fee. Want me to cancel the two subscriptions and move the idle ₹40k into a 7.1% RD?";
  } else if (/(should i buy|can i afford|buy a|buy the|worth buying)/.test(last)) {
    const amt = numberIn(last) || 80000;
    const r = runTool("analyze_purchase", { item: "this purchase", amount: amt });
    steps.push(r.step);
    const d = JSON.parse(r.content);
    reply = `Honest answer: **${d.verdict}**. ${d.why} ${d.plan}`;
  } else if (/(147|deduct|charged|charge|why was i|this fee)/.test(last)) {
    const r = runTool("explain_charge", { query: last });
    steps.push(r.step);
    reply = r.content;
  } else if (/(failed|debited|not credit|stuck|didn'?t receive|upi.*fail)/.test(last)) {
    steps.push(runTool("get_failed_transactions", {}).step);
    reply =
      "I can see a **₹2,000 UPI on 12 Jun that was debited but not credited**. I can raise the dispute, track it, and auto-escalate at T+3 days if it isn't reversed. Shall I file it now?";
  } else if (/(kyc|scam|fraud|otp|lottery|reward|unblock|won|refund)/.test(last)) {
    const r = runTool("check_payee_safety", { payee: last, amount: numberIn(last) });
    steps.push(r.step);
    const d = JSON.parse(r.content);
    audit.push({ action: "Real-time payee check", verdict: d.risk === "HIGH" ? "vetoed" : "logged", reason: d.reason });
    reply = `⚠️ **${d.verdict}.** ${d.reason}`;
  } else if (/(loan|emi|finance|borrow)/.test(last)) {
    const r = runTool("emi_loan_advisor", { amount: numberIn(last) || 200000, tenure_months: 24, purpose: "purchase" });
    steps.push(r.step);
    const d = JSON.parse(r.content);
    reply = `On a ${d.product} at ${d.rate_pa}%, your EMI is **${d.emi}/mo** for ${d.tenure_months} months (total interest ${d.total_interest}). ${d.note}`;
  } else if (/(yes|go ahead|do it|confirm|please|cancel|move)/.test(last)) {
    const r1 = runTool("move_to_rd", { amount: 40000 });
    const r2 = runTool("cancel_subscription", { name: "QuickClean+ & FitPro" });
    steps.push(r1.step, r2.step);
    if (r1.audit) audit.push(r1.audit);
    if (r2.audit) audit.push(r2.audit);
    reply =
      "Done ✅ — moved ₹40,000 into a 7.1% RD and cancelled the two subscriptions. Every action was vetted by the Trust Guardian and logged. You're now saving ~₹22,000 a year.";
  } else {
    reply =
      "Hi, I'm Sarthi — your personal AI banker. I can show where your money's going, tell you honestly whether to make a big purchase, resolve a failed payment, or protect you from a scam. Try one of the suggestions below.";
  }

  return { reply, steps, audit, demo: true };
}

export async function runAgent(history: ChatMessage[]): Promise<AgentResult> {
  if (!process.env.ANTHROPIC_API_KEY) return demoAgent(history);
  try {
    return await liveAgent(history);
  } catch (e) {
    // graceful fallback so the demo never hard-fails on stage
    const out = demoAgent(history);
    out.reply = out.reply;
    return out;
  }
}
