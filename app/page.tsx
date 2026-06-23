"use client";

import { useEffect, useRef, useState } from "react";
import { ACCOUNTS, GOALS, overview, inr, CUSTOMER } from "@/lib/bank";
import type { ToolStep, AuditEntry } from "@/lib/tools";

type Msg = { role: "user" | "assistant"; content: string; steps?: ToolStep[] };

const QUICK = [
  "Where am I losing money?",
  "Should I buy a ₹80,000 phone?",
  "Why was I charged ₹147?",
  "My ₹2,000 UPI failed — fix it",
  "Someone is asking me to pay ₹5,000 to unblock my account",
];

const NUDGES = [
  { icon: "💸", title: "₹40,000 idle for 18 days", sub: "Earning 2.7%. An RD pays 7.1%.", prompt: "I have ₹40,000 sitting idle — what should I do?" },
  { icon: "🔁", title: "₹2,000 UPI never credited", sub: "Failed on 12 Jun. I can resolve it.", prompt: "My ₹2,000 UPI failed — fix it" },
  { icon: "🧾", title: "Two unused subscriptions", sub: "₹1,646/mo on QuickClean+ & FitPro.", prompt: "Where am I losing money?" },
];

const KIND: Record<ToolStep["kind"], { c: string; label: string }> = {
  read: { c: "text-brand", label: "Insight" },
  advise: { c: "text-teal", label: "Advisor" },
  protect: { c: "text-gold", label: "Fraud Shield" },
  action: { c: "text-teal", label: "Action" },
};

export default function Home() {
  const o = overview();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [demo, setDemo] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    const next = [...messages, { role: "user" as const, content: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map((m) => ({ role: m.role, content: m.content })) }),
      });
      const data = await res.json();
      setMessages((m) => [...m, { role: "assistant", content: data.reply || "…", steps: data.steps }]);
      if (data.audit?.length) setAudit((a) => [...data.audit, ...a]);
      if (data.demo) setDemo(true);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Network hiccup — please try again." }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1180px] px-4 py-6">
      {/* header */}
      <header className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal/15 border border-teal/40 grid place-items-center">
            <Robot />
          </div>
          <div>
            <div className="text-xl font-bold leading-tight">
              SBI <span className="text-teal">Sarthi</span>
            </div>
            <div className="text-xs text-slate2">Your Personal AI Banker · banking that acts for you</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-semibold">{CUSTOMER.name}</div>
          <div className="text-xs text-slate2">{CUSTOMER.segment} · {CUSTOMER.city}</div>
        </div>
      </header>

      <div className="grid lg:grid-cols-[1fr_330px] gap-5">
        {/* chat column */}
        <section className="glass rounded-3xl flex flex-col h-[74vh] min-h-[560px] overflow-hidden">
          <div ref={scroller} className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && <Welcome onPick={send} />}
            {messages.map((m, i) => (
              <Bubble key={i} m={m} />
            ))}
            {loading && <Thinking />}
          </div>

          {/* quick chips */}
          <div className="px-4 pt-2 flex gap-2 flex-wrap">
            {QUICK.map((q) => (
              <button
                key={q}
                onClick={() => send(q)}
                disabled={loading}
                className="text-xs px-3 py-1.5 rounded-full border border-brand/30 text-[#cfe0ff] hover:bg-brand/15 transition disabled:opacity-40"
              >
                {q}
              </button>
            ))}
          </div>

          {/* input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="p-4 flex items-center gap-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Sarthi anything — type or speak…"
              className="flex-1 bg-navy-2/70 border border-line/20 rounded-full px-5 py-3 text-sm outline-none focus:border-teal/60 placeholder:text-slate2"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-12 h-12 rounded-full bg-teal grid place-items-center disabled:opacity-40 hover:bg-teal-deep transition"
              aria-label="Send"
            >
              <Send />
            </button>
          </form>
        </section>

        {/* sidebar */}
        <aside className="space-y-4">
          {demo && (
            <div className="rounded-2xl bg-gold/10 border border-gold/30 text-gold text-xs px-4 py-2.5">
              Demo mode — running on a built-in script. Add an <b>ANTHROPIC_API_KEY</b> to power Sarthi with live AI reasoning.
            </div>
          )}

          {/* snapshot */}
          <div className="glass rounded-2xl p-4">
            <div className="text-xs text-slate2 mb-2">YOUR MONEY</div>
            {ACCOUNTS.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-1.5">
                <span className="text-sm text-[#cfe0ff]">{a.label}</span>
                <span className={`text-sm font-semibold ${a.balance < 0 ? "text-gold" : ""}`}>{inr(a.balance)}</span>
              </div>
            ))}
            <div className="h-px bg-line/15 my-2" />
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate2">Financial health</span>
              <span className="text-sm font-bold text-teal">{o.score}/100</span>
            </div>
          </div>

          {/* proactive nudges */}
          <div className="glass rounded-2xl p-4">
            <div className="text-xs text-slate2 mb-3">SARTHI NOTICED</div>
            <div className="space-y-2">
              {NUDGES.map((n) => (
                <button
                  key={n.title}
                  onClick={() => send(n.prompt)}
                  className="w-full text-left rounded-xl bg-navy-2/60 hover:bg-navy-3/70 border border-line/10 p-3 transition"
                >
                  <div className="flex items-start gap-2">
                    <span className="text-lg leading-none">{n.icon}</span>
                    <div>
                      <div className="text-sm font-semibold">{n.title}</div>
                      <div className="text-xs text-slate2">{n.sub}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* guardian log */}
          <div className="glass rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Shield />
              <span className="text-xs text-slate2">TRUST &amp; COMPLIANCE GUARDIAN</span>
            </div>
            {audit.length === 0 ? (
              <div className="text-xs text-slate2">Every action Sarthi takes is vetted and logged here.</div>
            ) : (
              <div className="space-y-2">
                {audit.map((a, i) => (
                  <div key={i} className="text-xs animate-fade-up">
                    <div className="flex items-center gap-1.5">
                      <span className={a.verdict === "vetoed" ? "text-gold" : "text-teal"}>
                        {a.verdict === "vetoed" ? "⊘ vetoed" : a.verdict === "approved" ? "✓ approved" : "• logged"}
                      </span>
                      <span className="font-medium text-[#cfe0ff]">{a.action}</span>
                    </div>
                    <div className="text-slate2 pl-4">{a.reason}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      <footer className="text-center text-xs text-slate2 mt-6">
        SBI Hackathon @ GFF 2026 · Problem statement: Digital Engagement · Prototype by Siddhant Bhaisare. Demo data is fictional.
      </footer>
    </main>
  );
}

function Welcome({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="animate-fade-up">
      <div className="text-lg font-semibold mb-1">Namaste {CUSTOMER.firstName} 👋</div>
      <p className="text-sm text-slate2 max-w-md mb-4">
        I'm Sarthi. I watch your money, advise you honestly, act to resolve problems, and protect you from fraud — in plain language. Here's what I noticed today:
      </p>
      <div className="grid sm:grid-cols-3 gap-2">
        {NUDGES.map((n) => (
          <button
            key={n.title}
            onClick={() => onPick(n.prompt)}
            className="text-left rounded-xl bg-navy-2/60 hover:bg-navy-3/70 border border-line/10 p-3 transition"
          >
            <div className="text-lg">{n.icon}</div>
            <div className="text-sm font-semibold mt-1">{n.title}</div>
            <div className="text-xs text-slate2">{n.sub}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Bubble({ m }: { m: Msg }) {
  const user = m.role === "user";
  return (
    <div className={`flex ${user ? "justify-end" : "justify-start"} animate-fade-up`}>
      <div className={`max-w-[82%] ${user ? "" : "flex gap-2.5"}`}>
        {!user && (
          <div className="w-8 h-8 shrink-0 rounded-xl bg-teal/15 border border-teal/40 grid place-items-center mt-0.5">
            <Robot small />
          </div>
        )}
        <div>
          {!user && m.steps && m.steps.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-1.5">
              {m.steps.map((s, i) => (
                <span key={i} className="text-[11px] px-2 py-0.5 rounded-full bg-navy-3/70 border border-line/10">
                  <span className={KIND[s.kind].c}>{KIND[s.kind].label}</span>
                  <span className="text-slate2"> · {s.label}</span>
                </span>
              ))}
            </div>
          )}
          <div
            className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
              user ? "bg-brand-deep text-white" : "bg-navy-2/80 border border-line/10"
            }`}
            dangerouslySetInnerHTML={{ __html: fmt(m.content) }}
          />
        </div>
      </div>
    </div>
  );
}

function Thinking() {
  return (
    <div className="flex gap-2.5 animate-fade-up">
      <div className="w-8 h-8 rounded-xl bg-teal/15 border border-teal/40 grid place-items-center">
        <Robot small />
      </div>
      <div className="bg-navy-2/80 border border-line/10 rounded-2xl px-4 py-3 flex gap-1.5 items-center">
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-1.5 h-1.5 rounded-full bg-teal animate-pulse2" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
        <span className="text-xs text-slate2 ml-1">Sarthi is working…</span>
      </div>
    </div>
  );
}

// minimal markdown-ish: **bold** + line breaks, escaped
function fmt(s: string) {
  const esc = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

/* ---- tiny inline icons ---- */
function Robot({ small }: { small?: boolean }) {
  const s = small ? 18 : 24;
  return (
    <svg width={s} height={s} viewBox="0 0 100 100" fill="none">
      <line x1="50" y1="14" x2="50" y2="26" stroke="#12C58E" strokeWidth="6" strokeLinecap="round" />
      <circle cx="50" cy="12" r="6" fill="#12C58E" />
      <rect x="22" y="26" width="56" height="44" rx="13" fill="#12C58E" />
      <circle cx="39" cy="46" r="6.5" fill="#0B1A38" />
      <circle cx="61" cy="46" r="6.5" fill="#0B1A38" />
      <rect x="38" y="58" width="24" height="6" rx="3" fill="#0B1A38" />
    </svg>
  );
}
function Send() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M4 12l16-8-6 16-3-7-7-1z" fill="#fff" />
    </svg>
  );
}
function Shield() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="#12C58E">
      <path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5l8-3z" />
    </svg>
  );
}
