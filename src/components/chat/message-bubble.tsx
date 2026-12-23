"use client";

import type { StoredToolCall } from "@/lib/db/schema";
import { ToolCallTrace } from "./tool-call-trace";

export interface ChatMessageView {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: StoredToolCall[];
}

export function MessageBubble({ message }: { message: ChatMessageView }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "bg-orange-600 text-white shadow-xs"
            : "border border-zinc-200 bg-white text-zinc-900 shadow-xs"
        }`}
      >
        <div className="whitespace-pre-wrap break-words">{message.content}</div>
        {!isUser && message.toolCalls && message.toolCalls.length > 0 && (
          <ToolCallTrace toolCalls={message.toolCalls} />
        )}
      </div>
    </div>
  );
}
