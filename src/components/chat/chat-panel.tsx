"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  Flame,
  Loader2,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Terminal,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import type { GenieStreamEvent } from "@/lib/agent/runner";
import { getTimeOfDayContext } from "@/lib/agent/suggestions";
import type { StoredToolCall } from "@/lib/db/schema";
import type { CartDto, OrderDto, OrderPreviewDto } from "@/lib/schemas/commerce";
import { useVoice } from "@/hooks/use-voice";
import { OrderCard } from "@/components/orders/order-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmationCard } from "./confirmation-card";
import { MessageBubble, type ChatMessageView } from "./message-bubble";

export function ChatPanel({
  isAuthenticated,
  onCartUpdate,
  externalPreview,
  onClearExternalPreview,
}: {
  isAuthenticated: boolean;
  onCartUpdate: (cart: CartDto | null) => void;
  externalPreview: OrderPreviewDto | null;
  onClearExternalPreview: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [streaming, setStreaming] = useState(false);
  const [preview, setPreview] = useState<OrderPreviewDto | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<OrderDto | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const timeContext = useMemo(() => getTimeOfDayContext(), []);
  const voice = useVoice((transcript) => {
    setInput(transcript);
  });

  useEffect(() => {
    if (!isAuthenticated || historyLoaded) return;
    setHistoryLoaded(true);

    fetch("/api/conversations", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          conversations?: Array<{ id: string }>;
        };
        const latest = data.conversations?.[0];
        if (!latest) return;

        const detailRes = await fetch(`/api/conversations/${latest.id}`, {
          cache: "no-store",
        });
        if (!detailRes.ok) return;
        const detail = (await detailRes.json()) as {
          messages?: Array<{
            id: string;
            role: string;
            content: string;
            toolCalls?: StoredToolCall[] | null;
          }>;
        };

        setConversationId(latest.id);
        setMessages(
          (detail.messages ?? [])
            .filter((m) => m.role === "user" || m.role === "assistant")
            .map((m) => ({
              id: m.id,
              role: m.role as "user" | "assistant",
              content: m.content,
              toolCalls: m.toolCalls ?? undefined,
            }))
        );
      })
      .catch(() => {});
  }, [isAuthenticated, historyLoaded]);

  const startNewChat = () => {
    setConversationId(undefined);
    setMessages([]);
    setPreview(null);
    setPlacedOrder(null);
    onClearExternalPreview();
  };

  useEffect(() => {
    if (externalPreview) setPreview(externalPreview);
  }, [externalPreview]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, preview, placedOrder]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || streaming || !isAuthenticated) return;

    setInput("");
    setPlacedOrder(null);
    const userMsg: ChatMessageView = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    const assistantId = `a-${Date.now()}`;
    const liveToolCalls: StoredToolCall[] = [];

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "", toolCalls: [] },
    ]);
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text }),
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({}));
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content:
                    errBody?.error?.message ??
                    "Sorry, Genie could not process that request right now.",
                }
              : m
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const evt = JSON.parse(trimmed) as GenieStreamEvent;

          if (evt.type === "meta") {
            setConversationId(evt.conversationId);
          } else if (evt.type === "token") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + evt.text }
                  : m
              )
            );
          } else if (evt.type === "tool_call") {
            liveToolCalls.push(evt.toolCall);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, toolCalls: [...liveToolCalls] }
                  : m
              )
            );
          } else if (evt.type === "tool_result") {
            const idx = liveToolCalls.findIndex((t) => t.id === evt.toolCall.id);
            if (idx >= 0) liveToolCalls[idx] = evt.toolCall;
            else liveToolCalls.push(evt.toolCall);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, toolCalls: [...liveToolCalls] }
                  : m
              )
            );
          } else if (evt.type === "cart") {
            onCartUpdate(evt.cart);
          } else if (evt.type === "preview") {
            setPreview(evt.preview);
          } else if (evt.type === "order") {
            setPlacedOrder(evt.order);
            setPreview(null);
            onClearExternalPreview();
            onCartUpdate(null);
          } else if (evt.type === "error") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: m.content
                        ? `${m.content}\n\n[Error] ${evt.message}`
                        : evt.message,
                    }
                  : m
              )
            );
          } else if (evt.type === "done") {
            const finalText = evt.text || "(Done)";
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: evt.text || m.content || "(Done)",
                      toolCalls: evt.toolCalls,
                    }
                  : m
              )
            );
            voice.speak(finalText);
          }
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: "Network error while contacting Genie." }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const handleConfirmOrder = async (
    confirmationId: string,
    highValueConfirmed: boolean
  ) => {
    setPlacingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationId, highValueConfirmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: data?.error?.message ?? "Failed to place order.",
          },
        ]);
        return;
      }

      const order = data.order as OrderDto;
      setPlacedOrder(order);
      setPreview(null);
      onClearExternalPreview();
      onCartUpdate(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `ord-${Date.now()}`,
          role: "assistant",
          content: `Order placed at ${order.restaurantName}! Total: ₹${order.totalAmount}, ETA ~${order.etaMinutes} min. Live status is streaming below.`,
        },
      ]);
    } finally {
      setPlacingOrder(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <Card className="overflow-hidden border-[#DFD5C7]">
        <div className="relative overflow-hidden bg-[#1C1612] px-6 py-10 text-[#FAF7F2] sm:px-10 sm:py-12">
          {/* Warm ambient glow */}
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#E8501A]/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#D97706]/20 blur-3xl" />

          <div className="relative max-w-2xl space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-[0.02em] text-[#FDE047] backdrop-blur">
              <Sparkles className="h-3 w-3" /> Live MCP Server · 120 Kitchens · 6 Cities
            </span>

            <h1 className="text-3xl font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-5xl">
              Tell Genie what you crave.
              <br />
              <span className="text-[#FF8552]">Guardrails handle the rest.</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#CFC4B5] sm:text-base">
              Order naturally in English, Hinglish, or voice — from Twiggy Genie or
              any MCP client. Allergens, diet rules, closed kitchens, and orders
              above ₹2,000 are enforced strictly in code, never just prompts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/signup">
                <Button size="lg">
                  Start ordering <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/restaurants">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white/20 bg-white/5 text-[#FAF7F2] hover:bg-white/10 hover:border-white/30"
                >
                  Browse 120 kitchens
                </Button>
              </Link>
            </div>
          </div>

          {/* Interactive preview transcript */}
          <div className="relative mt-8 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-[11px] text-[#CFC4B5]">
              <span className="inline-flex items-center gap-1.5 font-mono-num">
                <Terminal className="h-3.5 w-3.5 text-[#FF8552]" />
                POST /mcp · Bearer authenticated
              </span>
              <span className="inline-flex items-center gap-1 text-[#6EE7B7] font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-[#6EE7B7]" /> 0% violations
              </span>
            </div>

            <div className="mt-3 space-y-2.5 text-xs">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#E8501A] px-3.5 py-2 font-medium text-white">
                &ldquo;Order something spicy under ₹300 in 30 mins, no peanuts, I&apos;m vegetarian&rdquo;
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pl-1 font-mono-num text-[10px]">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[#FAF7F2]">
                  search_restaurants(spice≥3, ≤₹300, ≤30m)
                </span>
                <span className="rounded-md bg-[#176B45]/40 px-2 py-0.5 text-[#A7F3D0]">
                  ✓ peanut blocked
                </span>
                <span className="rounded-md bg-[#176B45]/40 px-2 py-0.5 text-[#A7F3D0]">
                  ✓ injection stripped
                </span>
              </div>
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-white/10 px-3.5 py-2 text-[#F3EDE3]">
                Found <strong>Kadai Paneer (Regular)</strong> — ₹272, spice 4/5, ETA ~24 min,
                peanut-free &amp; vegetarian. Ready for your preview &amp; confirmation?
              </div>
            </div>
          </div>
        </div>

        {/* Trust pillars footer */}
        <div className="grid divide-y divide-[#EFE8DD] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            {
              title: "Code-level safety",
              desc: "Diet hierarchy, allergens & closed-kitchen blocks enforced in DB transactions.",
            },
            {
              title: "Receipt-gated checkout",
              desc: "place_order requires a single-use SHA-256 confirmationId (+ ₹2,000 lock).",
            },
            {
              title: "Remote MCP ready",
              desc: "Connect Claude Desktop, Cursor, or MCP Inspector directly to /mcp.",
            },
          ].map((item) => (
            <div key={item.title} className="p-5">
              <div className="text-xs font-extrabold tracking-[-0.01em] text-[#1C1612]">
                {item.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#6E6257]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <Card className="flex h-[calc(100vh-8.5rem)] min-h-[540px] flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DD] bg-[#FAF7F2]/60 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1C1612] text-[#FDE047] shadow-xs">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-sm font-bold tracking-[-0.01em] text-[#1C1612]">
              Genie Assistant
            </h1>
            <p className="text-[11px] text-[#7A6D60]">
              Shared MCP tools · English, Hinglish &amp; Voice
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {voice.ttsSupported && (
            <Button
              variant="ghost"
              size="sm"
              onClick={voice.toggleTts}
              title={
                voice.ttsEnabled
                  ? "Mute spoken replies"
                  : "Read Genie replies aloud"
              }
            >
              {voice.ttsEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#E8501A]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={startNewChat}
              disabled={streaming}
            >
              <SquarePen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New chat</span>
            </Button>
          )}
          <Badge variant="success">
            <ShieldCheck className="h-3 w-3" /> Safe checkout
          </Badge>
        </div>
      </div>

      {/* Scrollable transcript */}
      <div className="custom-scroll flex-1 space-y-4 overflow-y-auto bg-[#FAF7F2]/45 p-4 sm:p-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-6 text-center">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#F9CBB7] bg-[#FFF1EB] px-3 py-1 text-[11px] font-semibold text-[#C93F10]">
              <Clock className="h-3 w-3" /> {timeContext.label}
            </span>
            <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-[#1C1612]">
              What sounds good right now?
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#6E6257]">
              Type in English or Hinglish, or tap the mic. Genie checks diet &amp;
              allergens in code and always shows a receipt before ordering.
            </p>

            <div className="mt-6 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
              {timeContext.chips.map((s, idx) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="group flex items-start justify-between gap-2 rounded-2xl border border-[#E7DFD3] bg-white p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#E8501A]/50 hover:shadow-[0_10px_24px_-16px_rgba(232,80,26,0.45)] cursor-pointer"
                >
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9D8F82]">
                      {idx === 0 ? (
                        <Flame className="h-3 w-3 text-[#E8501A]" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-[#D97706]" />
                      )}
                      {idx === 1 ? "Hinglish" : idx === 3 ? "Clarify test" : "Quick order"}
                    </span>
                    <div className="text-xs font-semibold leading-snug text-[#1C1612]">
                      {s}
                    </div>
                  </div>
                  <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#CBBDA9] transition-transform group-hover:translate-x-0.5 group-hover:text-[#E8501A]" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => <MessageBubble key={m.id} message={m} />)
        )}

        {preview && (
          <ConfirmationCard
            preview={preview}
            placing={placingOrder}
            onConfirm={handleConfirmOrder}
            onDismiss={() => {
              setPreview(null);
              onClearExternalPreview();
            }}
          />
        )}

        {placedOrder && (
          <div className="space-y-1.5 animate-fade-in-up">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#C93F10]">
              Live order tracking · SSE stream
            </p>
            <OrderCard initialOrder={placedOrder} onUpdated={setPlacedOrder} />
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex items-center gap-2 border-t border-[#EFE8DD] bg-white p-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={streaming}
          placeholder={
            voice.listening
              ? "Listening… speak in English or Hinglish"
              : "Ask Genie… e.g. 'kuch teekha ₹300 ke andar' or 'make it two'"
          }
          className="border-0 bg-[#FAF7F2] focus:bg-white"
        />
        {voice.sttSupported && (
          <Button
            type="button"
            variant={voice.listening ? "danger" : "outline"}
            disabled={streaming}
            onClick={voice.toggleListening}
            title={voice.listening ? "Stop voice input" : "Speak your order"}
          >
            {voice.listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
        )}
        <Button type="submit" disabled={streaming || !input.trim()}>
          {streaming ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>
    </Card>
  );
}
