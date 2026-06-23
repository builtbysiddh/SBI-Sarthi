# SBI Sarthi — Your Personal AI Banker 🤖🏦

> An **agentic AI personal banker** for every Indian. Honest, proactive, zero-effort banking — built for the **SBI Hackathon @ GFF 2026** (theme: *Agentic AI*, problem statement: **Digital Engagement**).

![SBI Sarthi — agentic AI personal banker](docs/screenshot.png)

SBI serves ~50 crore Indians, but a real personal banker is a privilege of the wealthy few. **Sarthi gives every customer one** — an agent that understands your money, advises you *honestly* (it will tell you **not** to buy), resolves problems end-to-end ("resolution, not redirection"), and protects you from fraud — all gated by a built-in **Trust & Compliance Guardian**.

This repo is a working prototype: a chat-first banking companion powered by a **frontier LLM** with real tool-use over a mock SBI account + Account-Aggregator-style data.

---

## ✨ What it does (live, in the demo)

| Ask Sarthi… | What happens |
|---|---|
| *"Where am I losing money?"* | **Money Leak Finder** surfaces junk subscriptions, idle cash & mystery fees — with the ₹ impact and a one-tap fix |
| *"Should I buy a ₹80,000 phone?"* | The **honest decision agent** weighs affordability, buffer & opportunity cost → **Buy / Wait / Don't** + a plan |
| *"Why was I charged ₹147?"* | Plain-language explanation of any debit |
| *"My ₹2,000 UPI failed"* | Agentic **dispute resolution** — files, tracks, auto-escalates |
| *"Someone wants ₹5,000 to unblock my account"* | Real-time **Fraud Guardian** blocks the scam before money moves |

Every money-moving **action** is independently vetted by the **Trust & Compliance Guardian** (best-interest + limits) and written to an auditable log — the layer that makes autonomous banking AI safe to deploy.

---

## 🏗️ Architecture

```
Browser (Next.js UI)
        │  POST /api/chat   { messages }
        ▼
Agent loop (lib/agent.ts)  ──►  LLM agent (tool-use)
        │                         │ plans + calls tools
        │  ◄── tool_result ───────┘
        ▼
Tools (lib/tools.ts)  ── read / advise / protect / ACTION
        │
   Trust & Compliance Guardian  ── vets every ACTION, logs an audit entry
        │
Mock SBI account + AA data (lib/bank.ts)   ← swap for real core-banking / AA APIs
```

- **Multi-agent-style tool surface:** Insight · Advisor · Fraud Shield · Action tools.
- **Human-in-the-loop:** the agent explains and asks before any money movement; the Guardian can veto.
- **Grounded:** the agent never invents numbers — it calls tools for real data.

---

## 🚀 Run locally

```bash
npm install
cp .env.example .env.local       # add your ANTHROPIC_API_KEY (optional — see below)
npm run dev                      # http://localhost:3000
```

**No API key?** The app still runs in **Demo Mode** — a built-in script drives Sarthi through the hero flows so the deployment always works. Add `ANTHROPIC_API_KEY` to switch on live AI reasoning.

## ☁️ Deploy (Vercel)

1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add the env var **`ANTHROPIC_API_KEY`** (Project → Settings → Environment Variables). *(Skip to ship in Demo Mode.)*
4. Deploy.

---

## 🧰 Tech stack

Next.js 14 (App Router) · TypeScript · Tailwind CSS · LLM SDK with adaptive thinking + a manual tool-use loop. Designed to drop onto India Stack rails (Account Aggregator, UPI, DigiLocker, Bhashini) in production.

## 🗺️ Roadmap

- Streaming responses + voice-first (Bhashini) for vernacular/Bharat reach
- Real Account Aggregator (Sahamati) + core-banking integration
- Persistent memory, consent ledger & immutable audit log
- Bank Mitra co-pilot mode

---

*Prototype by **Siddhant Bhaisare** · solo entry · SBI Hackathon @ GFF 2026. Demo data is fictional; not affiliated with State Bank of India.*
