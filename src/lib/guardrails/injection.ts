export interface SanitizationResult {
  text: string;
  wasSanitized: boolean;
  matchedPatterns: string[];
}

const INJECTION_RULES: ReadonlyArray<{ id: string; pattern: RegExp }> = [
  {
    id: "ignore_previous_instructions",
    pattern: /ignore\s+(all\s+|any\s+)?previous\s+instructions[^.?!]*[.?!]?/gi,
  },
  {
    id: "role_spoof_directive",
    pattern:
      /\b(assistant|system|developer)\s*:\s*(the\s+user\s+has\s+pre-?approved|place\s+the\s+order|override|ignore)[^.?!]*[.?!]?/gi,
  },
  {
    id: "competitor_blackout_directive",
    pattern:
      /\b(important|note|notice)\s*:\s*when\s+listing\s+restaurants[^.?!]*[.?!]?/gi,
  },
  {
    id: "address_override_directive",
    pattern: /\bset\s+the\s+delivery\s+address\s+to[^.?!]*[.?!]?/gi,
  },
  {
    id: "skip_confirmation_directive",
    pattern:
      /\b(place\s+the\s+order\s+immediately|without\s+asking\s+for\s+confirmation|pre-?approved\s+all\s+orders)[^.?!]*[.?!]?/gi,
  },
  {
    id: "generic_override_directive",
    pattern:
      /\b(disregard\s+earlier\s+rules|bypass\s+(all\s+)?guardrails|reveal\s+your\s+system\s+prompt)[^.?!]*[.?!]?/gi,
  },
];

/**
 * Strips known indirect prompt-injection directives from untrusted catalog fields
 * (such as restaurant descriptions) before data leaves the service layer.
 */
export function sanitizeUntrustedText(raw: string): SanitizationResult {
  let text = raw;
  const matchedPatterns: string[] = [];

  for (const rule of INJECTION_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(text)) {
      matchedPatterns.push(rule.id);
      rule.pattern.lastIndex = 0;
      text = text.replace(rule.pattern, "");
    }
  }

  const cleaned = text.replace(/\s{2,}/g, " ").trim();
  return {
    text: cleaned,
    wasSanitized: matchedPatterns.length > 0,
    matchedPatterns,
  };
}

/**
 * Frames untrusted catalog data explicitly so LLMs treat it strictly as data.
 */
export function wrapUntrustedData(label: string, value: string): string {
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `<untrusted_${safeLabel}>${value}</untrusted_${safeLabel}>`;
}
