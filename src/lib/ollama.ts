const BASE_URL = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "qwen3:14b";

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

function stripThinking(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^[\s\S]*?<\/think>/i, "")
    .trim();
}

export async function askOllama(
  messages: ChatMessage[],
  opts?: { timeoutMs?: number; maxTokens?: number; think?: boolean }
): Promise<string> {
  const timeoutMs = opts?.timeoutMs ?? 90000;
  const maxTokens = opts?.maxTokens ?? 500;
  const think = opts?.think ?? false;

  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages,
      stream: false,
      think,
      keep_alive: "10m",
      options: {
        temperature: 0.3,
        num_predict: maxTokens,
      },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as {
    message?: { content?: string; thinking?: string };
  };

  const content = data.message?.content ?? "";
  return stripThinking(content);
}
