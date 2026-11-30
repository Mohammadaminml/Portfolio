"use client";

import { FiMessageSquare, FiSend, FiX } from "react-icons/fi";
import { Locale } from "@/types/site";
import { useAiAssistant } from "@/hooks/useAiAssistant";

interface AiAssistantProps {
  locale: Locale;
}

export function AiAssistant({ locale }: AiAssistantProps) {
  const {
    isFa,
    open,
    setOpen,
    input,
    setInput,
    loading,
    messages,
    messagesEndRef,
    handleSubmit,
  } = useAiAssistant(locale);

  return (
    <div className="fixed bottom-5 end-5 z-50">
      {open ? (
        <div
          role="dialog"
          aria-label={isFa ? "دستیار هوشمند پورتفولیو" : "AI Portfolio Assistant"}
          className="flex h-[460px] w-[340px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl sm:w-[380px]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <span className="text-sm font-bold">
              {isFa ? "دستیار هوشمند رزومه (AI)" : "AI Resume Assistant"}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={isFa ? "بستن" : "Close"}
              className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 leading-relaxed ${
                  msg.role === "user"
                    ? "ms-auto bg-[var(--accent)] text-white"
                    : "me-auto bg-[var(--surface-muted)] text-[var(--text)]"
                }`}
              >
                {msg.content || (loading ? "..." : "")}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[var(--border)] p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder={isFa ? "سوالت را بنویس..." : "Ask a question..."}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={isFa ? "ارسال" : "Send"}
              className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-white disabled:opacity-50"
            >
              <FiSend className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isFa ? "باز کردن دستیار هوشمند" : "Open AI Assistant"}
          className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105"
        >
          <FiMessageSquare className="h-4 w-4" />
          <span>{isFa ? "سوال از AI" : "Ask AI"}</span>
        </button>
      )}
    </div>
  );
}