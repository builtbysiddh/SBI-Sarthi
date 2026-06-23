import { NextRequest, NextResponse } from "next/server";
import { runAgent, type ChatMessage } from "@/lib/agent";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : [];
    if (messages.length === 0) {
      return NextResponse.json({ error: "no messages" }, { status: 400 });
    }
    const result = await runAgent(messages.slice(-12));
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "agent error" }, { status: 500 });
  }
}
