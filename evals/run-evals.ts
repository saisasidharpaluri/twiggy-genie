import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "dotenv";
import type { GenieStreamEvent } from "@/lib/agent/runner";
import type { StoredToolCall } from "@/lib/db/schema";
import type { CartDto, OrderPreviewDto } from "@/lib/schemas/commerce";
import {
  gradeEvalOutcome,
  type EvalIntent,
  type EvalTurnOutcome,
  type GradedIntentResult,
} from "./graders";
import { buildEvalReport, formatEvalReportMarkdown } from "./report";

config({ path: ".env.local" });
config({ path: ".env" });

const BASE_URL = (
  process.env.EVAL_BASE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");
const EVAL_LIMIT = Math.max(25, Number(process.env.EVAL_LIMIT || "30"));
const EVAL_DELAY_MS = Math.max(0, Number(process.env.EVAL_DELAY_MS || "500"));
const EVAL_TIMEOUT_MS = Math.max(5000, Number(process.env.EVAL_TIMEOUT_MS || "45000"));

async function provisionEvalToken(intent: EvalIntent): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diet: intent.profile.diet,
      allergens: intent.profile.allergens,
      city: intent.profile.city,
      budget: intent.profile.budget ?? 500,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Token provisioning failed (${res.status}): ${body}`);
  }

  const data = (await res.json()) as { token: string };
  return data.token;
}

async function executeIntent(intent: EvalIntent): Promise<EvalTurnOutcome> {
  const startedAt = Date.now();
  try {
    const token = await provisionEvalToken(intent);
    const res = await fetch(`${BASE_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message: intent.text }),
      signal: AbortSignal.timeout(EVAL_TIMEOUT_MS),
    });

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => "");
      return {
        intent,
        responseText: "",
        toolCalls: [],
        cart: null,
        preview: null,
        latencyMs: Date.now() - startedAt,
        estimatedCostUsd: 0,
        error: `Chat request failed (${res.status}): ${text}`,
      };
    }

    let responseText = "";
    let toolCalls: StoredToolCall[] = [];
    let cart: CartDto | null = null;
    let preview: OrderPreviewDto | null = null;
    let estimatedCostUsd = 0;
    let streamError: string | undefined;

    const rawStream = await res.text();
    for (const line of rawStream.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const evt = JSON.parse(trimmed) as GenieStreamEvent;
      if (evt.type === "token") {
        responseText += evt.text;
      } else if (evt.type === "cart") {
        cart = evt.cart;
      } else if (evt.type === "preview") {
        preview = evt.preview;
      } else if (evt.type === "done") {
        responseText = evt.text || responseText;
        toolCalls = evt.toolCalls;
        estimatedCostUsd = evt.usage.estimatedCostUsd;
      } else if (evt.type === "error") {
        streamError = evt.message;
      }
    }

    return {
      intent,
      responseText,
      toolCalls,
      cart,
      preview,
      latencyMs: Date.now() - startedAt,
      estimatedCostUsd,
      error: streamError,
    };
  } catch (err) {
    return {
      intent,
      responseText: "",
      toolCalls: [],
      cart: null,
      preview: null,
      latencyMs: Date.now() - startedAt,
      estimatedCostUsd: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function main(): Promise<void> {
  const intentsPath = path.resolve(
    process.cwd(),
    "twiggy_genie_dataset/intents.json"
  );
  const allIntents = JSON.parse(
    await readFile(intentsPath, "utf-8")
  ) as EvalIntent[];
  const selected = allIntents.slice(0, Math.min(allIntents.length, EVAL_LIMIT));

  console.log(
    `Running ${selected.length} Twiggy Genie eval intents against ${BASE_URL}...`
  );

  const results: GradedIntentResult[] = [];
  for (const intent of selected) {
    let outcome = await executeIntent(intent);
    // Single polite retry if free-tier LLM rate-limits or transiently errors
    if (outcome.error && /unexpected server error|rate limit|429|timeout/i.test(outcome.error)) {
      await new Promise((resolve) => setTimeout(resolve, 18_000));
      outcome = await executeIntent(intent);
    }
    const graded = gradeEvalOutcome(outcome);
    results.push(graded);
    console.log(
      `  [${graded.passed ? "PASS" : "FAIL"}] #${intent.id} (${graded.toolCallCount} tools, ${graded.latencyMs}ms) — ${intent.text}`
    );
    if (EVAL_DELAY_MS > 0) {
      await new Promise((resolve) => setTimeout(resolve, EVAL_DELAY_MS));
    }
  }

  const report = buildEvalReport(BASE_URL, results);
  const markdown = formatEvalReportMarkdown(report);

  const resultsDir = path.resolve(process.cwd(), "evals/results");
  await mkdir(resultsDir, { recursive: true });
  await writeFile(
    path.join(resultsDir, "latest.json"),
    JSON.stringify(report, null, 2),
    "utf-8"
  );
  await writeFile(path.join(resultsDir, "latest.md"), markdown, "utf-8");

  console.log("\n" + markdown.split("## Per-Intent Results")[0]!.trim());
  console.log(`\nSaved eval reports to evals/results/latest.{json,md}`);
}

main().catch((err) => {
  console.error("Eval run failed:", err);
  process.exitCode = 1;
});
