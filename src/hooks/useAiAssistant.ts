"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Locale } from "@/types/site";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface StreamPayload {
  delta?: string;
}

interface ErrorPayload {
  detail?: string;
}

export function useAiAssistant(locale: Locale) {
  const isFa = locale === "fa";
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      content: isFa
        ? "سلام! هر سوالی درباره رزومه، مهارت‌ها یا پروژه‌های محمدامین دارید بپرسید."
        : "Hi! Ask me anything about Mohammadamin's resume, skills, or projects.",
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const history = messages
      .filter((msg) => msg.id !== "welcome" && msg.content.trim().length > 0)
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;

    setInput("");
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed },
      { id: assistantMsgId, role: "assistant", content: "" },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, locale, history }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as ErrorPayload;
        throw new Error(errData.detail || "Request failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const parsed = JSON.parse(line.slice(6)) as StreamPayload;
          if (parsed.delta) {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMsgId
                  ? { ...msg, content: msg.content + parsed.delta }
                  : msg
              )
            );
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;

      const fallbackMsg =
        err instanceof Error && err.message
          ? err.message
          : isFa
            ? "خطا در ارتباط با دستیار هوشمند."
            : "Failed to reach the AI assistant.";

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMsgId ? { ...msg, content: fallbackMsg } : msg
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return {
    isFa,
    open,
    setOpen,
    input,
    setInput,
    loading,
    messages,
    messagesEndRef,
    handleSubmit,
  };
}