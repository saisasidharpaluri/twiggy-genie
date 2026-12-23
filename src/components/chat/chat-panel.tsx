"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Send,
  Sparkles,
  Loader2,
  ShieldCheck,
  SquarePen,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Clock,
} from "lucide-react";
import Link from "next/link";
import type { GenieStreamEvent } from "@/lib/agent/runner";
import { getTimeOfDayContext } from "@/lib/agent/suggestions";
import type { StoredToolCall } from "@/lib/db/schema";
import type { CartDto, OrderDto, OrderPreviewDto } from "@/lib/schemas/commerce";
import { useVoice } from "@/hooks/use-voice";
import { OrderCard } from "@/components/orders/order-card";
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
          content: `Order placed at ${order.restaurantName}! Total: ₹${order.totalAmount}, ETA ~${order.etaMinutes} min. Track live progress on the Orders page.`,
        },
      ]);
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <Card className="flex h-[calc(100vh-8rem)] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-sm font-semibold text-zinc-900">Genie Assistant</h1>
            <p className="text-[11px] text-zinc-500">
              Powered by Twiggy MCP tools · Guardrails enforced in code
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
                <Volume2 className="h-3.5 w-3.5 text-orange-600" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
          {isAuthenticated && messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={startNewChat}
              disabled={streaming}
            >
              <SquarePen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Chat</span>
            </Button>
          )}
          <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:inline-flex border border-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" /> Safe checkout
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-zinc-50/50 p-4">
        {!isAuthenticated ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Sparkles className="mb-3 h-10 w-10 text-orange-500" />
            <h2 className="text-lg font-semibold text-zinc-900">
              Order food safely with Genie
            </h2>
            <p className="mt-1 max-w-md text-sm text-zinc-500">
              Sign in or create an account with your diet, allergens, and budget so
              Genie enforces every safety rule automatically in code.
            </p>
            <div className="mt-5 flex gap-2">
              <Link href="/signup">
                <Button>Create Account</Button>
              </Link>
              <Link href="/login">
                <Button variant="outline">Log in</Button>
              </Link>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-medium text-orange-700 border border-orange-200">
              <Clock className="h-3 w-3" /> {timeContext.label}
            </span>
            <h2 className="text-base font-semibold text-zinc-900">
              What are you craving today?
            </h2>
            <p className="mt-1 max-w-md text-xs text-zinc-500">
              Try English, Hinglish, or tap the mic — Genie blocks allergens in
              code and always previews before ordering.
            </p>
            <div className="mt-4 flex max-w-lg flex-wrap justify-center gap-2">
              {timeContext.chips.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 hover:border-orange-300 hover:bg-orange-50 cursor-pointer"
                >
                  {s}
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
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-orange-700">
              Live Order Tracking (SSE)
            </p>
            <OrderCard initialOrder={placedOrder} onUpdated={setPlacedOrder} />
          </div>
        )}

        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex items-center gap-2 border-t border-zinc-200 bg-white p-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!isAuthenticated || streaming}
          placeholder={
            voice.listening
              ? "Listening… speak in English or Hinglish"
              : isAuthenticated
                ? "Ask Genie in English or Hinglish… e.g. 'kuch teekha under ₹300'"
                : "Sign in to chat with Genie"
          }
        />
        {voice.sttSupported && (
          <Button
            type="button"
            variant={voice.listening ? "danger" : "outline"}
            disabled={!isAuthenticated || streaming}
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
        <Button type="submit" disabled={!isAuthenticated || streaming || !input.trim()}>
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
