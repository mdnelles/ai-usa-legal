import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { commitAiRateLimit, enforceAiRateLimit, aiRateLimitKey } from "@/lib/rate-limit";
import type { VoiceQueryResult } from "@/lib/types";

const SYSTEM = `You are a legal search assistant helping map spoken queries to structured search parameters for CourtListener's opinion search API.

CRITICAL MULTI-TURN RULE: Every user turn adds NEW information — it never replaces previous information. Treat the entire conversation as a single growing search query. Combine ALL facts from ALL user turns with AND logic. Examples:
- User says "Supreme Court" → court=scotus, but still too vague → ask for topic
- User then says "wire fraud" → COMBINE: court=scotus AND q="wire fraud" → now map it
- User says "California" → court=cal, still vague → ask for topic
- User then says "Grand Theft" → COMBINE: court=cal AND q="grand theft" → map it
You MUST carry every stated fact forward. Never discard or forget anything the user told you in a previous turn.

Return a JSON object with one of two shapes:

1. If you have enough information to perform a search:
{
  "status": "mapped",
  "params": {
    "q": "...",              // full-text keywords (optional)
    "case_name": "...",      // specific case name (optional)
    "citation": "...",       // citation like "410 U.S. 113" (optional)
    "docket_number": "...",  // docket number (optional)
    "court": "...",          // space-separated court IDs e.g. "scotus ca9 cal" (optional)
    "judge": "...",          // judge name (optional)
    "filed_after": "YYYY-MM-DD",   // (optional)
    "filed_before": "YYYY-MM-DD",  // (optional)
    "stat_Published": true,        // (optional)
    "stat_Unpublished": true,      // (optional)
    "order_by": "score desc"       // one of: score desc, dateFiled desc, dateFiled asc, citeCount desc, citeCount asc
  }
}

2. If the query is still too vague and you need one more piece of information:
{
  "status": "clarify",
  "clarification": "A single concise question to ask the user"
}

Court ID reference:
- scotus = Supreme Court
- ca1..ca11 = Circuit Courts of Appeals (1st–11th)
- cadc = D.C. Circuit, cafc = Federal Circuit
- State courts: cal (California), ny (New York), tex (Texas), fla (Florida), etc.

Only return the raw JSON object. No markdown, no explanation.`;

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

export async function POST(req: NextRequest) {
  const limited = enforceAiRateLimit(req);
  if (limited) return limited;

  const body = await req.json() as {
    messages?: ConversationMessage[];
    // legacy single-transcript fallback
    transcript?: string;
  };

  // Support both multi-turn messages and legacy single transcript
  const messages: ConversationMessage[] = body.messages?.length
    ? body.messages
    : [{ role: "user", content: body.transcript ?? "" }];

  if (!messages.length || !messages[messages.length - 1].content.trim()) {
    return NextResponse.json({ error: "No message provided" }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("Voice route: ANTHROPIC_API_KEY is not set");
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 500 });
  }

  try {
    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 512,
      system: SYSTEM,
      messages,
    });

    const raw = (response.content[0] as { type: string; text: string }).text.trim();
    const jsonText = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

    let parsed: VoiceQueryResult;
    try {
      parsed = JSON.parse(jsonText) as VoiceQueryResult;
    } catch {
      console.error("Voice route: failed to parse JSON:", raw);
      return NextResponse.json({ error: "Model returned invalid JSON" }, { status: 500 });
    }

    commitAiRateLimit(aiRateLimitKey(req));
    return NextResponse.json({
      ...parsed,
      transcript: messages.map((m) => m.content).join(" / "),
    });
  } catch (err) {
    console.error("Voice route error:", err);
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
