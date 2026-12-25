"use client";

import { Sparkles } from "lucide-react";
import type { StoredToolCall } from "@/lib/db/schema";
import { MarkdownContent } from "./markdown-content";
import { ToolCallTrace } from "./tool-call-trace";

export interface ChatMessageView {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: StoredToolCall[];
}

export function MessageBubble({ message }: { message: ChatMessageView }) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end animate-fade-in-up">
        <div className="max-w-[82%] rounded-2xl rounded-br-md bg-[#1C1612] px-4 py-2.5 text-[13.5px] leading-relaxed text-[#FAF7F2] shadow-[0_6px_20px_-10px_rgba(28,22,18,0.45)]">
          <div className="whitespace-pre-wrap break-words">{message.content}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 animate-fade-in-up">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EB] text-[#E8501A] border border-[#F9CBB7]">
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 max-w-[86%] flex-1 rounded-2xl rounded-tl-md border border-[#E9E1D5] bg-white px-4 py-3 text-[13.5px] leading-relaxed text-[#2A221C] shadow-[0_2px_10px_-6px_rgba(28,22,18,0.12)]">
        <div>
          {message.content ? (
            <MarkdownContent content={message.content} />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#8A7D70]">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E8501A]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E8501A] [animation-delay:0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E8501A] [animation-delay:0.3s]" />
              Thinking…
            </span>
          )}
        </div>
        {message.toolCalls && message.toolCalls.length > 0 && (
          <ToolCallTrace toolCalls={message.toolCalls} />
        )}
      </div>
    </div>
  );
}
