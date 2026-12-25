"use client";

import * as React from "react";
import Link from "next/link";
import { MessageCircle, Send, X } from "lucide-react";
import { Sparkle } from "@/components/brand/sparkle";
import { cn } from "@/lib/utils";

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

const QUICK_PROMPTS = [
  "Hours & location",
  "Eyebrow threading price",
  "Memberships & combos",
  "How do I book?",
];

export function SalonChatbot() {
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      role: "model",
      text: "Hi! Welcome to MK Salon & Spa in Pickerington. Ask me about threading, lashes, facials, memberships, or hours.",
    },
  ]);

  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", text: clean }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = (await res.json()) as { reply?: string };
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          text:
            data.reply ||
            "Please call us at +1 (614) 825-2255 or visit /book to reserve your spot.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: "Unable to reach the assistant right now. Please call +1 (614) 825-2255.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed right-4 bottom-20 z-50 md:right-6 md:bottom-6">
      {open ? (
        <div
          role="dialog"
          aria-label="MK Salon & Spa Assistant"
          className="flex h-[460px] w-[calc(100vw-2rem)] max-w-[360px] flex-col overflow-hidden rounded-[24px] border border-border bg-background shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border bg-surface-soft px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blush text-text">
                <Sparkle size={14} />
              </span>
              <div>
                <p className="text-sm font-semibold text-text">MK Assistant</p>
                <p className="text-[11px] text-text-muted">Pickerington, OH</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/book"
                className="rounded-full bg-text px-3 py-1 text-[11px] font-medium text-white hover:opacity-90"
              >
                Book
              </Link>
              <button
                type="button"
                aria-label="Close chat"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-text-muted hover:bg-white hover:text-text cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={cn(
                  "max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm",
                  m.role === "user"
                    ? "ml-auto bg-text text-white"
                    : "bg-surface-soft text-text"
                )}
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="max-w-[70%] rounded-2xl bg-surface-soft px-3.5 py-2 text-xs text-text-muted">
                Typing...
              </div>
            )}

            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="rounded-full border border-border bg-white px-3 py-1 text-[11px] font-medium text-text hover:bg-surface-soft cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-border bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about services, prices, hours..."
              className="h-10 flex-1 rounded-full border border-input bg-surface-soft px-4 text-xs text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:border-text sm:text-sm"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={loading || !input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-text text-white disabled:opacity-40 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open MK Salon chat assistant"
          className="flex h-13 items-center gap-2 rounded-full bg-text px-4 text-sm font-medium text-white shadow-xl transition-transform hover:scale-105 cursor-pointer"
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          <span className="hidden sm:inline">Ask MK</span>
        </button>
      )}
    </div>
  );
}
