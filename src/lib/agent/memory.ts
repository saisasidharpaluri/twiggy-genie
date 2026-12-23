import {
  getPreferenceMemory,
  type PreferenceMemory,
} from "@/lib/services/memory.service";

export async function loadAgentMemoryContext(userId: string): Promise<{
  memory: PreferenceMemory;
  promptNote: string;
}> {
  const memory = await getPreferenceMemory(userId);
  if (!memory.summary) {
    return {
      memory,
      promptNote: "No past completed orders yet for this user.",
    };
  }

  return {
    memory,
    promptNote: `${memory.summary} You may gently suggest their usual order when they ask for recommendations.`,
  };
}
