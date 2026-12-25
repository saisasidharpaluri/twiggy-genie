"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  SquarePen,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import type { GenieStreamEvent } from "@/lib/agent/runner";
import { getTimeOfDayContext } from "@/lib/agent/suggestions";
import type { StoredToolCall } from "@/lib/db/schema";
import type { CartDto, OrderDto, OrderPreviewDto } from "@/lib/schemas/commerce";
import type { ProfileDto } from "@/lib/schemas/profile";
import { useVoice } from "@/hooks/use-voice";
import { OrderCard } from "@/components/orders/order-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationCard } from "./confirmation-card";
import { MessageBubble, type ChatMessageView } from "./message-bubble";

const CRAVING_TILES = [
  { label: "Biryani", emoji: "🍛", bg: "bg-[#FFF3EA]", prompt: "Show me Biryani options safe for my profile" },
  { label: "South Indian", emoji: "🥞", bg: "bg-[#E8F8F1]", prompt: "South Indian dishes under ₹350" },
  { label: "Meetha", emoji: "🍮", bg: "bg-[#FDF2F8]", prompt: "meetha" },
  { label: "Street Food", emoji: "🥟", bg: "bg-[#FFF5E8]", prompt: "Spicy Street Food snacks under ₹250" },
  { label: "North Indian", emoji: "🍲", bg: "bg-[#FEF2F2]", prompt: "North Indian dinner under ₹350" },
  { label: "Chinese", emoji: "🍜", bg: "bg-[#EFF6FF]", prompt: "Chinese food safe for my profile" },
  { label: "Healthy", emoji: "🥗", bg: "bg-[#ECFEF5]", prompt: "Healthy light meal under ₹350" },
  { label: "Seafood", emoji: "🦐", bg: "bg-[#EEF2FF]", prompt: "Seafood options safe for my profile" },
];

export function ChatPanel({
  user,
  isAuthenticated,
  onCartUpdate,
  onQuickAddDish,
  externalPreview,
  onClearExternalPreview,
}: {
  user?: ProfileDto | null;
  isAuthenticated: boolean;
  onCartUpdate: (cart: CartDto | null) => void;
  onQuickAddDish?: (dishId: string) => Promise<boolean>;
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
          content: `Order placed at **${order.restaurantName}**! Total **₹${order.totalAmount}**, ETA **~${order.etaMinutes} min**. Live status is streaming below.`,
        },
      ]);
    } finally {
      setPlacingOrder(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <div className="overflow-hidden rounded-3xl bg-[#FC8019] px-6 py-10 text-white shadow-[0_20px_50px_-20px_rgba(252,128,25,0.5)] sm:px-10 sm:py-12">
          <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold backdrop-blur">
                <MapPin className="h-3.5 w-3.5" /> 120 kitchens · 3,000 real dishes · 6 cities
              </div>
              <h1 className="text-3xl font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-5xl">
                Order food in one message.
                <br />
                Safe by code.
              </h1>
              <p className="max-w-lg text-sm font-medium leading-relaxed text-white/90 sm:text-base">
                Chat in English, Hinglish, or voice — every dish comes directly from
                Twiggy&apos;s real dataset with allergens, diet, and ₹2,000 checks
                enforced on the server.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/signup">
                  <Button
                    size="lg"
                    className="bg-white text-[#02060C] hover:bg-[#FFF8F2] shadow-md"
                  >
                    Start ordering <ArrowRight className="h-4 w-4 text-[#FC8019]" />
                  </Button>
                </Link>
                <Link href="/restaurants">
                  <Button
                    size="lg"
                    className="border border-white/40 bg-transparent text-white hover:bg-white/15"
                  >
                    Browse restaurants
                  </Button>
                </Link>
              </div>
            </div>

            {/* Compact Swiggy-style live card preview */}
            <div className="rounded-2xl bg-white p-4 text-[#02060C] shadow-[0_18px_40px_-14px_rgba(2,6,12,0.28)]">
              <div className="flex items-center justify-between border-b border-[#EFEFF2] pb-2.5 text-xs">
                <span className="font-extrabold">Genie Live Preview</span>
                <span className="rounded-md bg-[#E8F8F1] px-2 py-0.5 text-[10px] font-bold text-[#117A53]">
                  ✓ Guardrails ON
                </span>
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="ml-auto w-fit rounded-2xl rounded-br-sm bg-[#02060C] px-3 py-1.5 font-medium text-white">
                  meetha chahiye under ₹200
                </div>
                <div className="rounded-xl border border-[#E9EAEE] bg-[#F8F8FA] p-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-[#02060C]">Rasmalai (Large)</div>
                      <div className="text-[10.5px] text-[#686B78]">
                        Biryani Express 31 · D0769
                      </div>
                    </div>
                    <span className="rounded-lg border border-[#1BA672] bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#1BA672]">
                      + ADD
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#686B78]">
                  <span>Remote MCP: /mcp</span>
                  <span className="text-[#1BA672]">0% violations</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Craving row */}
        <div className="rounded-2xl border border-[#E9EAEE] bg-white p-5">
          <h2 className="mb-4 text-base font-extrabold tracking-[-0.02em] text-[#02060C]">
            What&apos;s on your mind?
          </h2>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
            {CRAVING_TILES.map((c) => (
              <Link
                key={c.label}
                href="/restaurants"
                className="flex flex-col items-center gap-2 rounded-xl p-2 text-center transition-transform hover:-translate-y-0.5"
              >
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl ${c.bg}`}
                >
                  {c.emoji}
                </span>
                <span className="text-[11px] font-bold text-[#3D4152]">
                  {c.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card className="flex h-[calc(100vh-7.5rem)] min-h-[560px] flex-col overflow-hidden">
      {/* Crisp Swiggy-style top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFF2] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FC8019] text-sm font-black text-white shadow-[0_3px_10px_rgba(252,128,25,0.3)]">
            G
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-extrabold tracking-[-0.02em] text-[#02060C]">
                Twiggy Genie
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8F1] px-2 py-0.5 text-[10px] font-bold text-[#117A53]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1BA672]" /> Online
              </span>
            </div>
            <p className="text-[11px] font-medium text-[#686B78]">
              {user
                ? `${user.city} · ${user.diet}${
                    user.allergens.length > 0
                      ? ` · No ${user.allergens.join(", ")}`
                      : ""
                  } · Budget ₹${user.defaultBudget}`
                : "Powered by real dataset & MCP tools"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {voice.ttsSupported && (
            <Button
              variant="ghost"
              size="sm"
              onClick={voice.toggleTts}
              title={
                voice.ttsEnabled ? "Mute voice replies" : "Read replies aloud"
              }
            >
              {voice.ttsEnabled ? (
                <Volume2 className="h-4 w-4 text-[#FC8019]" />
              ) : (
                <VolumeX className="h-4 w-4" />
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
              <SquarePen className="h-4 w-4" />
              <span className="hidden sm:inline">New chat</span>
            </Button>
          )}
        </div>
      </div>

      {/* Chat canvas */}
      <div className="custom-scroll flex-1 space-y-4 overflow-y-auto bg-[#F6F6F8] p-4 sm:p-5">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col justify-center gap-6 py-4">
            <div className="text-center">
              <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#FFF3EA] px-3 py-1 text-[11px] font-bold text-[#D85F00]">
                <Clock className="h-3 w-3" /> {timeContext.label}
              </span>
              <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-[#02060C] sm:text-3xl">
                What&apos;s on your mind{user ? `, ${user.name.split(" ")[0]}` : ""}?
              </h2>
              <p className="mt-1 text-xs font-medium text-[#686B78]">
                Every dish shown is pulled live from your city&apos;s kitchens with 1-tap Add.
              </p>
            </div>

            {/* Swiggy-style category circles */}
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {CRAVING_TILES.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => void sendMessage(c.prompt)}
                  className="group flex flex-col items-center gap-1.5 rounded-2xl border border-transparent bg-white p-3 transition-all hover:-translate-y-0.5 hover:border-[#FED3B0] hover:shadow-[0_6px_18px_-8px_rgba(252,128,25,0.35)] cursor-pointer"
                >
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-full text-2xl transition-transform group-hover:scale-105 ${c.bg}`}
                  >
                    {c.emoji}
                  </span>
                  <span className="text-[11px] font-bold text-[#3D4152] group-hover:text-[#FC8019]">
                    {c.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Quick prompt pills */}
            <div className="flex flex-wrap justify-center gap-2">
              {timeContext.chips.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="rounded-full border border-[#E2E4E9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#3D4152] transition-all hover:border-[#FC8019] hover:text-[#FC8019] cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <MessageBubble
              key={m.id}
              message={m}
              onQuickAdd={onQuickAddDish}
            />
          ))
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
            <p className="inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#1BA672]">
              <ShieldCheck className="h-3.5 w-3.5" /> Live order tracking · SSE
            </p>
            <OrderCard initialOrder={placedOrder} onUpdated={setPlacedOrder} />
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Floating pill composer */}
      <div className="border-t border-[#EFEFF2] bg-white px-4 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="flex items-center gap-2 rounded-full border border-[#D4D5D9] bg-[#F8F8FA] py-1.5 pl-4 pr-1.5 shadow-[0_2px_10px_rgba(2,6,12,0.04)] transition-all focus-within:border-[#FC8019] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#FC8019]/15"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={streaming}
            placeholder={
              voice.listening
                ? "Listening… speak in English or Hinglish"
                : "Ask for biryani, meetha, spicy under ₹300…"
            }
            className="flex-1 bg-transparent text-sm font-medium text-[#02060C] placeholder:text-[#93959F] focus:outline-none"
          />
          {voice.sttSupported && (
            <button
              type="button"
              disabled={streaming}
              onClick={voice.toggleListening}
              title={voice.listening ? "Stop voice input" : "Speak your order"}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                voice.listening
                  ? "bg-[#DC2626] text-white"
                  : "text-[#686B78] hover:bg-[#EFEFF2] hover:text-[#02060C]"
              }`}
            >
              {voice.listening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
          )}
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FC8019] text-white shadow-[0_2px_8px_rgba(252,128,25,0.35)] transition-all hover:bg-[#E46E0D] disabled:bg-[#FC8019]/35 cursor-pointer disabled:cursor-not-allowed"
          >
            {streaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>
      </div>
    </Card>
  );
}
