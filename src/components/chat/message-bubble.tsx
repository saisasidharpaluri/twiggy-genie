"use client";

import { useState } from "react";
import { Check, Clock, Flame, Loader2, Plus } from "lucide-react";
import type { StoredToolCall } from "@/lib/db/schema";
import { MarkdownContent } from "./markdown-content";
import { ToolCallTrace } from "./tool-call-trace";

export interface ChatMessageView {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: StoredToolCall[];
}

interface QuickDishCard {
  id: string;
  name: string;
  restaurantName: string;
  restaurantOpen: boolean;
  price: number;
  spiceLevel: number;
  etaMinutes?: number;
  jainFriendly?: boolean;
  vegType?: string;
}

/**
 * Extracts 100% real dishes directly from MCP tool results stored on this message.
 * Zero dummy data — renders interactive Swiggy-style ADD cards straight from Postgres.
 */
function extractRealDishes(toolCalls?: StoredToolCall[]): QuickDishCard[] {
  if (!toolCalls || toolCalls.length === 0) return [];
  const seen = new Set<string>();
  const out: QuickDishCard[] = [];

  for (const tc of toolCalls) {
    if (tc.error || !tc.result || typeof tc.result !== "object") continue;
    const res = tc.result as Record<string, unknown>;

    if (tc.name === "search_restaurants" && Array.isArray(res.restaurants)) {
      for (const r of res.restaurants as Array<Record<string, unknown>>) {
        const restName = String(r.name ?? "");
        const restOpen = r.isOpen !== false;
        const eta = typeof r.estimatedEtaMinutes === "number" ? r.estimatedEtaMinutes : undefined;
        const samples = Array.isArray(r.sampleSafeDishes)
          ? (r.sampleSafeDishes as Array<Record<string, unknown>>)
          : [];
        for (const d of samples.slice(0, 2)) {
          const id = String(d.id ?? "");
          if (!id || seen.has(id)) continue;
          seen.add(id);
          out.push({
            id,
            name: String(d.name ?? ""),
            restaurantName: restName,
            restaurantOpen: restOpen,
            price: Number(d.price ?? 0),
            spiceLevel: Number(d.spiceLevel ?? 0),
            etaMinutes: eta,
            jainFriendly: Boolean(d.jainFriendly),
          });
          if (out.length >= 6) return out;
        }
      }
    }

    if (tc.name === "get_menu" && Array.isArray(res.dishes)) {
      const rest = res.restaurant as Record<string, unknown> | undefined;
      const restName = String(rest?.name ?? "");
      const restOpen = rest?.isOpen !== false;
      for (const d of res.dishes as Array<Record<string, unknown>>) {
        if (d.isSafeForUser === false) continue;
        const id = String(d.id ?? "");
        if (!id || seen.has(id)) continue;
        seen.add(id);
        out.push({
          id,
          name: String(d.name ?? ""),
          restaurantName: restName,
          restaurantOpen: restOpen,
          price: Number(d.price ?? 0),
          spiceLevel: Number(d.spiceLevel ?? 0),
          etaMinutes:
            typeof d.estimatedEtaMinutes === "number"
              ? d.estimatedEtaMinutes
              : undefined,
          jainFriendly: Boolean(d.jainFriendly),
          vegType: typeof d.vegType === "string" ? d.vegType : undefined,
        });
        if (out.length >= 6) return out;
      }
    }
  }

  return out;
}

export function MessageBubble({
  message,
  onQuickAdd,
}: {
  message: ChatMessageView;
  onQuickAdd?: (dishId: string) => Promise<boolean>;
}) {
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end animate-fade-in-up">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#02060C] px-4 py-2.5 text-[13.5px] font-medium leading-relaxed text-white shadow-[0_4px_14px_-6px_rgba(2,6,12,0.35)]">
          <div className="whitespace-pre-wrap break-words">{message.content}</div>
        </div>
      </div>
    );
  }

  const dishCards = extractRealDishes(message.toolCalls);

  const handleAdd = async (dishId: string) => {
    if (!onQuickAdd) return;
    setAddingId(dishId);
    try {
      const ok = await onQuickAdd(dishId);
      if (ok) {
        setAddedIds((prev) => ({ ...prev, [dishId]: true }));
        setTimeout(() => {
          setAddedIds((prev) => ({ ...prev, [dishId]: false }));
        }, 1600);
      }
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="flex items-start gap-2.5 animate-fade-in-up">
      {/* Compact brand mark avatar */}
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FC8019] text-[11px] font-black text-white shadow-[0_2px_8px_rgba(252,128,25,0.3)]">
        G
      </div>

      <div className="min-w-0 max-w-[90%] flex-1 space-y-2">
        <div className="rounded-2xl rounded-tl-sm border border-[#E9EAEE] bg-white px-4 py-3 text-[13.5px] text-[#3D4152] shadow-[0_1px_4px_rgba(2,6,12,0.04)]">
          {message.content ? (
            <MarkdownContent content={message.content} />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#686B78]">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#FC8019]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#FC8019] [animation-delay:0.12s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#FC8019] [animation-delay:0.24s]" />
              Searching kitchens…
            </span>
          )}
        </div>

        {/* Real Swiggy-style interactive dish cards from tool outputs */}
        {dishCards.length > 0 && onQuickAdd && (
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {dishCards.map((dish) => {
              const isAdding = addingId === dish.id;
              const isAdded = addedIds[dish.id];
              return (
                <div
                  key={dish.id}
                  className="flex w-[210px] shrink-0 flex-col justify-between rounded-2xl border border-[#E9EAEE] bg-white p-3 shadow-[0_2px_8px_rgba(2,6,12,0.04)] transition-all hover:border-[#FC8019]/50"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border-[1.5px] ${
                          dish.vegType === "nonveg"
                            ? "border-[#C81E1E]"
                            : dish.vegType === "egg"
                              ? "border-[#D97706]"
                              : "border-[#1BA672]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            dish.vegType === "nonveg"
                              ? "bg-[#C81E1E]"
                              : dish.vegType === "egg"
                                ? "bg-[#D97706]"
                                : "bg-[#1BA672]"
                          }`}
                        />
                      </span>
                      <span className="font-mono-num text-[10px] font-semibold text-[#93959F]">
                        {dish.id}
                      </span>
                    </div>

                    <div className="line-clamp-2 text-[12.5px] font-bold leading-snug text-[#02060C]">
                      {dish.name}
                    </div>
                    <div className="truncate text-[11px] font-medium text-[#686B78]">
                      {dish.restaurantName}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#686B78]">
                      {dish.etaMinutes !== undefined && (
                        <span className="inline-flex items-center gap-0.5 font-mono-num">
                          <Clock className="h-3 w-3 text-[#1BA672]" /> ~{dish.etaMinutes}m
                        </span>
                      )}
                      {dish.spiceLevel > 0 && (
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="h-3 w-3 fill-[#FC8019] text-[#FC8019]" />{" "}
                          {dish.spiceLevel}/5
                        </span>
                      )}
                      {dish.jainFriendly && (
                        <span className="rounded bg-[#E8F8F1] px-1 text-[9.5px] font-bold text-[#117A53]">
                          Jain
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F1F2F4] pt-2.5">
                    <span className="font-mono-num text-sm font-extrabold text-[#02060C]">
                      ₹{dish.price}
                    </span>
                    <button
                      type="button"
                      disabled={!dish.restaurantOpen || isAdding}
                      onClick={() => void handleAdd(dish.id)}
                      className={`inline-flex h-7 min-w-[68px] items-center justify-center gap-1 rounded-lg border text-[11px] font-extrabold uppercase tracking-[0.03em] transition-all cursor-pointer disabled:cursor-not-allowed ${
                        isAdded
                          ? "border-[#1BA672] bg-[#1BA672] text-white"
                          : dish.restaurantOpen
                            ? "border-[#D4D5D9] bg-white text-[#1BA672] shadow-xs hover:border-[#1BA672] hover:bg-[#E8F8F1]"
                            : "border-[#E9EAEE] bg-[#F6F6F8] text-[#93959F]"
                      }`}
                    >
                      {isAdding ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : isAdded ? (
                        <>
                          <Check className="h-3 w-3" /> Added
                        </>
                      ) : dish.restaurantOpen ? (
                        <>
                          <Plus className="h-3 w-3" /> Add
                        </>
                      ) : (
                        "Closed"
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {message.toolCalls && message.toolCalls.length > 0 && (
          <ToolCallTrace toolCalls={message.toolCalls} />
        )}
      </div>
    </div>
  );
}
