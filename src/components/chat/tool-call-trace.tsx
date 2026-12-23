"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, CheckCircle2, AlertTriangle, Wrench } from "lucide-react";
import type { StoredToolCall } from "@/lib/db/schema";

export function ToolCallTrace({ toolCalls }: { toolCalls: StoredToolCall[] }) {
  const [expanded, setExpanded] = useState(false);
  if (toolCalls.length === 0) return null;

  return (
    <div className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50/80 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-1.5 text-left font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Wrench className="h-3.5 w-3.5 text-orange-600" />
          {toolCalls.length} tool call{toolCalls.length > 1 ? "s" : ""} (
          {toolCalls.map((t) => t.name).join(", ")})
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
      </button>

      {expanded && (
        <div className="divide-y divide-zinc-200 border-t border-zinc-200">
          {toolCalls.map((tc) => (
            <div key={tc.id} className="space-y-1 p-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-zinc-800">
                  {tc.error ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  {tc.name}
                </span>
                {tc.durationMs !== undefined && (
                  <span className="text-[11px] text-zinc-500">
                    {tc.durationMs}ms
                  </span>
                )}
              </div>
              <pre className="overflow-x-auto rounded-lg bg-white p-2 text-[11px] text-zinc-700 border border-zinc-100">
                {JSON.stringify(tc.args, null, 2)}
              </pre>
              {tc.error ? (
                <p className="rounded-lg bg-red-50 px-2 py-1 text-[11px] text-red-700 border border-red-100">
                  {tc.error}
                </p>
              ) : tc.result !== undefined ? (
                <p className="text-[11px] text-zinc-600">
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
      )}
    </div>
  );
}
