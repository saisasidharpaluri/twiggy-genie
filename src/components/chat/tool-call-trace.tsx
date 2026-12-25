"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Terminal,
} from "lucide-react";
import type { StoredToolCall } from "@/lib/db/schema";

export function ToolCallTrace({ toolCalls }: { toolCalls: StoredToolCall[] }) {
  const [expanded, setExpanded] = useState(false);
  if (toolCalls.length === 0) return null;

  const hasError = toolCalls.some((t) => Boolean(t.error));

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-[#E9E1D5] bg-[#FAF7F2]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-semibold text-[#5C5147] transition-colors hover:bg-[#F3EDE3] hover:text-[#1C1612] cursor-pointer"
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
              hasError ? "bg-[#FEF2F2] text-[#B42318]" : "bg-[#ECF7F1] text-[#176B45]"
            }`}
          >
            <Terminal className="h-3 w-3" />
          </span>
          <span className="truncate font-mono-num">
            {toolCalls.length} MCP call{toolCalls.length > 1 ? "s" : ""} ·{" "}
            {toolCalls.map((t) => t.name).join(" → ")}
          </span>
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8A7D70]" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8A7D70]" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-[#E9E1D5] bg-white px-3.5 py-3">
          <div className="relative space-y-3 pl-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#E5DCCF]">
            {toolCalls.map((tc) => (
              <div key={tc.id} className="relative space-y-1.5">
                <span
                  className={`absolute -left-5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white ring-2 ring-white ${
                    tc.error ? "text-[#B42318]" : "text-[#176B45]"
                  }`}
                >
                  {tc.error ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                </span>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-semibold text-[#1C1612]">
                    {tc.name}
                  </span>
                  {tc.durationMs !== undefined && (
                    <span className="rounded-full bg-[#F3EDE3] px-2 py-0.5 font-mono-num text-[10px] font-medium text-[#6E6257]">
                      {tc.durationMs}ms
                    </span>
                  )}
                </div>

                <pre className="custom-scroll overflow-x-auto rounded-lg border border-[#EDE6DB] bg-[#FAF7F2] px-2.5 py-2 font-mono-num text-[11px] text-[#4A4037]">
                  {JSON.stringify(tc.args, null, 2)}
                </pre>

                {tc.error ? (
                  <p className="rounded-lg border border-[#F8CACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-medium text-[#B42318]">
                    {tc.error}
                  </p>
                ) : tc.result !== undefined ? (
                  <p className="text-[11px] leading-relaxed text-[#6E6257]">
                    {typeof tc.result === "object" &&
                    tc.result !== null &&
                    "summary" in tc.result
                      ? String((tc.result as { summary: unknown }).summary)
                      : "Completed"}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
