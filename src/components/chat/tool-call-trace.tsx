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
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#E9EAEE] bg-[#F8F8FA] px-2.5 py-1 text-[10.5px] font-semibold text-[#686B78] transition-colors hover:border-[#D4D5D9] hover:text-[#02060C] cursor-pointer"
      >
        <Terminal
          className={`h-3 w-3 ${hasError ? "text-[#C81E1E]" : "text-[#1BA672]"}`}
        />
        <span className="font-mono-num">
          {toolCalls.length} MCP step{toolCalls.length > 1 ? "s" : ""}
        </span>
        {expanded ? (
          <ChevronDown className="h-3 w-3" />
        ) : (
          <ChevronRight className="h-3 w-3" />
        )}
      </button>

      {expanded && (
        <div className="mt-2 rounded-xl border border-[#E9EAEE] bg-[#F8F8FA] px-3.5 py-3">
          <div className="relative space-y-3 pl-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#DFE1E6]">
            {toolCalls.map((tc) => (
              <div key={tc.id} className="relative space-y-1.5">
                <span
                  className={`absolute -left-5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#F8F8FA] ${
                    tc.error ? "text-[#C81E1E]" : "text-[#1BA672]"
                  }`}
                >
                  {tc.error ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                </span>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-bold text-[#02060C]">
                    {tc.name}
                  </span>
                  {tc.durationMs !== undefined && (
                    <span className="font-mono-num text-[10px] font-medium text-[#686B78]">
                      {tc.durationMs}ms
                    </span>
                  )}
                </div>

                <pre className="custom-scroll overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-mono-num text-[10.5px] text-[#3D4152]">
                  {JSON.stringify(tc.args, null, 2)}
                </pre>

                {tc.error ? (
                  <p className="rounded-lg border border-[#FBD5D5] bg-[#FEF2F2] px-2 py-1 text-[10.5px] font-medium text-[#C81E1E]">
                    {tc.error}
                  </p>
                ) : tc.result !== undefined ? (
                  <p className="text-[10.5px] leading-relaxed text-[#686B78]">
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
