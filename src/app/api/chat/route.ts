import { NextRequest, NextResponse } from "next/server";
import { buildSystemInstruction } from "@/lib/portfolio-context";
import { Locale } from "@/types/site";

interface ChatRequestBody {
  message?: unknown;
  locale?: unknown;
}

interface GroqStreamChunk {
  choices?: Array<{
    delta?: {
      content?: string;
    };
  }>;
}

const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const MAX_MESSAGE_LENGTH = 500;

export async function POST(request: NextRequest): Promise<Response> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { detail: "AI service is not configured." },
      { status: 500 }
    );
  }

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ detail: "Invalid JSON payload." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const locale: Locale = body.locale === "fa" ? "fa" : "en";

  if (!message || message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { detail: "Message must be between 1 and 500 characters." },
      { status: 400 }
    );
  }

  const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL;

  const upstreamResponse = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.4,
        max_tokens: 512,
        messages: [
          { role: "system", content: buildSystemInstruction(locale) },
          { role: "user", content: message },
        ],
      }),
    }
  );

  if (!upstreamResponse.ok || !upstreamResponse.body) {
    const errorText = await upstreamResponse.text().catch(() => "");
    console.error("Groq API Error:", upstreamResponse.status, errorText);
    return NextResponse.json(
      { detail: `Groq (${upstreamResponse.status}): ${errorText.slice(0, 180)}` },
      { status: 502 }
    );
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8");
  const upstreamReader = upstreamResponse.body.getReader();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = "";
      try {
        while (true) {
          const { value, done } = await upstreamReader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const event of events) {
            const dataLine = event
              .split("\n")
              .find((line) => line.startsWith("data: "));
            if (!dataLine) continue;

            const rawJson = dataLine.slice(6).trim();
            if (!rawJson || rawJson === "[DONE]") continue;

            try {
              const parsed = JSON.parse(rawJson) as GroqStreamChunk;
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`)
                );
              }
            } catch {
              // Ignore malformed partial SSE chunks from upstream
            }
          }
        }
      } finally {
        upstreamReader.releaseLock();
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}